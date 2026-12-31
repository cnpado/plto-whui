// 화면과 여는 경로는 따로 센다. 입력은 프로젝트가 관리하는 정의뿐이고 브라우저·계정 데이터는 읽지 않는다.
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { join, resolve } from "node:path"
import { areas, baseline, kinds, native, routes, tasks } from "./design-map.mjs"

const root = fileURLToPath(new URL("../", import.meta.url))
const read = p => readFileSync(join(root, p), "utf8").replaceAll("\r\n", "\n")
const words = s => s.split(" ").filter(Boolean)
const rows = areas.flatMap(([, pages]) => pages)
const samples = rows.flatMap(row => words(row[5]))
const verbs = new Set(tasks.map(t => t[0]))
const requireMap = (ok, clue) => {
  if (!ok) throw Error("디자인 조사 목록을 확인하세요. " + clue)
}

export function checkSamples(galleries) {
  const available = new Map(galleries.map(g => [g.file.replace(/\.html$/, ""), g.ids]))
  for (const sample of samples) {
    const [file, id] = sample.split("#")
    requireMap(available.get(file)?.includes(id), sample)
  }
  for (const file of available.keys()) requireMap(samples.some(s => s.startsWith(file + "#")), file)
}

function sourceFiles() {
  return readdirSync(join(root, "src"), {recursive:true}).map(f => "src/" + f.replaceAll("\\","/"))
    .filter(p => /\.tsx?$/.test(p) && !p.includes(".test.")).sort()
}

function checkOwners(files) {
  const owners = new Set()
  const unique = new Set()
  for (const [name, from, roles, frame, sources, examples, why] of rows) {
    requireMap(name && from && frame && sources && (examples || why) && !unique.has(name), name)
    unique.add(name)
    requireMap(roles && words(roles).every(r => verbs.has(r)), name + " " + roles)
    for (const file of words(sources)) {
      const path = "src/" + (/^(content|components|bridge)\//.test(file) ? "" : "ui/") + file
      requireMap(files.includes(path + ".tsx") || files.includes(path + ".ts"), file)
      owners.add(path)
    }
  }
  for (const p of files.filter(f => /^src\/(ui|content)\/.*\.tsx$/.test(f)))
    requireMap(owners.has(p.slice(0, -4)), p)
}

function menuRoutes(source) {
  const menu = read("previews/menu-frame.jsx").split("const BOTTOM")[0]
  const labels = new Map([...menu.matchAll(/"([^"|\n]+)\|(\w+)(?:\|\d+)?"/g)].map(m => [m[2], m[1]]))
  const plan = read("src/ui/shell/menu-layout.ts").split("export function arrangeMenu")[0]
  const names = new Set([...plan.matchAll(/"([a-zA-Z][\w_]+)"/g)].map(m => m[1]))
  const records = routes.flatMap(([frame, roles, why, keys]) => words(keys).map(key => {
    requireMap(names.has(key) && labels.has(key) && frame && words(roles).every(r => verbs.has(r)), key)
    return [labels.get(key), "main." + key, roles, frame, why]
  }))
  requireMap(new Set(records.map(r => r[1])).size === records.length, "중복 경로")
  for (const key of new Set([...names, ...labels.keys()])) requireMap(records.some(r => r[1] === "main." + key), key)
  records.push(["쇼핑몰 상품 등록", "main.online_product_add", "고르기 고치기 실행", "원본 양식", "단계별 등록과 참고 상품"])
  for (const [, state] of source.matchAll(/["'](main\.\w*[a-zA-Z0-9])["']/g))
    requireMap(records.some(r => r[1] === state), state)
  return records
}

function actions() {
  const groups = read("src/bridge/row-actions.ts").split("const TABLE:")[1].split("\n]")[0]
  const labels = { R:"필수", O:"선택 또는 전체", N:"없이 실행" }
  const entries = [...groups.matchAll(/\["(\w+)",\s*([RON]),\s*\[([^]*?)\]\]/g)]
  const records = entries.flatMap(([, kind, need, list]) => {
    requireMap(kinds[kind], "작업 " + kind)
    return [...list.matchAll(/"([^"]+)"/g)].map(([, name]) => [name, labels[need], ...kinds[kind]])
  })
  requireMap(entries.length === (groups.match(/\["\w+",\s*\w+,/g) || []).length && records.length > 0, "작업 분류 누락")
  records.push(["쇼핑몰상품(유형) 추가", "필수", "고르기 고치기 실행", "유형별 등록과 검증"],
    ["쇼핑몰상품(유형)·옵션 다운로드", "선택 또는 전체", "실행 결과", "선택과 전체 범위"])
  return records
}

function tables() {
  const defs = read("src/bridge/table-connections.ts")
  const entries = [...defs.matchAll(/\{ (id|match): "([^"]+)", label: "([^"]+)"/g)]
  requireMap(entries.length && entries.length === (defs.match(/label: "/g) || []).length, "표 연결")
  return entries.map(([, type, key, title]) => [title, type === "id" ? "그리드" : "HTML", key, "훑기 고르기", "창 안 표"])
}

export function inventory() {
  const files = sourceFiles()
  checkOwners(files)
  const source = files.map(read).join("\n")
  const controls = native.flatMap(r => words(r[0]))
  for (const [, name] of (source + "\n" + read("docs/native-dialogs.md")).matchAll(/\b(\w+Ctrl)\b/g))
    requireMap(controls.includes(name), name)
  for (const [id, , roles, frame, why] of native) requireMap(frame && why && words(roles).every(r => verbs.has(r)), id)
  return { menu: menuRoutes(source), commands: actions(), connected: tables(), owners: files.filter(p => /^src\/(ui|content)\/.*\.tsx$/.test(p)).length, controls }
}

const table = (header, entries) => [
  header, header.split("|").map(() => "---").join("|"),
  ...entries.map(entry => entry.map(s => (s || "공통").replaceAll("|", "\\|")).join("|")),
].map(line => "| " + line.replaceAll("|", " | ") + " |").join("\n")

export function report() {
  const { menu, commands, connected, controls, owners } = inventory()
  const sections = [
    "# 직원 업무별 화면 대장",
    "2026-12-31 시작점은 `origin/main`을 `dev`로 빨리 감기 병합한 **`" + baseline + "`** 이다. " +
    "시작점의 시험 532건, 미리보기 30종 716상태를 기준으로 삼았다. 배포와 PR은 포함하지 않는다.",
    "## 범위와 세는 법",
    "직원의 동작 " + tasks.length + "가지에 화면·패널·팝오버 등 " + rows.length + "개 단위를 연결했다. " +
    "메뉴 경로 " + (menu.length - 1) + "개와 등록 경로 1개, 선택 처리·버튼 " + commands.length +
    "종(유형별 패턴 포함), 식별한 원본 컨트롤러 " + controls.length + "종, 창 안 표 " + connected.length +
    "개, UI와 연결부의 TSX 파일 " + owners + "개를 역대조했다. 한 창을 여러 곳에서 열거나 여러 동작을 한 창에서 하므로 이 수들은 더하지 않는다.",
    "‘틀’에는 직원이 보는 배치와 그 자리를 그리는 대표 부품을 적었다. ‘구현’은 src/ui 기준 파일명이며 content·bridge·components는 src 기준이다. " +
    "비교 예시는 같은 화면의 대표 상태를 가리킨다. 조사 이력 카드와 로딩·선택·오류 등 상태를 각각 별도 화면으로 세지 않는다. [재조사 결과와 남은 차이](design-decisions.md)에서 확인 범위를 볼 수 있다.",
    "실행 경로는 `erp-shell` → 메뉴·업무 탭, `content/main` → 검색과 표, `row-actions` → 도구 줄·우클릭, `modal-takeover`·`takeover-dialogs` → 작업 창, `detail-dialog` → 원본 양식, `table-connections` → 창 안 표다. " +
    "대장은 [정의](../scripts/design-map.mjs)와 이 경로에서 다시 만든다. `node scripts/design-inventory.mjs --write`로 갱신하고 `npm run preview:states`로 예시와 배포 모듈을 대조한다.",
    "확장 프로그램 알림은 `background.ts`가 브라우저 기본 알림으로 표시한다. 업데이트는 적용 동작으로 이어지며 멘션과 클레임은 알림을 보낸 탭의 해당 목록으로 이동한다. " +
    "브라우저가 그리는 알림은 별도 whUI 창으로 세지 않고 도착 화면에 여는 경로를 적었다.",
    "권한에 따라 추가되는 미등록 메뉴(가격비교 등), 주소 없는 바로가기, 원격에서 새로 주는 하위 메뉴·행 링크와 다른 주소의 iframe 내부는 저장소로 이름을 열거할 수 없다. " +
    "이들은 각각 **원본 이동**, **메뉴에서 골라 실행**, **원본 양식에서 고치기**로 분류한다. 숨겨진 작업을 만들지 않는다. 원본의 일반 창·안내·표 외곽에는 같은 규칙을 적용한다. " +
    "확장 코드와 권한 표본의 대조 결과이며 플토 서버의 모든 계정을 직접 방문한 기록은 아니다.",
    "## 동작별 비교",
    "공통은 업무 차이가 없어 하나의 방식을 쓰는 자리다. 플토 연결에 따른 시각 차이와 근거 없는 차이는 없애고, 업무상 필요한 입력·검증은 정해진 본문 또는 원본 슬롯에만 둔다.",
    table("묶음|판단할 것|발생 원인과 이전 차이|부품·조작·문구·상태 기준|업무상 다른 이유", tasks),
    "## 전체 메뉴와 업무 탭",
    table("화면|경로|동작|틀|열·연결", menu),
  ]
  for (const [title, pages] of areas) {
    sections.push("## " + title, table("화면과 세부 동작|여는 곳|묶음|틀|구현|비교 예시|다르게 남기는 이유",
      pages.map(([name, from, roles, frame, parts, examples, why]) => [
        name, from, roles, frame, parts,
        words(examples).map(sample => {
          const [file, id] = sample.split("#")
          return "[" + id + "](../previews/" + file + ".html#only-" + id + ")"
        }).join(" ") || "원본 전용", why,
      ])))
  }
  sections.push("## 원본 창과 대체 경로",
    "교체 범위는 [원본 창 판단](native-dialogs.md)을 따른다. 원본이 관장하는 저장·전송·대상 검증과 창 종료 후 재조회는 건드리지 않는다. 요청 형태가 다르면 원본으로 돌아간다.",
    table("컨트롤러|창·패널|묶음|틀|이유", native),
    "## 도구 줄과 우클릭에서 이어지는 작업",
    "모두 메뉴 틀을 쓴다. 표에서 선택한 건에 적용할 작업은 같은 항목을 우클릭에서도 쓴다. 이어지는 전용 창은 앞의 영역별 목록을 우선한다. 나머지는 원본 창·확인·직접 실행 중 플토의 기존 처리에 위임한다. ‘선택 또는 전체’는 플토가 선택 없이도 허용한 경우이며 실제 범위는 기존 검사를 따른다.",
    table("작업|선택 조건|묶음|원본이 정하는 것", commands),
    "## 원본 안에서 연결하는 표",
    "그리드의 열과 HTML 표의 제목을 대조한 뒤 일치할 때 DataTable에 연결한다. 표시만 공통으로 맞출 입력·스위치 표, 바코드 출고, 중복의심 묶음, 태그 색, 그룹 상품 추가, 세트 구성, 동적 정산 열, 합계·행 전체 클릭과 도움말 예시 표는 원본 표 틀에서 훑기·고치기를 유지한다.",
    table("화면|종류|연결 위치|묶음|틀", connected))
  return sections.join("\n\n") + "\n"
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = "docs/design-inventory.md"
  const md = report()
  if (process.argv.includes("--write")) writeFileSync(join(root, file), md)
  else requireMap(read(file) === md, file + " 갱신")
  console.log(md.split("\n")[6])
}
