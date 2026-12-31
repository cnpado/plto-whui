// 배포 소스의 정적 사용처만 센다. 실행 건수, 시험, 문서와 미리보기 전용 코드는 제외한다.
import { execFileSync } from "node:child_process"
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { unzipSync } from "fflate"
import { transformSync } from "esbuild"
import { baseline } from "./design-map.mjs"

const root = fileURLToPath(new URL("../", import.meta.url))
const source = name => /^src\/(?:components|ui|styles|content|bridge|lib)\/.*\.(?:tsx?|css)$/.test(name)
  && !/\.test\.|\/CategoryTemplateScreen\.tsx/.test(name)
const clean = s => s.replaceAll("\r\n", "\n").replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, "")
const scan = rev => {
  if (rev) {
    const zip = execFileSync("git", ["archive", "--format=zip", rev, "src"], {cwd:root, maxBuffer:96e6})
    return Object.entries(unzipSync(zip, {filter:f => source(f.name)})).map(([path, content]) => [path, clean(Buffer.from(content).toString())])
  }
  return readdirSync(join(root, "src"), {recursive:true}).map(f => "src/" + f.replaceAll("\\","/"))
    .filter(source).sort().map(f => [f, clean(readFileSync(join(root, f), "utf8"))])
}

const sum = items => items.reduce((n, item) => n + item, 0)
const counts = (text, re, normalize = s => s) => {
  const found = new Map()
  for (const match of text.matchAll(re)) {
    const name = normalize(match[1] ?? match[0])
    found.set(name, (found.get(name) || 0) + 1)
  }
  return Object.fromEntries([...found].sort(([a],[b]) => a.localeCompare(b, "en", {numeric:true})))
}

function components(files) {
  const calls = new Map()
  const definitions = files.filter(([f]) => f.startsWith("src/components/ui/") && f.endsWith(".tsx"))
  for (const [file, source] of definitions) {
    const exports = [...source.matchAll(/export (?:function|const) ([A-Z]\w*)|export \{([^}]+)}/g)]
      .flatMap(m => m[1] ? [m[1]] : m[2].split(",").map(x => x.trim()).filter(x => /^[A-Z]\w+$/.test(x)))
    for (const name of exports) calls.set(name, {file:file.slice(18,-4), sites:0, from:new Set()})
  }
  for (const [path, text] of files.filter(([p]) => p.endsWith(".tsx"))) {
    const js = transformSync(text, {loader:"tsx", jsx:"automatic", charset:"utf8"}).code
    const names = new Map()
    for (const [, list, from] of js.matchAll(/import \{([^}]+)} from "([^"]+)"/g)) {
      if (!from.includes("components/ui/") && !(path.includes("components/ui/") && from.startsWith("."))) continue
      for (const spec of list.split(",")) {
        const [name, alias = name] = spec.trim().split(" as ")
        if (calls.has(name)) names.set(alias, name)
      }
    }
    for (const [,name] of js.matchAll(/\b(?:jsxs?|createElement)\(\s*([A-Z]\w*)\b/g)) {
      const item = calls.get(names.get(name) ?? name)
      if (!item || !names.has(name) && !path.endsWith("/" + item.file + ".tsx")) continue
      item.sites++
      item.from.add(path)
    }
  }
  return Object.fromEntries([...calls].map(([name, c]) => [name, [c.file, c.sites, c.from.size]]))
}

const boundary = /(?:\.entity\b|\.gridEl\b|\.isOrderList\b|\.productQuery\b|\.skuProduct\b|\.serviceKind\b|\bui-view\b|\bng-(?:click|hide|show|model|if)\b|\bmain\.[a-zA-Z]\w*|(?<!\w)(?:ord|shop|sale|prod|opt|stock|order|to|ship|ol|sku|invoice|memo|set|inq|bundle|multi|search|date|carr|depot|map|notsale|addcontent)_[a-z]\w*)/g
const localColors = /#[0-9a-fA-F]{3,8}\b|\brgba?\([\d .,/%]+\)/g
const cssValues = /(?<![\w-])((?:font-(?:size|weight)|line-height|border-radius|gap|padding|margin|height|width)\s*:\s*(?:\d+px ?){1,4})/g
const spacings = /(?<![\w-])((?:gap(?:-[xy])?|space-[xy]|[pm][bltrxy]?)-(?:\d+|\[[\d.]+px\]|related|group|section|panel|window))(?![\w-])/g
const roles = /(?<![\w-])((?:text-(?:title|caption|label|body|table)|panel-heading|type-[\w-]+|font-(?:medium|normal|semibold)))(?![\w-])/g
const heights = /(?<![\w-])((?:size|h)-(?:\d+|\[\d+px\]|control|compact|cell))(?![\w-])/g
const corners = /(?<![\w-])(rounded(?:-sm|-md|-lg|-xl|-full|-\[\d+px\])?)(?![\w-])/g
const widths = /<(?:DialogFrame|LayerFrame|dialog)\b[^<]*?className=(?:\{cn\()?["'][^"']*?(?<![\w-])w-\[(\d+)px\]/g
const repeats = /className=(?:\{cn\()?["']([^"'\n]{22,})["']/g
const states = /<(Loading|EmptyMessage|LoadFailed|ReloadWarning|Alert|Notice|FieldError|SearchInput|SearchPopover|DialogFooter|DialogTitle|ConfirmDialog|TablePager|PanelHeader|PanelTabs|FilterChip|ToggleGroup|SimpleSelect|Button|ListButton|WorkDialog|WorkPanel|ResultList|LoadState|FieldLabel|SectionTitle|WorkHeader|ChangeRow|TableFrame|SelectionSummary|SidePanel|ActivityTabs)\b/g
export function measure(rev) {
  const files = scan(rev)
  const css = files.find(([p]) => p === "src/styles/app.css")[1]
  const all = files.filter(([p]) => p !== "src/styles/app.css").map(([, s]) => s).join("\n")
  const screens = files.filter(([p]) => /^src\/(?:ui|content)\/.*\.tsx$/.test(p)).map(([, s]) => s).join("\n")
  const shared = files.filter(([p]) => p.startsWith("src/components/ui/") && p.endsWith(".tsx")).map(([, s]) => s).join("\n")
  const native = files.filter(([p]) => /^src\/(?:content|styles)\//.test(p) && p !== "src/styles/app.css").map(([, s]) => s).join("\n")
  const colors = {}, values = new Map()
  for (const [, name] of css.matchAll(/--color-([\w-]+):\s*var\(--\1\);/g)) {
    if (Object.hasOwn(colors, name)) continue
    const camel = name.replace(/-(\w)/g, (_, c) => c.toUpperCase())
    const use = new RegExp("(?:\\b(?:C|nativeColors)\\." + camel + "\\b|(?:var\\(--(?:color-)?|(?<![\\w-])(?:bg|text|border(?:-[lrtbxy])?|ring|outline|fill|stroke|divide|decoration|caret|accent)-)" + name + "(?![\\w-]))", "g")
    colors[name] = [...all.matchAll(use)].length
    const value = css.match(new RegExp("--" + name + ":\\s*([^;]+);"))?.[1]
    if (value && !value.startsWith("var(")) values.set(value, [...values.get(value) ?? [], name])
  }
  const collision = [...values.values()].filter(arr => arr.length > 1).map(arr => arr.join(" · "))
  const links = Object.fromEntries(files.filter(([p]) => p.startsWith("src/ui/")).map(([p,s]) => [p.slice(7), [...s.matchAll(boundary)].length]).filter(([,n]) => n))
  const common = components(files)
  const classCounts = counts(screens, repeats)
  const duplicated = Object.entries(classCounts).filter(([,n]) => n >= 3).sort((a,b) => b[1]-a[1])
  const group = {
    "글자 크기·굵기": counts(screens, roles),
    "간격": counts(screens, spacings),
    "모서리": counts(screens, corners),
    "높이와 정사각": counts(screens, heights),
    "개별 창 폭": counts(screens, widths),
    "공용 부품 안의 글자 조합": counts(shared, roles),
    "공용 부품 안의 간격": counts(shared, spacings),
    "공용 부품 안의 높이와 정사각": counts(shared, heights),
    "공용 부품 안의 모서리": counts(shared, corners),
    "창과 패널·표의 틀": counts(screens, /<(DialogFrame|DialogContent|DialogBody|ReviewDialog|LayerFrame|TaskColumns|DetailLayout|SupportPanel|SheetEditBar|MenuItems|InlineEditor|CellEditor|CellContent|DataTable|OrderTable|GroupTable|Memos)\b/g),
    "원본 CSS 치수": counts(native, cssValues, s => s.trim().replace(/:\s*/, ": ")),
    "원본 CSS 고정색": counts(native, localColors),
    "화면의 동작·상태 태그": counts(screens, states),
    "화면에서 읽는 플토 구조·분기 표식": links,
  }
  const totals = {
    "색 이름": Object.keys(colors).length,
    "값을 직접 중복 선언한 색 묶음": collision.length,
    "원본 스타일의 직접 지정색": sum(Object.values(group["원본 CSS 고정색"])),
    "직접 폭을 적은 창": sum(Object.values(group["개별 창 폭"])),
    "공용 부품 TSX 파일": files.filter(([p]) => p.startsWith("src/components/ui/") && p.endsWith(".tsx")).length,
    "JSX 부품을 내보내는 파일": new Set(Object.values(common).map(v => v[0])).size,
    "공용 JSX 내보내기": Object.keys(common).length,
    "정적 JSX 호출이 없는 내보내기": Object.values(common).filter(([,n]) => !n).length,
    "버튼의 높이·정사각 재지정": [...screens.matchAll(/<Button\b[^<]*?className=(?:\{cn\()?["'][^"']*?\b(?:h|size)-\d+/g)].length,
    "화면의 플토 표식이 있는 파일": Object.keys(links).length,
    "화면의 플토 표식": sum(Object.values(links)),
    "같은 className이 세 번 이상인 조합": duplicated.length,
  }
  return { totals, common, group, colors, collision, duplicated, classCounts }
}

function comparison(first, second) {
  const keys = (a,b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
  const rows = []
  for (const metric of Object.keys(first.totals)) rows.push([metric, first.totals[metric], second.totals[metric]])
  const table = (head, data) => [head, head.map(() => "---"), ...data].map(row => "| " + row.join(" | ") + " |").join("\n")
  const diff = (a,b) => keys(a,b).map(key => "`" + key.trim() + "` " + (a[key] || 0) + "→" + (b[key] || 0)).join(" · ") || "없음"
  const frequent = [...new Set([...first.duplicated.slice(0,12), ...second.duplicated.slice(0,12)].map(([name]) => name))]
  const repeatsFor = m => Object.fromEntries(frequent.map(name => [name, m.classCounts[name]]))
  const all = [
    "# 디자인 사용처 측정",
    "시작점 `" + baseline + "`과 현재 소스를 같은 방법으로 센다. `node scripts/design-metrics.mjs --write`로 갱신한다. " +
      "실행 빈도와 다른 **정적 사용처**다. src의 시험·미리보기 전용 화면과 주석을 제외한다. " +
      "한 위치에서 여러 행을 그려도 한 번으로 센다. 화면 수는 [업무 대장](design-inventory.md)에서 따로 확인한다.",
    "## 전후 비교", table(["값", "시작", "현재"], rows),
    "## 양방향 대조",
    "먼저 직원 동작으로 묶은 뒤 반대로 TSX의 반복 className·상태 부품과 필드, 경로와 분기 표식을 검색했다. " +
      "플토 표식은 src/ui의 원본 행·원본 DOM·업무 종류 플래그와 대표적인 필드 이름의 출현 수다. 순수한 설명용 이름이나 단순한 값 전달도 포함할 수 있으므로 중복 부품 수로 해석하지 않는다. " +
      "화면은 ui·content의 TSX, 공용 부품은 components/ui의 TSX로 분리했다. 간격과 크기는 이름이 적힌 유틸리티를 세며 조건부 값도 포함한다. " +
      "개별 창 폭은 DialogFrame·LayerFrame·dialog의 고정 px 클래스다. 고정색과 치수는 app.css를 뺀 content·styles의 CSS와 상수를 센다. " +
      "원본 치수는 속성명과 px 값이 같고 띄어쓰기만 다르면 합산했다. 동작·상태 태그는 같은 이름을 합산하며, 아래 JSX 표는 가져온 모듈로 구분한다.",
    ...Object.keys(first.group).map(name => "### " + name + "\n\n" + diff(first.group[name], second.group[name])),
    "### 자주 반복한 배치",
    "각 시점에서 3회 이상 반복된 정적 className 중 상위 12개를 합쳤다. 한쪽에서 순위 밖으로 밀려도 실제 출현 횟수를 표시한다. 공백을 포함해 22자 이상인 첫 문자열을 비교한다.",
    diff(repeatsFor(first), repeatsFor(second)),
    "## 색 이름별 참조", "유틸리티·var·원본 매핑의 직접 참조를 센다. CSS 안에서만 참조하는 이름은 0으로 보일 수 있다.",
    diff(first.colors, second.colors),
    "### 시작 시 같은 값", first.collision.join("\n\n") || "없음",
    "### 현재 같은 값", second.collision.join("\n\n") || "없음",
    "## 공용 부품별 JSX 사용처",
    "src/components/ui에서 내보낸 부품을 실제로 그린 위치다. esbuild로 타입과 주석을 걷어 내고 가져온 이름과 별칭을 맞춘다. " +
      "같은 파일 안에서 합성한 부품도 센다. 런타임에 값으로 넘긴 부품과 외부 라이브러리의 내부 호출은 포함하지 않는다. 함수로 부품을 조립하는 menu-parts는 파일 수에만 포함한다.",
    table(["모듈", "부품", "시작 호출", "현재 호출", "현재 사용 파일"], keys(first.common, second.common).map(key =>
      [(second.common[key] || first.common[key])[0], key, first.common[key]?.[1] ?? "—", second.common[key]?.[1] ?? "—", second.common[key]?.[2] ?? "—"])),
  ]
  return all.join("\n\n") + "\n"
}

export const metrics = () => comparison(measure(baseline), measure())
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = metrics()
  if (process.argv.includes("--write")) writeFileSync(join(root, "docs/design-measurements.md"), result)
  console.log(result.split("## 양방향")[0])
}
