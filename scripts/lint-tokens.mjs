// 화면 코드가 디자인 토큰만 쓰는지 검사한다(docs/design-tokens.md).
// 팔레트 이름(zinc-500, blue-600 …), Tailwind 기본 글자 크기(text-sm …), 임의 글자 크기(text-[13px])를 찾는다.
import { readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { designErrors } from "./design-check.mjs"
import { transformSync } from "esbuild"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const dirs = ["src/ui", "src/components", "src/styles", "src/content"]

const PALETTE = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose"
/** 「해 주세요」, 「골라 주세요」 */
const polite = /[가-힣] ?주세요/g
const nativeDialog = /\bwindow\.(?:confirm|alert|prompt)\(/
const rules = [
  { re: new RegExp(`\\b(?:bg|text|border|ring|outline|fill|stroke|divide|from|via|to|shadow|decoration|caret|accent)-(?:${PALETTE})-\\d{2,3}\\b`, "g"), why: "팔레트 색 대신 역할 토큰" },
  { re: new RegExp(`--color-(?:${PALETTE})-\\d{2,3}\\b`, "g"), why: "팔레트 색 변수 대신 역할 토큰" },
  { re: /\b(?:bg|text|border|ring)-(?:white|black)\b/g, why: "white/black 대신 역할 토큰" },
  { re: /\btext-(?:xs|sm|base|lg|xl|[2-9]xl)\b/g, why: "글자 단계(text-caption·label·table·body·title)" },
  { re: /\btext-\[\d+(?:\.\d+)?px\]/g, why: "임의 글자 크기 대신 글자 단계" },
  { re: /(?<![-\w])text-caption\b/g, why: "보조 설명은 type-help(12px). 11px는 type-badge(배지·건수)와 type-key(단축키)만" },
  // 색이나 굵기까지 정하면 역할이다. 크기만 쓰는 것은 둘러싼 면의 색과 굵기를 물려받을 때만 허용한다.
  { re: /(?<![-\w:])text-(?:label|table|body|title)(?= [^"'`]*(?<![-\w:])(?:font-(?:normal|medium|semibold)|text-(?:muted-)?foreground)(?![-\w]))|(?<![-\w:])(?:font-(?:normal|medium|semibold)|text-(?:muted-)?foreground)(?= [^"'`]*(?<![-\w:])text-(?:label|table|body|title)(?![-\w]))/g, why: "크기·굵기·색 조합 대신 글자 역할(type-*, docs/design-tokens.md 「글자」)" },
  // DetailTemplate은 별도 문서(iframe)의 본문이라 토큰이 닿지 않는다.
  { re: /(?<![-\w])font(?:-size)?:\s*(?:\d{3} )?\d+px/g, only: /[\\/]DetailTemplate\.tsx$/, why: "플토 원본의 글자는 styles/theme의 fonts·fontOf·fontSize" },
  { re: /\btracking-(?:\[[^\]]+\]|tight(?:er)?\b)/g, why: "자간은 글자 단계에 포함" },
  { re: /\bleading-(?:none|tight|snug|normal|relaxed|loose)\b/g, why: "배수 줄 높이 대신 글자 단계와 4px 단위" },
  { re: /(?<![-\w])shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl))?(?![-\w[.]|\s*=)/g, why: "그림자는 면 단계 토큰(shadow-elev-2·elev-3)만" },
  { re: /(?<![-\w])shadow-\[(?!inset)[^\]]+\]/g, why: "임의 그림자 대신 면 단계 토큰(안쪽 선 inset만 허용)" },
  { re: /(?<![-\w])(?:bg|text|border|ring|outline|fill|stroke)-(?!current\/)[a-z][a-z-]*\/\d+/g, why: "투명도를 붙이는 대신 역할 토큰(-hover·-soft 등)" },
  { re: /(?<![-\w])z-\[\d+\]/g, why: "숫자 대신 겹침 순서 토큰 z-(--z-…)" },
  { re: /(?<![\w-])(?:(?:bg|text|border|ring|outline|fill|stroke)-brand\b|--(?:color-)?brand\b)[\w-]*/g, why: "brand는 없앴다. 선택은 face-selected·face-picked, 조작 중은 ring, 진행·알림은 info" },
  { re: new RegExp(nativeDialog, "g"), why: "브라우저 기본 창 대신 lib/ask의 ask·notify(docs/design-tokens.md 「한 번 더 묻기」)" },
  { re: /focus-visible:ring-ring-soft\b/g, only: /[\\/]input\.tsx$/, why: "옅은 링만으로는 포커스가 보이지 않는다. focus-visible:ring-2 focus-visible:ring-ring(docs/design-tokens.md 「대비」)" },
  { re: /(?<![-\w])dark:[\w[-]/g, why: "다크 모드는 쓰지 않음" },
  { re: /(?<![-\w])border-b-2(?![-\w])/g, only: /(?:toggle-group|branch-line)\.tsx$/, why: "밑줄 탭을 직접 만들지 않고 ToggleGroup variant=\"line\"이나 PanelTabs(docs/design-tokens.md 「탭과 고르기」)" },
  // 안내와 창은 공용 컴포넌트로만 그린다(docs/design-tokens.md 「상태를 알리는 자리」, 「창」). only는 검사하지 않을 파일이다.
  { re: /(?<!<Alert\b[^>]*)\brole="alert"/g, only: /[\\/]components[\\/]/, why: "직접 만들지 않고 LoadFailed(불러오지 못함), Alert(저장 실패와 경고), FieldError(입력칸 오류)" },
  { re: /\btext-destructive\b(?!-)/g, only: /[\\/]components[\\/]/, why: "글자는 text-danger-fg. 문장이면 LoadFailed·Alert·FieldError" },
  { re: /<dialog\b/g, only: /[\\/](?:DialogFrame|ConfirmDialog)\.tsx$/, why: "작업 창은 WorkDialog, 한 번 더 묻는 창은 ConfirmDialog(docs/design-tokens.md 「창」, 「한 번 더 묻기」)" },
  { re: /불러오는 중입니다/g, why: "Loading과 「○○을 불러오는 중…」" },
  { re: />다시 시도</g, only: /[\\/](?:DetailImageBar|ImageLibrary)\.tsx$/, why: "조회는 「다시 불러오기」(LoadFailed의 reload). 「다시 시도」는 저장, 전송, 올리기에만" },
  { re: polite, why: "「하세요」로 맺는다(docs/design-tokens.md 「문구와 표기」)" },
]

function* files(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) yield* files(p)
    else if (/\.tsx?$/.test(n)) yield p
  }
}

// docs/component-state-audit.md. 파일 전체가 아니라 해당 함수의 승인된 개수만 허용한다.
const nativeButtons = new Map([
  ["src/components/ui/field-trigger.tsx#FieldTrigger", 1],
  ["src/components/ui/radio-item.tsx#RadioItem", 1],
  ["src/ui/HeaderFilter.tsx#FilterChip", 2],
  ["src/ui/DataTable.tsx#SortableHeader", 1],
  ["src/ui/shell/Rail.tsx#RailButton", 1],
  ["src/ui/shell/WorkTabs.tsx#WorkTab", 1],
])

function checkButtons(file, source) {
  // JSX만 검사하도록 주석·문자열과 실제 태그를 esbuild로 구분한다.
  const { code } = transformSync(source, { loader: "tsx", jsxFactory: "__uiElement", legalComments: "none" })
  let owner = ""
  for (const match of code.matchAll(/^(?:export )?function (\w+)|^\}|__uiElement\(\s*"button",/gm)) {
    if (!match[0].startsWith("__uiElement")) {
      owner = match[1] ?? ""
      continue
    }
    const key = file + "#" + owner
    const remaining = nativeButtons.get(key)
    if (remaining) nativeButtons.set(key, remaining - 1)
    else {
      count++
      console.log(`${key}  승인되지 않은 <button> 사용. 공통 Button 또는 전용 컴포넌트를 사용하세요.`)
    }
  }
}

// 4px 단위(docs/design-tokens.md 「크기」). 3px 이하(선·테두리·시각 보정)는 허용한다. 예외 줄에는 grid4-ok: 이유를 적는다.
// 글자 크기·모서리·그림자·컨테이너 쿼리 기준 폭은 검사하지 않는다.
const offGrid = (v) => Number(v) > 3 && Number(v) % 4 !== 0
const SIZE = "p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|h|w|size|min-h|min-w|max-h|max-w|top|right|bottom|left|inset|leading"
const halfStep = new RegExp(`(?<![\\w-])-?(?:${SIZE})-\\d+\\.5(?![\\w.\\[/])`, "g")
const classPx = new RegExp(`(?<![\\w@-])-?(?:${SIZE})-\\[[^\\]\\s]*?\\]`, "g")
const cssDecl = /(?<![-\w@[])(?:padding|margin|gap|row-gap|column-gap|width|height|min-width|min-height|max-width|max-height|top|right|bottom|left|inset|line-height)(?:-(?:top|right|bottom|left))?\s*:[^;{}"`]*/g

// Radix의 간격, 그림 크기와 패널의 숫자 크기는 px이다. 패널 크기를 문자열로 주면 %일 수 있다.
const jsxSize = /(?<![\w-])(?:sideOffset|alignOffset|collisionPadding|width|height|minWidth|maxWidth|minHeight|maxHeight|minSize|maxSize|defaultSize|size|iconSize|gap|padding|margin|top|left|right|bottom)\s*=\s*\{([^}]+)\}/g
const numberOrChoice = /^\s*(?:[^?{}]+\?\s*(-?\d+(?:\.\d+)?)\s*:\s*)?(-?\d+(?:\.\d+)?)\s*$/
const styleSize = /(?<![\w-])(?:width|height|minWidth|maxWidth|minHeight|maxHeight|gap|rowGap|columnGap|inset|top|right|bottom|left|(?:margin|padding)(?:Top|Right|Bottom|Left)?)\s*:\s*(-?\d+(?:\.\d+)?)\s*(?=[,}])/g

function checkGrid(file, source) {
  source.split("\n").forEach((line, i) => {
    if (line.includes("grid4-ok:") || /^\s*(\/\/|\*|\/\*)/.test(line)) return
    const found = [...line.matchAll(halfStep)].map((m) => m[0]).filter((c) => c !== "w-0.5" && c !== "h-0.5")
    for (const [text, value] of line.matchAll(jsxSize)) {
      if (value.match(numberOrChoice)?.slice(1).some((n) => offGrid(Math.abs(n)))) found.push(text)
    }
    for (const [text, value] of line.matchAll(styleSize)) {
      if (offGrid(Math.abs(value))) found.push(text)
    }
    for (const re of [classPx, cssDecl]) {
      for (const [text] of line.matchAll(re)) {
        if ([...text.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)px/g)].some((m) => offGrid(m[1]))) found.push(text.trim())
      }
    }
    for (const text of found) {
      count++
      console.log(`${relative(root, file)}:${i + 1}  ${text}  → 4px 단위`)
    }
  })
}

let count = 0
// 플토 연결 코드는 플토의 색 이름을 읽으므로 토큰은 보지 않고, 화면 밖 코드와 함께 브라우저 기본 창과 문구만 본다.
for (const f of ["src/bridge", "src/lib"].flatMap((d) => [...files(join(root, d))])) {
  // changelog는 이미 배포한 안내를 그대로 보존한다.
  if (/\.test\.|changelog\.ts$/.test(f)) continue
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (!/^\s*(\/\/|\*|\/\*)/.test(line) && nativeDialog.test(line)) {
      count++
      console.log(`${relative(root, f)}:${i + 1}  브라우저 기본 창 대신 lib/ask의 ask·notify`)
    }
    if (!/^\s*(\/\/|\*|\/\*)/.test(line) && line.match(polite)) {
      count++
      console.log(`${relative(root, f)}:${i + 1}  「해 주세요」 대신 「하세요」(docs/design-tokens.md 「문구와 표기」)`)
    }
  })
}
for (const f of [join(root, "src/styles/app.css")]) checkGrid(f, readFileSync(f, "utf8"))
for (const d of dirs) {
  for (const f of files(join(root, d))) {
    const source = readFileSync(f, "utf8")
    if (!/\.test\./.test(f)) checkGrid(f, source)
    if (f.endsWith(".tsx") && /<\s*button\b/.test(source)) {
      checkButtons(relative(root, f).replaceAll("\\", "/"), source)
    }
    if (f.endsWith(".tsx")) {
      // AlertDescription 같은 하위 슬롯을 포함해 줄을 나눠 쓴 버튼도 찾는다.
      for (const box of source.matchAll(/<Alert\b[\s\S]*?<\/Alert>/g)) {
        const button = box[0].search(/<(?:Button|button)\b/)
        if (button < 0) continue
        count++
        console.log(`${relative(root, f)}:${source.slice(0, box.index + button).split("\n").length}  Alert 안의 버튼은 안내 아래에 분리`)
      }
    }
    // 셀 편집기는 표의 높이·배경을 물려받는 전용 입력이다. 일반 폼 컨트롤은 공통 부품을 사용한다.
    if (d === "src/ui" && f.endsWith(".tsx")) {
      for (const m of source.matchAll(/<(?:select|textarea)\b|<input\b[^>]*?\btype\s*=\s*["']checkbox["']/g)) {
        count++
        console.log(`${relative(root, f)}:${source.slice(0, m.index).split("\n").length}  기본 폼 요소 대신 공통 Select·Textarea·Checkbox 사용`)
      }
    }
    source
      .split("\n")
      .forEach((line, i) => {
        // 원본 창·표도 빌드할 때 app.css에서 읽는다.
        if (!/\.test\./.test(f) && !/^\s*(\/\/|\*|\/\*)/.test(line) && /#(?:[a-f\d]{6}|[a-f\d]{3})\b(?=["'`;\s])|\brgba?\(\s*\d/i.test(line)) {
          count++
          console.log(`${relative(root, f)}:${i + 1}  직접 지정한 색 대신 역할 토큰`)
        }
        for (const { re, why, only } of rules) {
          if (only?.test(f)) continue
          for (const m of line.matchAll(re)) {
            count++
            console.log(`${relative(root, f)}:${i + 1}  ${m[0]}  → ${why}`)
          }
        }
      })
  }
}
// app.css에 정의만 하고 쓰지 않는 색 토큰. 유틸리티(bg-…), var(), 문서 쪽 상수(C.infoBg) 중 하나로 쓰이면 된다.
const css = readFileSync(join(root, "src/styles/app.css"), "utf8")
const used = css.replace(/--color-[\w-]+:\s*var\(--[\w-]+\);/g, "") + ["src"].flatMap((d) => [...files(join(root, d))]).filter((f) => !/\.test\./.test(f)).map((f) => readFileSync(f, "utf8")).join("\n")
for (const [, name] of css.matchAll(/--color-([\w-]+):\s*var\(--\1\);/g)) {
  const camel = name.replace(/-(\w)/g, (_, c) => c.toUpperCase())
  if (new RegExp(`\\b(?:C|nativeColors)\\.${camel}\\b`).test(used)) continue
  if (new RegExp(`(?:var\\(--(?:color-)?|(?<![\\w-])(?:bg|text|border(?:-[lrtbxy])?|ring|outline|fill|stroke|divide|decoration|caret|accent)-)${name}(?![\\w-])`).test(used)) continue
  count++
  console.log(`src/styles/app.css  --${name}  → 쓰는 곳이 없는 토큰`)
}
for (const [key, remaining] of nativeButtons) {
  if (!remaining) continue
  count++
  console.log(`${key}  사용하지 않는 버튼 예외 ${remaining}건. 승인 목록을 확인하세요.`)
}
for (const error of designErrors(root)) {
  count++
  console.log(error)
}
if (count) {
  console.log(`\n토큰 규칙 위반 ${count}건`)
  process.exit(1)
}
console.log("토큰 규칙 위반 없음")
