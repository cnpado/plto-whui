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
  return projectFiles(root, files => manualErrors(read("docs/design-tokens.md"), refs, files))
}
