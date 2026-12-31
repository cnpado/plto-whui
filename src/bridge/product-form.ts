/*
 * 「쇼핑몰·마스터 상품 수정」 창의 양식을 다시 짠다.
 *
 * 플토는 카테고리·기본정보·이미지·상세설명·쇼핑몰정보를 탭으로 나누고, 기본정보에는 서른 줄 가까운 항목을 묶음 없이 둔다.
 * 창을 만들기 직전에 양식을 구역별로 묶어 한 화면에 이어 놓는다. 줄은 통째로 옮기기만 하므로 값, 검사, 저장은 플토가 그대로 한다.
 * 양식이 예상과 다르면 플토 창을 원래대로 연다. 머리말과 구역 목록은 ui/ProductForm이 그린다.
 */

import { optionLimits } from "./option-limits"
import type { ReferenceSource } from "@/lib/product-reference"
import type { TemplateSource } from "@/lib/detail-template"
import { templateSource } from "./detail-template"
import { keepSku } from "./keep-sku"
import { skuSource, type SkuSource } from "./sku-check"
import { rememberSkuRow } from "./sku-search"
import { saleStatus } from "./sale-status"
import type { Tone } from "@/lib/display"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

/** tab은 플토의 탭 번호. 저장하지 못했을 때 플토가 이 번호로 문제가 있는 곳을 알려 준다. */
export const SECTIONS = [
  { id: "category", title: "카테고리", tab: 1 },
  { id: "info", title: "기본 정보", tab: 2 },
  { id: "price", title: "가격·수량", tab: 2 },
  { id: "option", title: "옵션·SKU", tab: 2 },
  { id: "image", title: "이미지", tab: 3 },
  { id: "detail", title: "상세설명", tab: 4 },
  { id: "ship", title: "배송·원산지", tab: 2 },
  { id: "notice", title: "고시·인증", tab: 2 },
  { id: "model", title: "모델·식별 정보", tab: 2 },
  { id: "shop", title: "쇼핑몰 설정", tab: 5 },
] as const
export type SectionId = (typeof SECTIONS)[number]["id"]

/** half: 두 칸이 한 줄에 나란히, pair: 한 줄에 항목이 둘, wide: 이름을 위에 두고 전체 폭 */
export type Span = "full" | "half" | "pair" | "wide"
/** 전체 폭 줄의 칸을 공통 열에 놓는 방법(content/product-form-css.ts의 "공통 열"). 없으면 원본 배치를 따른다. */
export type Cell = "short" | "long" | "name" | "keyword" | "fields" | "box" | "action" | "model" | "size"
type Rule = [key: string, section: SectionId, span?: Span, cell?: Cell]
// 앞에서부터 처음 맞는 규칙을 쓰고, 구역 안에서도 이 순서로 놓는다. half는 둘이 이어져야 한 줄을 채운다.
const ROWS: Rule[] = [
  ["판매자관리코드", "info", "full", "short"], ["상품명", "info", "full", "name"], ["promotion_name", "info", "full", "name"], ["키워드", "info", "full", "keyword"], ["차대번호", "info"],
  ["판매가", "price", "pair"], ["원가", "price", "pair"], ["판매수량", "price", "half"], ["단위가격", "price", "half"],
  ["SKU상품매칭", "option", "wide"], ["추가구매옵션", "option", "wide"],
  ["원산지", "ship", "full", "fields"], ["제조국", "ship"], ["과세여부", "ship", "half"], ["HS코드", "ship", "half"], ["배송비종류", "ship", "full", "fields"], ["해외배송여부", "ship", "full", "fields"], ["박스사이즈", "ship", "full", "box"],
  ["내일배송상품", "ship", "half"], ["내일배송가능여부", "ship", "half"], ["배송처", "ship", "half"], ["배송택배사", "ship", "half"], ["배송소요일", "ship", "half"],
  ["묶음배송", "ship", "half"], ["최소구매수량", "ship"], ["최대구매수량", "ship"],
  ["상품정보제공고시", "notice", "full", "action"], ["인증정보", "notice"], ["미성년자구매", "notice"],
  ["모델명", "model", "full", "model"], ["모델번호", "model", "half"], ["사은품", "model", "half"], ["제조일자", "model", "half"], ["유효일자", "model", "half"],
  ["바코드", "model", "half"], ["표준상품코드", "model", "half"], ["ISBN", "model", "half"], ["상품상태", "model", "half"],
]

/** 플토 양식의 항목 이름으로 구역과 놓는 방법을 정한다. 새로 생긴 항목은 마지막 구역에 그대로 둔다. */
export function placeRow(label: string): { section: SectionId; span: Span; order: number; cell?: Cell } {
  const name = label.replace(/\s+/g, "")
  const order = name === "카테고리" ? -1 : ROWS.findIndex(([key]) => name.includes(key))
  if (order < 0) return name === "카테고리" ? { section: "info", span: "full", order, cell: "long" } : { section: "model", span: "full", order: ROWS.length }
  const [, section, span = "full", cell] = ROWS[order]
  return { section, span, order, cell }
}

/** 이름 칸에 한 줄로 들어가게 줄인다. 뜻은 옆의 도움말에 그대로 있다. */
const SHORT: Record<string, string> = {
  "마스터상품 솔루션 카테고리": "마스터상품 카테고리",
  "개별 상품 카테고리(직접 설정)": "개별 카테고리",
}
const SHOWN = "tabActive < 6"
export const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim()

export type Section = { id: string; title: string; tab: number }

export function section(doc: Document, { id, title }: Pick<Section, "id" | "title">) {
  const el = doc.createElement("section")
  el.setAttribute("data-whui-section", id)
  const heading = doc.createElement("h2")
  heading.textContent = title
  el.append(heading)
  return el
}
const known = (id: SectionId) => SECTIONS.find((s) => s.id === id)!

/** 플토가 글자로 넘길 때와 같이 <div />를 닫힌 요소로 읽는다. 그대로 두면 다음 내용까지 그 안에 들어간다. */
export function parseForm(content: string, doc: Document) {
  const box = doc.createElement("div")
  box.innerHTML = content.replace(/<(?!area|br|col|embed|hr|img|input|link|meta|param)(([\w-]+)[^>]*?)\/>/gi, "<$1></$2>")
  return box
}

/** 접어 두는 유의사항. 원본 제목 줄은 구역 제목과 겹쳐 뺀다. */
export function foldNotice(doc: Document, tab: Element) {
  const alert = tab.querySelector(":scope > .alert")
  if (!alert) return
  const details = doc.createElement("details")
  details.className = "whui-note"
  const summary = doc.createElement("summary")
  summary.textContent = "유의사항"
  alert.querySelector(".alert-heading")?.remove()
  alert.replaceWith(details)
  details.append(summary, alert)
}

/** 이름 하나에 칸이 셋인 줄. 다른 줄과 같은 열에 맞도록 이름을 둘로 나눈다. */
function splitModel(doc: Document, head: Element | null, field: Element) {
  const name = [...head?.childNodes ?? []].find((n) => n.nodeType === 3 && n.nodeValue!.trim() === "모델명/브랜드/제조사")
  if (!name || field.querySelectorAll(":scope > div:first-child > .input-group > .form-control").length !== 3) {
    field.removeAttribute("data-whui-cell")
    return
  }
  name.nodeValue = "모델명"
  field.setAttribute("data-whui-name", "모델명/브랜드/제조사")
  const label = doc.createElement("span")
  label.className = "whui-label"
  label.textContent = "브랜드/제조사"
  field.prepend(label)
}

export function table(doc: Document) {
  const el = doc.createElement("table")
  el.className = "table table-p"
  el.setAttribute("data-whui-rows", "")
  el.append(doc.createElement("tbody"))
  return el
}

type Place<Id extends string> = (label: string) => { section: Id; span: Span; order: number; cell?: Cell }
/** 줄을 통째로 옮겨 구역의 표에 순서대로 놓는다. */
export function placeRows<Id extends string>(doc: Document, rows: Element[], place: Place<Id>, sections: Map<Id, Element>) {
  const placed = rows.map((row) => ({ row, head: row.querySelector(":scope > th"), ...place(text(row.querySelector(":scope > th"))) }))
  for (const { row, head, section: id, span, cell } of placed.sort((a, b) => a.order - b.order)) {
    // 이름이 비는 쇼핑몰이 있다(11번가의 홍보문구).
    for (const node of head?.querySelectorAll("*") ?? []) {
      for (const child of node.childNodes) if (child.nodeType === 3 && child.nodeValue!.includes("{{::promotion_name}}")) {
        child.nodeValue = child.nodeValue!.replace("{{::promotion_name}}", "{{promotion_name || getPromotionTitle(row)}}")
      }
    }
    row.setAttribute("data-whui-span", row.querySelectorAll(":scope > th").length > 1 ? "pair" : span)
    const field = row.querySelector(":scope > td")
    if (cell && field) field.setAttribute("data-whui-cell", cell)
    if (cell === "model" && field) splitModel(doc, head, field)
    // 대표 SKU상품처럼 전체 폭 안에서 이름과 고르는 칸이 나란한 줄
    for (const select of row.querySelectorAll(".row.border-on > .col-xs-10 > select")) select.parentElement!.parentElement!.setAttribute("data-whui-pick", "")
    sections.get(id)!.append(row)
  }
}

/** 구역 제목과 같은 이름은 되풀이하지 않는다. 오른쪽의 버튼만 남긴다. */
export function trimDetail(detail: Element) {
  for (const cell of detail.querySelectorAll("table.table-p > tbody > tr > th")) {
    const name = [...cell.querySelectorAll(":scope, :scope > div")].flatMap((el) => [...el.childNodes])
      .find((n) => n.nodeType === 3 && n.nodeValue!.trim() === "상세설명")
    if (!name) continue
    name.parentElement!.querySelector(":scope > .ast")?.remove()
    name.remove()
    cell.closest("table")!.setAttribute("data-whui-tools", "")
  }
}

/** 구역 하나로 이루어진 탭의 내용을 제목 아래로 옮긴다. */
export function wrapSection(doc: Document, el: Element, about: Pick<Section, "id" | "title">) {
  const next = section(doc, about)
  next.append(...el.childNodes)
  el.append(next)
}

/**
 * 플토 양식을 구역으로 묶은 새 양식. 모르는 양식이면 null.
 * 원본에는 폼 안의 폼이 있어 글자로 되돌리면 구조가 달라진다. 그래서 만든 노드를 그대로 넘긴다.
 */
export function rebuildProductForm(content: string, doc = document.implementation.createHTMLDocument("")): Node[] | null {
  const box = parseForm(content, doc)
  const frame = box.querySelector("#prodform_edit > .modal-content.style_b")
  const pane = frame?.querySelector(":scope > .modal-body > .box-content-tabon .tab-content")
  if (!frame || !pane || !frame.querySelector(":scope > .modal-body > .nav-tabs-lg") || !frame.querySelector(":scope > .modal-footer")) return null
  const tab = (n: number) => pane.querySelector(`:scope > .prodform_add[ng-show="tabActive==${n}"]`)
  const tabs = [1, 2, 3, 4, 5].map(tab)
  if (tabs.some((t) => !t)) return null
  const [category, basic, image, detail, shop] = tabs as Element[]
  const source = basic.querySelector(":scope > table.table-p")
  const rows = [...(source?.querySelectorAll(":scope > tbody > tr") ?? [])]
  if (!source || basic.childElementCount !== 1 || rows.length < 10) return null

  // 기본정보의 앞 구역은 이미지 앞에, 나머지는 상세설명 뒤에 둔다.
  const later = basic.cloneNode(false) as Element
  const sections = new Map<SectionId, Element>()
  for (const { id, tab: from } of SECTIONS) {
    if (from !== 2) continue
    const el = section(doc, known(id))
    el.append(table(doc))
    ;(["ship", "notice", "model"].includes(id) ? later : basic).append(el)
    sections.set(id, el.querySelector("tbody")!)
  }
  placeRows(doc, rows, placeRow, sections)
  source.remove()

  const wrap = (el: Element, id: SectionId) => wrapSection(doc, el, known(id))
  foldNotice(doc, category)
  const cate = category.querySelector("table.table-p")
  cate?.setAttribute("data-whui-rows", "")
  for (const node of [...cate?.querySelectorAll("th") ?? []].flatMap((th) => [...th.childNodes])) {
    const short = node.nodeType === 3 && SHORT[node.nodeValue!.trim()]
    if (short) node.nodeValue = short
  }
  for (const button of cate?.querySelectorAll("td > button.ml-10") ?? []) button.classList.remove("ml-10")
  foldNotice(doc, shop)
  for (const cell of shop.querySelectorAll("th")) if (text(cell) === "탬플릿") cell.textContent = "템플릿"
  trimDetail(detail)
  wrap(category, "category")
  wrap(image, "image")
  wrap(detail, "detail")
  wrap(shop, "shop")
  detail.after(later)
  for (const el of [category, basic, image, detail, later, shop]) el.setAttribute("ng-show", SHOWN)
  frame.setAttribute("data-whui-product", "")
  return [...box.childNodes]
}

// ---- 창의 상태 -----------------------------------------------------------------

export type ProductView = {
  /** 이름 앞의 구분. 새로 등록할 때는 비운다. */
  kind: string
  name: string
  brand: string
  /** 쇼핑몰(계정) */
  shop: string
  code: string
  shopNo: string
  status: string
  tone?: Exclude<Tone, null>
  /** 저장하지 못했을 때 플토가 짚은 탭 번호 */
  invalid: number[]
  /** 메모(6)나 로그(7)를 보고 있으면 그 번호 */
  tab: number
  /** 새로 등록하는 화면의 제목. 있으면 상품명 대신 보인다. */
  title?: string
  /** 첫 단계를 마치기 전에 나머지 구역을 열 수 없는 이유 */
  locked?: string
  /** 옵션을 고르거나 바꿀 수 없는 이유 */
  limits?: string[]
  /** 플토가 등록하는 중 */
  busy?: boolean
}

export type ProductFormSource = {
  sections: readonly Section[]
  /** 구역을 플토 탭 단위로 나눠 보이는 양식의 단계. 탭을 옮길 때 플토가 다음 단계를 준비한다. */
  steps?: readonly { tab: number; label: string }[]
  /** 옆에 두고 보는 참고 상품 */
  reference?: ReferenceSource
  /** 마스터상품과 다르게 연결된 SKU상품. 마스터상품과 새로 등록하는 양식에는 없다. */
  skus?: SkuSource
  /** 메모와 로그가 없는 양식(새로 등록) */
  plain?: boolean
  subscribe(listener: () => void): () => void
  view(): ProductView
  /** 플토 탭을 바꾼다. 양식은 한 화면이므로 1~5는 모두 양식이다. */
  show(tab: number): void
  /** 플토가 고칠 곳이 있는 탭으로 보낼 때 불린다. 0이면 어느 탭인지 모른다. */
  onJump(listener: (tab: number) => void): () => void
}

export const str = (value: unknown) => value === null || value === undefined ? "" : String(value).trim()

export function isProductForm(scope: Any) {
  return !!scope && !scope.isOptionOnly && !!scope.data?.pa_shop_cd && !!scope.prodOpt &&
    ["changeTab", "validTab", "submitListner", "$watch"].every((name) => typeof scope[name] === "function")
}

/** 플토 화면이 갱신될 때마다 다시 읽고, 달라졌을 때만 알린다. */
export function watchView(scope: Any, read: () => ProductView) {
  const listeners = new Set<() => void>()
  let view = read()
  let key = JSON.stringify(view)
  scope.$watch(() => JSON.stringify(read()), (next: string) => {
    if (next === key) return
    key = next
    view = read()
    listeners.forEach((l) => l())
  })
  return {
    view: () => view,
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } },
  }
}

export function productFormSource(scope: Any): ProductFormSource {
  const jumps = new Set<(tab: number) => void>()
  const read = (): ProductView => ({
    kind: scope.data.shop_cd === "Z000" ? "마스터상품" : "쇼핑몰 상품",
    name: str(scope.data.shop_sale_name) || str(scope.modal_title_sub),
    // 모델을 검색해 고르면 플토가 직접 입력한 값과 다른 자리에 둔다.
    brand: str((scope.data.search_model?.flag ? scope.data.search_model : scope.data.typing_model)?.brand),
    shop: scope.data.shop_cd === "Z000" ? "" : str(scope.modal_title),
    code: str(scope.data.c_sale_cd),
    shopNo: str(scope.data.shop_sale_no),
    status: str(scope.data.sale_status),
    tone: saleStatus(str(scope.data.sale_status))?.tone,
    invalid: [1, 2, 3, 4, 5].filter((tab) => scope.validTab(tab)),
    tab: scope.tabActive,
    limits: optionLimits(scope),
  })
  const { view, subscribe } = watchView(scope, read)
  const original = scope.changeTab
  scope.changeTab = (tab: number) => {
    original(tab)
    if (tab < 6) jumps.forEach((l) => l(tab))
  }
  return {
    sections: SECTIONS,
    subscribe,
    view,
    show(tab) {
      if ((scope.tabActive < 6 ? 2 : scope.tabActive) !== (tab < 6 ? 2 : tab)) scope.$apply(() => original(tab))
    },
    onJump: (l) => { jumps.add(l); return () => { jumps.delete(l) } },
  }
}

const installed = new WeakSet<object>()
const sources = new WeakMap<Element, ProductFormSource>()
const templates = new WeakMap<Element, TemplateSource>()
/** 새 양식으로 연 창이면 그 창의 상태. */
export const productForm = (modal: Element) => sources.get(modal)
export const setProductForm = (root: Element, source: ProductFormSource) => { sources.set(root, source) }
/** 새 양식으로 연 창이면 그 상품의 상세설명 머리말/꼬리말 템플릿 */
export const productTemplate = (modal: Element) => templates.get(modal)

export function installProductForm(services: Any, enabled: () => boolean, failed: (error: unknown) => void = () => {}) {
  const stack = services?.get("$uibModalStack")
  if (typeof stack?.open !== "function" || installed.has(stack)) return
  installed.add(stack)
  const original = stack.open
  stack.open = function (this: unknown, instance: unknown, options: Any) {
    let content: Node[] | null = null
    if (enabled() && typeof options?.content === "string" && options.content.includes("prodform_edit") && isProductForm(options.scope)) {
      try { content = rebuildProductForm(options.content) } catch (e) { failed(e) }
    }
    if (!content) return original.call(this, instance, options)
    const result = original.call(this, instance, { ...options, content })
    const modal: HTMLElement | undefined = stack.getTop()?.value.modalDomEl?.[0]
    if (modal) {
      sources.set(modal, { ...productFormSource(options.scope), skus: skuSource(options.scope, services) })
      keepSku(options.scope)
      rememberSkuRow(options.scope)
      try { templates.set(modal, templateSource(options.scope, services)) } catch (e) { failed(e) }
    }
    return result
  }
}
