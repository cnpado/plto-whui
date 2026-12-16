/*
 * ERP 셀 템플릿(HTML 문자열) → 가벼운 노드 트리.
 *
 * ERP는 행마다 셀 HTML을 문자열로 만들어 Angular로 컴파일한다. 새 표는 그 문자열을 직접 넣지 않고
 * DOMParser(스크립트가 실행되지 않는 문서)로 읽어 허용한 모양(글자, 버튼, 배지, 점, 이미지)만 React로 다시 그린다.
 * ERP 스타일 클래스(btn, label, bg-orange-800…)는 Shadow DOM 안에 없으므로 뜻(색 계열)만 뽑아 쓴다.
 */

export interface TText {
  t: "text"
  v: string
}
export interface TEl {
  t: "el"
  tag: string
  classes: string[]
  attrs: Record<string, string>
  children: TNode[]
}
export type TNode = TText | TEl

const KEEP_ATTRS = new Set(["ng-click", "ng-disabled", "ng-class", "ng-bind", "uib-tooltip", "tooltip-value", "src", "title"])
const cache = new Map<string, TNode[]>()
let parser: DOMParser | undefined
const parse = (html: string) => (parser ??= new DOMParser()).parseFromString(`<!doctype html><body>${html}</body>`, "text/html")

export function parseTemplate(html: string): TNode[] {
  let nodes = cache.get(html)
  if (nodes) return nodes
  // 템플릿에는 HTML 엔터티로 이스케이프된 사용자 데이터가 들어 있다. 파서가 그대로 풀어 준다.
  const doc = parse(html)
  nodes = convert(doc.body.childNodes)
  if (cache.size > 40000) cache.clear()
  cache.set(html, nodes)
  return nodes
}

function convert(list: NodeListOf<ChildNode>): TNode[] {
  const out: TNode[] = []
  list.forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const v = n.textContent ?? ""
      if (v.trim()) out.push({ t: "text", v: v.replace(/\s+/g, " ") })
      else if (v && out.length) out.push({ t: "text", v: " " })
      return
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return
    const el = n as Element
    const tag = el.tagName.toLowerCase()
    if (tag === "script" || tag === "style") return
    const attrs: Record<string, string> = {}
    for (const a of Array.from(el.attributes)) if (KEEP_ATTRS.has(a.name)) attrs[a.name] = a.value
    out.push({ t: "el", tag, classes: Array.from(el.classList), attrs, children: convert(el.childNodes) })
  })
  return out
}

export type Tone = "success" | "danger" | "warning" | "info" | "violet" | "muted" | null

/** ERP 색 클래스(text-success-600, bg-orange-800, btn-success…)에서 색 계열만 뽑는다. */
export function toneOf(classes: string[]): Tone {
  const s = classes.join(" ")
  if (/(success|green|teal)/.test(s)) return "success"
  if (/(danger|red|pink)/.test(s)) return "danger"
  if (/(warning|orange|amber|yellow)/.test(s)) return "warning"
  if (/(primary|info|blue|indigo|cyan)/.test(s)) return "info"
  if (/(violet|purple)/.test(s)) return "violet"
  if (/(grey|gray|slate|default)/.test(s)) return "muted"
  return null
}

/** 템플릿 글자에서 "null"·"undefined"처럼 ERP가 그대로 찍는 빈 값을 지운다. */
export function cleanText(v: string): string {
  const s = v.trim()
  return s === "null" || s === "undefined" ? "" : v
}

/** 메모처럼 HTML일 수 있는 글을 줄바꿈을 살린 글자로 바꾼다(스크립트가 실행되지 않는 문서에서 읽음). */
export function htmlToText(html: string): string {
  if (!/[<&]/.test(html)) return html
  const withBreaks = html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li)>/gi, "\n")
  const doc = parse(withBreaks)
  return (doc.body.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim()
}

export function textOf(nodes: TNode[]): string {
  return nodes.map((n) => (n.t === "text" ? n.v : textOf(n.children))).join("")
}

/** 메뉴 항목 HTML에서 보이는 글자만(도움말 아이콘 <i> 제외). */
export function labelOf(nodes: TNode[]): string {
  return nodes
    .map((n) => (n.t === "text" ? n.v : n.tag === "i" ? "" : labelOf(n.children)))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
}

/** 메뉴 항목 HTML 안의 도움말 문구(uib-tooltip / tooltip-value). */
export function tooltipOf(nodes: TNode[]): string | undefined {
  for (const n of nodes) {
    if (n.t !== "el") continue
    const t = n.attrs["uib-tooltip"] || n.attrs["tooltip-value"]
    if (t) return t
    const inner = tooltipOf(n.children)
    if (inner) return inner
  }
  return undefined
}

/** 노드 트리 안에 이 클래스를 가진 요소가 있는지. */
export function hasClass(nodes: TNode[], cls: string): boolean {
  return nodes.some((n) => n.t === "el" && (n.classes.includes(cls) || hasClass(n.children, cls)))
}
