import { readFileSync, readdirSync } from "node:fs"
import { join, relative, resolve, posix } from "node:path"
import { API } from "typescript/unstable/sync"
import { SyntaxKind as K } from "typescript/unstable/ast"

export function walk(node, visit) {
  if (visit(node) !== false) node.forEachChild(child => { walk(child, visit) })
}

export function moduleName(file, from) {
  if (!from) return ""
  const path = from.startsWith("@/") ? "src/" + from.slice(2)
    : from.startsWith(".") ? posix.join(posix.dirname(file), from) : from
  return path.replace(/\.[jt]sx?$/, "")
}

// 타입과 주석, 쓰지 않는 import를 실제 부품으로 세지 않는다.
export function bindings(file, tree) {
  const imports = new Map(), exports = new Set(), names = new Set()
  for (const s of tree.statements) {
    if (s.kind === K.ImportDeclaration && !s.importClause?.isTypeOnly) {
      const clause = s.importClause
      const from = moduleName(file, s.moduleSpecifier.text)
      if (clause?.name) imports.set(clause.name.text, [from, "default"])
      const named = clause?.namedBindings
      if (named?.name) imports.set(named.name.text, [from, "*"])
      for (const e of named?.elements ?? []) if (!e.isTypeOnly)
        imports.set(e.name.text, [from, e.propertyName?.text ?? e.name.text])
    }
    if (s.kind === K.ExportDeclaration && !s.isTypeOnly) {
      for (const e of s.exportClause?.elements ?? []) if (!e.isTypeOnly) exports.add(e.name.text)
    }
    if (!s.modifiers?.some(m => m.kind === K.ExportKeyword)) continue
    if (s.kind === K.FunctionDeclaration || s.kind === K.ClassDeclaration) exports.add(s.name?.text ?? "default")
    for (const d of s.declarationList?.declarations ?? []) if (d.name.text) exports.add(d.name.text)
  }
  walk(tree, n => {
    if (n.kind === K.ImportDeclaration || n.kind === K.ExportDeclaration ||
        n.kind === K.TypeQuery || n.kind === K.TypeReference) return false
    if (n.kind !== K.Identifier || n.parent.kind === K.PropertyAccessExpression && n.parent.name === n) return
    const binding = imports.get(n.text)
    if (binding) {
      const [from, name] = binding
      names.add(from + "#" + (name === "*" ? n.parent.name?.text : name))
    }
  })
  return { imports, exports, names }
}

export function projectFiles(root, inspect) {
  const api = new API({ cwd: root })
  try {
    const program = api.updateSnapshot({ openProject: resolve(root, "tsconfig.json") }).getProjects()[0].program
    const files = new Map()
    for (const path of program.getSourceFileNames()) {
      const file = relative(root, path).replaceAll("\\", "/")
      if (!/^src\/.*\.tsx?$/.test(file) || /\.(test|d)\.tsx?$/.test(file)) continue
      const tree = program.getSourceFile(path)
      files.set(file, { tree, ...bindings(file, tree) })
    }
    return inspect(files)
  } finally { api.close() }
}

const slug = title => title.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replaceAll(" ", "-")
const quoted = /「([^」]+)」/g

export function manualErrors(guide, references, files) {
  const errors = []
  const headings = new Set([...guide.matchAll(/^#+ (.+)$/gm)].map(m => m[1].trim()))
  const anchors = new Set([...headings].map(slug))
  for (const [file, text] of references) {
    for (const [i, line] of text.split(/\r?\n/).entries()) {
      const bad = name => errors.push(`${file}:${i+1}  ${name} → 기준서 「쓰는 컴포넌트」 등 실제 절 이름이나 제목 링크를 쓰세요.`)
      for (const m of line.matchAll(/design-tokens\.md#([^\s)"'`]+)/g)) {
        let id = m[1]
        try { id = decodeURIComponent(id) } catch {}
        if (!anchors.has(id)) bad(id)
      }
      const table = file === "docs/ui-work.md" && line.startsWith("|")
      const groups = table ? [line] : [...line.matchAll(/(?:design-tokens\.md`?(?:의)?|기준서)\s*(「[^」]+」(?:(?:과|와|,|·)\s*「[^」]+」)*)/g)].map(m => m[1])
      for (const group of groups) for (const [, title] of group.matchAll(quoted))
        if (!headings.has(title)) bad(title)
    }
  }

  const catalog = guide.split(/^## 쓰는 컴포넌트\s*$/m)[1]?.split(/^## /m)[0] ?? ""
  let rows = 0
  for (const line of catalog.split(/\r?\n/)) {
    if (!line.startsWith("|") || /^\|\s*(부품|---)/.test(line)) continue
    rows++
    const columns = line.split("|")
    const ticks = s => [...s.matchAll(/`([^`]+)`/g)].map(m => m[1])
    const names = ticks(columns[1]), examples = ticks(columns.at(-2))
    const bad = detail => errors.push("docs/design-tokens.md 「쓰는 컴포넌트」 " + detail + " → 내보낸 부품명과 실제 사용 파일을 백틱으로 적으세요.")
    if (!names.length || !examples.length) bad(line)
    const sources = examples.map(p => "src/" + (p.startsWith("ui/") ? "" : "components/ui/") + p + ".tsx")
    const matches = (p, name) => {
      const f = files.get(p)
      return f?.exports.has(name) || f?.imports.has(name) && f.names.has(f.imports.get(name).join("#"))
    }
    for (const p of sources) if (!names.some(n => matches(p,n))) bad(p)
    for (const name of names) if (!sources.some(p => matches(p,name))) bad(name + " (" + examples.join(", ") + ")")
  }
  if (!rows) errors.push("docs/design-tokens.md 「쓰는 컴포넌트」에 부품과 대표 파일 표를 복원하세요.")
  return errors
}

export function designErrors(root) {
  const read = f => readFileSync(join(root, f), "utf8")
  const refs = new Map()
  for (const dir of ["docs","scripts","src","previews"]) {
    for (const name of readdirSync(join(root,dir), { recursive:true })) {
      if (!/\.(?:md|[cm]?[jt]sx?|css)$/.test(name) || /\.test\.mjs$/.test(name)) continue
      const file = dir + "/" + name.replaceAll("\\","/")
      const source = read(file)
      if (/design-tokens\.md|기준서|ui-work\.md/.test(source) || file === "docs/ui-work.md") refs.set(file,source)
    }
  }
  for (const file of ["AGENTS.md","README.md",".github/pull_request_template.md"]) refs.set(file, read(file))
  const limits = JSON.parse(read("scripts/design-limits.json"))
  return projectFiles(root, files => [
    ...manualErrors(read("docs/design-tokens.md"), refs, files),
    ...guardErrors(files, limits),
  ])
}


// 별도 값 모델을 쓰는 화면까지 업무 분기로 추측하지 않는다. 실제 플토 키와 그리드 표식만 센다.
const field = /^(?:ord|shop|sale|prod|opt|stock|order|to|ship|ol|sku|invoice|memo|set|inq|bundle|multi|search|date|carr|depot|map|notsale|addcontent)_[a-z]\w*$/
const flags = new Set(["gridEl","entity","isOrderList","productQuery","skuProduct","serviceKind"])
const literal = n => n?.kind === K.StringLiteral || n?.kind === K.NoSubstitutionTemplateLiteral
const attribute = (n, name) => n.attributes.properties.find(a => a.name?.text === name)?.initializer
const value = a => a?.kind === K.JsxExpression ? a.expression : a
const shared = "src/components/ui/"

export function screenFacts(file, {tree, imports}, bridgeKeys) {
  const common = file.startsWith(shared)
  const screen = /^src\/(ui|content)\//.test(file)
  const issues = [], fields = [], branches = []
  function add(n, key, fix) {
    issues.push({ key, location:file + ":" + tree.text.slice(0,n.pos).split("\n").length, fix })
  }
  function checkClass(n, button) {
    const classes = attribute(n,"className")
    const style = value(attribute(n,"style"))
    const report = (node, token) => add(node, (button ? "Button " + (literal(node) ? node.text : token) : "창 " + token), button
      ? "「버튼」의 size(sm·xs·icon 등)를 쓰세요."
      : "「창」의 WorkDialog size 또는 dialogWidth를 쓰세요.")
    if (classes) walk(classes, part => {
      if (!literal(part) && ![K.TemplateHead,K.TemplateMiddle,K.TemplateTail].includes(part.kind)) return
      for (const token of part.text.split(/\s+/)) {
        // 자식 아이콘의 [&_svg]:size-* 및 min-h-*는 버튼 높이 재지정이 아니다.
        if (/\[&[^\]]*(?:_|>)[^\]]*\]:/.test(token) || token.startsWith("*:")) continue
        const utility = token.replace(/^(?:[\w-]+:|@?\[[^\]]+\]:)*!?/,"")
        if ((button ? /^(h|size)-./ : /^(?:w|min-w|max-w|size)-./).test(utility)) report(part,token)
      }
    })
    for (const p of style?.properties ?? []) if ((button ? /^height$/ : /^(?:width|minWidth|maxWidth)$/).test(p.name?.text)) report(p,p.name.text)
    if (!button && attribute(n,"width")) report(n,"width")
  }
  walk(tree, n => {
    const parent = n.parent
    if (common && literal(n) && (parent.kind === K.ImportDeclaration || parent.kind === K.ExportDeclaration ||
        parent.kind === K.ImportType || parent.kind === K.LiteralType && parent.parent.kind === K.ImportType ||
        parent.kind === K.CallExpression && (parent.expression.kind === K.ImportKeyword || parent.expression.text === "require")) &&
        /^src\/bridge(?:\/|$)/.test(moduleName(file,n.text)))
      add(n,n.text,"「쓰는 컴포넌트」의 공통 값과 콜백을 화면에서 넘기세요.")
    if (!screen) return
    if (file.startsWith("src/ui/") && (literal(n) || n.kind === K.Identifier)) {
      const property = parent.kind === K.PropertyAccessExpression && parent.name === n ||
        parent.kind === K.ElementAccessExpression && parent.argumentExpression === n ||
        parent.kind === K.BindingElement && (parent.propertyName ?? parent.name) === n
      if (field.test(n.text) && (bridgeKeys.has(n.text) || file.endsWith("/shell/menu-layout.ts")) &&
          (property || parent.name === n || literal(n) && parent.kind !== K.JsxAttribute)) {
        if (file.endsWith("/shell/menu-layout.ts")) branches.push(n.text) // 플토 메뉴 경로
        else fields.push(n.text)
      }
      if (property && flags.has(n.text) || literal(n) && parent.kind !== K.JsxAttribute && /(?:\bui-view\b|\bng-(click|hide|show|model|if)\b|^main\.\w+)/.test(n.text))
        branches.push(n.text)
    }
    const bypass = method => add(n,"창 직접 생성 "+method,"「창」의 WorkDialog 또는 LayerFrame을 쓰세요.")
    if (n.kind === K.CallExpression && n.expression.kind === K.PropertyAccessExpression &&
        (n.expression.name.text === "createElement" && n.arguments[0]?.text === "dialog" ||
         n.expression.name.text === "showModal" && file !== "src/ui/DialogFrame.tsx")) bypass(n.expression.name.text)
    if (n.kind !== K.JsxOpeningElement && n.kind !== K.JsxSelfClosingElement) return
    const tag = n.tagName
    const [from,imported] = imports.get(tag.expression?.text ?? tag.text) ?? []
    const name = imported === "*" ? tag.name?.text : imported
    const button = from === shared+"button" && name === "Button"
    const dialog = from?.startsWith("src/ui/") && /^(WorkDialog|DialogContent|DialogFrame|LayerFrame|ReviewDialog|ConfirmDialog|LeaveDialog)$/.test(name)
    if (button || dialog) checkClass(n,button)
    if (file === "src/ui/DialogFrame.tsx" || file === "src/ui/LayerFrame.tsx") return
    if (/^(?:alert)?dialog$/.test(value(attribute(n,"role"))?.text) || value(attribute(n,"aria-modal"))?.text === "true" || value(attribute(n,"aria-modal"))?.kind === K.TrueKeyword) bypass("role")
    if (dialog && name === "DialogFrame" && file !== "src/ui/ConfirmDialog.tsx" && !attribute(n,"anchor"))
      add(n,"직접 DialogFrame","「창」의 WorkDialog를 쓰고 셀 옆에만 anchor를 쓰세요.")
  })
  return {issues, fields, branches}
}

export function guardErrors(files, limits) {
  // shop_local 같은 화면 전용 이름은 플토 필드로 추정하지 않는다.
  const bridgeKeys = new Set()
  for (const [file,f] of files) if (file.startsWith("src/bridge/")) walk(f.tree, n => {
    if ((literal(n) || n.kind === K.Identifier) && field.test(n.text)) bridgeKeys.add(n.text)
  })
  const used = new Set([...files.values()].flatMap(f => [...f.names]))
  const errors = [], remaining = new Map(Object.entries(limits.exceptions))
  for (const [file, f] of files) {
    if (file.startsWith(shared)) for (const name of f.exports) {
      if (/^[A-Z][a-zA-Z0-9]*[a-z]/.test(name) && !used.has(file.replace(/\.tsx?$/,"")+"#"+name))
        errors.push(`${file}  ${name} → 「쓰는 컴포넌트」 실제 화면에서 사용하거나 미사용 부품을 제거하세요.`)
    }
    const facts = screenFacts(file,f,bridgeKeys)
    for (const issue of facts.issues) {
      const id = file+" "+issue.key
      const entry = remaining.get(id)
      if (entry?.reason && entry.count > 0) remaining.set(id,{ ...entry, count:entry.count-1 })
      else errors.push(`${issue.location}  ${issue.key} → ${issue.fix}`)
    }
    for (const key of ["fields","branches"]) {
      const count = facts[key].length, max = limits.bridge[file]?.[key] ?? 0
      if (count !== max) errors.push(`${file}  ${key} ${max} → ${count} 「쓰는 컴포넌트」 ` +
        (count > max ? "플토 필드·분기를 src/bridge로 옮기세요. "+[...new Set(facts[key])].join(", ")
          : "scripts/design-limits.json의 해당 상한도 낮추세요."))
    }
  }
  for (const [id, item] of remaining) if (item.count) errors.push(id+" → 「버튼」·「창」의 사라진 예외를 design-limits.json에서 빼세요.")
  for (const file in limits.bridge) if (!files.has(file)) errors.push(file+" → 「쓰는 컴포넌트」 삭제된 화면의 상한도 빼세요.")
  return errors
}
