/*
 * 상품을 새로 등록하는 플토 양식과 SKU상품 상세를 상품 수정 창(bridge/product-form.ts)과 같은 구역으로 묶는다.
 *
 * - 쇼핑몰 상품 등록(OnlineProductAddCtrl): 업무 탭. 카테고리를 정해야 나머지가 열리고, 탭을 옮길 때 플토가 상품명 제한과 추천 옵션을
 *   준비한다. 그래서 한 화면으로 잇지 않고 플토 탭을 그대로 옮기며, 탭 안의 항목만 구역으로 나눈다.
 * - SKU상품 등록·상세(ProdProductDetailCtrl): 업무 탭과 창. 탭은 보이기만 바꾸므로 한 화면에 이어 놓는다.
 * - 쇼핑몰 상품(일반·단일) 추가(GeneralProductAddCtrl, addSingleProdCtrl): 창. 단계마다 구역 제목을 달고 유의사항을 접는다.
 *
 * 업무 탭과 창이 같은 양식 파일을 쓰므로 파일을 받은 직후($http)에 바꾼다. 줄은 통째로 옮기기만 해 값, 검사, 저장은 플토가 한다.
 * 양식이 예상과 다르면 받은 그대로 돌려준다.
 */
import {
  foldNotice, parseForm, placeRow, placeRows, section, str, table, text, trimDetail, watchView, wrapSection,
  type Cell, type ProductFormSource, type ProductView, type Section, type Span,
} from "./product-form"
import { referenceSource } from "./product-reference"
import type { ReferenceSource } from "@/lib/product-reference"
import { STOCK_STATUS } from "./service-status"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

export const REGISTER_SECTIONS: readonly Section[] = [
  { id: "category", title: "카테고리", tab: 1 },
  { id: "info", title: "기본 정보", tab: 2 },
  { id: "price", title: "가격·수량", tab: 2 },
  { id: "option", title: "옵션·SKU", tab: 2 },
  { id: "ship", title: "배송·원산지", tab: 2 },
  { id: "notice", title: "고시·인증", tab: 2 },
  { id: "model", title: "모델·식별 정보", tab: 2 },
  { id: "image", title: "이미지", tab: 3 },
  { id: "detail", title: "상세설명", tab: 4 },
  { id: "shop", title: "쇼핑몰 설정", tab: 5 },
]

/** 플토 탭 순서와 같은 등록 단계 */
const REGISTER_STEPS = ["카테고리", "기본 정보", "이미지", "상세설명", "쇼핑몰"].map((label, i) => ({ tab: i + 1, label }))

/** 한 화면이므로 탭 번호는 모두 양식을 뜻하는 2다. */
export const SKU_SECTIONS = [
  { id: "info", title: "기본 정보", tab: 2 },
  { id: "option", title: "속성·배송처", tab: 2 },
  { id: "stock", title: "재고", tab: 2 },
  { id: "price", title: "규격·가격", tab: 2 },
  { id: "image", title: "이미지", tab: 2 },
  { id: "detail", title: "상세설명", tab: 2 },
  { id: "ship", title: "취급·원산지", tab: 2 },
  { id: "model", title: "고시·식별 정보", tab: 2 },
  { id: "extra", title: "추가항목", tab: 2 },
] as const satisfies readonly Section[]
type SkuSection = (typeof SKU_SECTIONS)[number]["id"]

type Rule = [key: string, section: SkuSection, span?: Span, cell?: Cell]
// 앞에서부터 처음 맞는 규칙을 쓰고, 구역 안에서도 이 순서로 놓는다. half는 둘이 이어져야 한 줄을 채운다.
const SKU_ROWS: Rule[] = [
  ["SKU상품명", "info", "full", "name"], ["매입처", "info", "full", "fields"], ["브랜드/제조사", "info", "full", "fields"], ["영문제조사", "info"],
  ["모델명", "info"], ["모델번호", "info"], ["사용연령", "info", "full", "fields"],
  ["속성", "option", "wide"], ["배송처", "option", "wide"],
  ["실재고", "stock", "wide"], ["출고예정수량", "stock", "half"], ["미출고", "stock", "half"], ["누적", "stock", "half"],
  ["합포장여부", "price"], ["규격", "price", "full", "size"], ["포장형태", "price", "pair"], ["입고단위", "price", "full", "fields"], ["금액", "price", "wide"],
  ["대표이미지", "image"], ["상세설명", "detail", "wide"],
  ["원산지", "ship", "full", "fields"], ["취급주의", "ship", "half"], ["과세여부", "ship", "half"], ["HS코드", "ship", "full", "fields"],
  ["제조일자", "ship", "full", "fields"], ["유효일자", "ship", "full", "fields"],
  ["상품정보제공고시", "model"], ["표준상품코드", "model", "full", "fields"], ["ISBN", "model", "full", "fields"],
]

/** SKU상품 양식의 항목 이름으로 구역과 놓는 방법을 정한다. 새로 생긴 항목은 고시·식별 정보 끝에 둔다. */
export function placeSkuRow(label: string): { section: SkuSection; span: Span; order: number; cell?: Cell } {
  const name = label.replace(/\s+/g, "")
  const order = SKU_ROWS.findIndex(([key]) => name.includes(key))
  if (order < 0) return { section: "model", span: "full", order: SKU_ROWS.length, cell: "fields" }
  const [, id, span = "full", cell] = SKU_ROWS[order]
  return { section: id, span, order, cell }
}

/** 칸을 줄 묶음 없이 바로 둔 항목. 다른 항목처럼 묶어 같은 열에 놓는다. */
function wrapColumns(doc: Document, field: Element) {
  if (field.childElementCount < 2 || [...field.children].some((el) => !el.matches("[class*=col-]"))) return
  const row = doc.createElement("div")
  row.className = "row"
  row.append(...field.childNodes)
  field.append(row)
}

function frame(doc: Document, kind: "register" | "sku", nav: Element, content: Element) {
  const el = doc.createElement("div")
  el.className = "modal-content style_b"
  el.setAttribute("data-whui-product", kind)
  el.setAttribute("data-whui-form", "")
  // 배포한 플토에서는 요소로 scope를 찾을 수 없어(debugInfoEnabled) 양식이 스스로 알려 주게 한다.
  el.setAttribute("data-whui-source", "{{$root.whuiForm(this)}}")
  const body = doc.createElement("div")
  body.className = "modal-body"
  body.append(nav, content)
  el.append(body)
  return el
}

function header(doc: Document, title: string) {
  const el = doc.createElement("div")
  el.className = "modal-header"
  el.innerHTML = `<h5 class="modal-title">${title}</h5><button type="button" class="close" ng-click="cancel()">×</button>`
  return el
}

/** 쇼핑몰 상품 등록. 모르는 양식이면 null. */
export function rebuildRegister(content: string, doc = document.implementation.createHTMLDocument("")): string | null {
  const box = parseForm(content, doc)
  const form = box.querySelector("form#prodform_add")
  const nav = form?.querySelector(":scope > .box-tab > .nav-tabs-lg")
  const panel = form?.querySelector(":scope > .box-content-tabon")
  const pane = panel?.querySelector(".tab-content")
  const buttons = [...nav?.querySelectorAll(":scope > li.fl-r > button") ?? []].filter((el) => text(el))
  if (!form || !nav || !panel || !pane || !buttons.some((el) => el.matches(".btn-primary"))) return null
  const tabs = [1, 2, 3, 4, 5].map((n) => pane.querySelector(`:scope > .prodform_add[ng-show="tabActive==${n}"]`))
  if (tabs.some((el) => !el)) return null
  const [category, basic, image, detail, shop] = tabs as Element[]
  const source = basic.querySelector(":scope > table.table-p")
  const rows = [...source?.querySelectorAll(":scope > tbody > tr") ?? []]
  if (!source || basic.childElementCount !== 1 || rows.length < 10) return null

  for (const row of rows) for (const field of row.querySelectorAll(":scope > td")) wrapColumns(doc, field)
  const sections = new Map<string, Element>()
  for (const about of REGISTER_SECTIONS) {
    if (about.tab !== 2) continue
    const el = section(doc, about)
    el.append(table(doc))
    basic.append(el)
    sections.set(about.id, el.querySelector("tbody")!)
  }
  placeRows(doc, rows, placeRow as (label: string) => ReturnType<typeof placeRow> & { section: string }, sections)
  source.remove()
  // 「없음/있음」 줄은 수정 창과 같은 이름을 쓴다.
  for (const el of basic.querySelectorAll("[data-whui-span=wide] > td.text > .ml-10:has(> .radio-inline)")) el.classList.replace("ml-10", "radio-list")

  foldNotice(doc, category)
  // 구역 제목이 같은 말을 하므로 첫 줄은 뺀다.
  category.querySelector(":scope > h6")?.remove()
  category.querySelector(":scope > table.table-p")?.setAttribute("data-whui-rows", "")
  for (const field of category.querySelectorAll(":scope > table.table-p > tbody > tr > td")) wrapColumns(doc, field)
  category.querySelector("#infoSidebar")?.parentElement?.setAttribute("data-whui-shops", "")
  foldNotice(doc, image)
  foldNotice(doc, detail)
  foldNotice(doc, shop)
  trimDetail(detail)
  image.querySelector(":scope > table.table-p")?.setAttribute("data-whui-rows", "")
  for (const [el, id] of [[category, "category"], [image, "image"], [detail, "detail"], [shop, "shop"]] as const) {
    wrapSection(doc, el, REGISTER_SECTIONS.find((s) => s.id === id)!)
  }

  const box2 = nav.parentElement!
  const el = frame(doc, "register", nav, panel)
  panel.querySelector(":scope > .p-20")?.classList.add("detail-mode-edit")
  const footer = doc.createElement("div")
  footer.className = "modal-footer"
  for (const button of buttons) {
    button.classList.remove("btn-lg", "bg-grey-300")
    if (!button.matches(".btn-primary")) {
      button.classList.add("btn-default")
      button.setAttribute("data-whui-later", "")
    }
    footer.append(button)
  }
  nav.querySelector(":scope > li.fl-r")?.remove()
  el.prepend(header(doc, "쇼핑몰 상품 등록"))
  el.append(footer)
  box2.replaceWith(el)
  form.setAttribute("data-whui-rebuilt", "")
  return box.innerHTML
}

/** SKU상품 등록 화면과 등록·상세 창. 모르는 양식이면 null. */
export function rebuildSku(content: string, doc = document.implementation.createHTMLDocument("")): string | null {
  const box = parseForm(content, doc)
  const form = box.querySelector("form#prodform_detail")
  const outer = form?.querySelector(":scope > div")
  const nav = outer?.querySelector(".nav-tabs-lg")
  const panel = outer?.querySelector(".box-content-tabon")
  const footer = outer?.querySelector(":scope > .modal-footer")
  const headers = [...outer?.querySelectorAll(":scope > .modal-header") ?? []]
  const pane = (n: number) => panel?.querySelector(`#prodform_detail-tabs-${n}`)
  const [basic, size, stock, more, extra] = [0, 1, 2, 3, 6].map(pane)
  if (!form || !outer || !nav || !panel || !footer || headers.length !== 2 || !basic || !size || !stock || !more || !extra) return null
  const rowsOf = (el: Element) => [...el.querySelectorAll(":scope > table.table-p > tbody > tr")]
  const rows = [basic, size, more].flatMap(rowsOf)
  if (rowsOf(basic).length < 8 || rowsOf(size).length < 3 || rowsOf(more).length < 6 || !rowsOf(stock).length) return null

  const sections = new Map<SkuSection, Element>()
  const add = (to: Element, ...ids: SkuSection[]) => {
    for (const id of ids) {
      const el = section(doc, SKU_SECTIONS.find((s) => s.id === id)!)
      el.append(table(doc))
      to.append(el)
      sections.set(id, el.querySelector("tbody")!)
    }
  }
  const all = [...rows, ...rowsOf(stock), ...rowsOf(extra)]
  for (const row of all) for (const field of row.querySelectorAll(":scope > td")) wrapColumns(doc, field)
  const stockRows = rowsOf(stock)
  const extraRows = rowsOf(extra)
  add(basic, "info", "option")
  add(stock, "stock")
  add(size, "price", "image", "detail", "ship", "model")
  add(extra, "extra")
  placeRows(doc, [...rows, ...stockRows], placeSkuRow, sections)
  placeRows(doc, extraRows, () => ({ section: "extra" as const, span: "full", order: 0, cell: "fields" }), sections)
  // 무게까지 한 줄에 둔다.
  const [first, second] = size.querySelectorAll("[data-whui-cell=size] > .row")
  if (first && second) {
    first.lastElementChild?.before(...second.childNodes)
    second.remove()
  }
  // 구역 제목과 이름이 같은 항목은 이름을 되풀이하지 않는다.
  size.querySelector("[data-whui-section=detail] > table > tbody > tr")?.setAttribute("data-whui-bare", "")
  for (const el of [basic, size, stock, extra]) {
    el.querySelectorAll(":scope > table").forEach((old) => { if (!old.querySelector("tr")) old.remove() })
    el.classList.add("prodform_add")
    el.setAttribute("ng-class", "{active: tabActive != 4 && tabActive != 5}")
  }
  more.remove()
  stock.after(size)
  // 상품코드와 재고 상태는 머리말에 있다.
  panel.querySelector(".tab-content > .box-content-p:first-child")?.remove()
  // 저장할 수 없을 때 플토가 화면의 몇 번째 탭인지로 옮긴다. 순서가 달라져 메모가 열리므로 끊고, 고칠 곳은 새 화면이 찾는다.
  form.removeAttribute("valid-tab")

  nav.querySelector(":scope > li.fl-r")?.remove()
  const el = frame(doc, "sku", nav, panel)
  const inner = panel.querySelector(":scope > .p-20")
  inner?.removeAttribute("ng-class")
  inner?.classList.add("detail-mode-edit")
  const page = header(doc, "SKU상품 등록")
  page.setAttribute("ng-if", "!isModal && detailType === 'add'")
  footer.removeAttribute("ng-if")
  el.prepend(page, ...headers)
  el.append(footer)
  outer.replaceWith(el)
  form.setAttribute("data-whui-rebuilt", "")
  return box.innerHTML
}

const STEPS: [RegExp, string][] = [[/계정 및 카테고리/, "쇼핑몰 계정·카테고리"], [/계정/, "쇼핑몰 계정"], [/옵션/, "옵션 재설정"], [/템플릿/, "템플릿 (선택)"]]

/** 고른 마스터상품으로 쇼핑몰 상품(일반·단일)을 추가하는 창. 모르는 양식이면 null. */
export function rebuildAddSteps(content: string, doc = document.implementation.createHTMLDocument("")): string | null {
  const box = parseForm(content, doc)
  const frame = box.querySelector("form > .modal-content.modal-style")
  const body = frame?.querySelector(":scope > .modal-body")
  const footer = frame?.querySelector(":scope > .modal-footer")
  const primary = footer?.querySelector(":scope > .btn-primary")
  if (!frame || !body || !footer || !primary) return null

  const steps: Element[] = [...body.querySelectorAll(":scope > .general-prod-add-section")]
  if (!steps.length) {
    // 단일 상품 창은 단계를 묶지 않고 제목만 이어 놓았다.
    let step: Element | null = null
    for (const node of [...body.childNodes]) {
      if ((node as Element).tagName === "H5") {
        step = doc.createElement("div")
        node.before(step)
        steps.push(step)
      }
      step?.append(node)
    }
  }
  if (steps.length < 2) return null
  for (const step of steps) {
    step.removeAttribute("style")
    step.setAttribute("data-whui-step", "")
    for (const heading of step.querySelectorAll(":scope > h5, :scope > .row:first-child > h5")) {
      const title = STEPS.find(([match]) => match.test(text(heading)))?.[1]
      if (title) heading.textContent = title
    }
    for (const el of step.querySelectorAll("table.table-p")) {
      if (el.querySelector(":scope > tbody > tr > th + td") && !el.querySelector(":scope > tbody > tr:first-child > th + th")) el.setAttribute("data-whui-rows", "")
    }
  }
  // 두 단계가 한 제목을 나눠 갖지 않도록 짧은 제목으로 바꾼 뒤에 안내를 접는다.
  for (const list of body.querySelectorAll("ul.text-box:not([ng-if])")) {
    const cautions = [...list.children].filter((el) => el.matches("[style*=red]") || el.querySelector("[style*=red]"))
    for (const el of list.querySelectorAll("li")) {
      const first = el.firstChild
      if (first?.nodeType === 3) first.nodeValue = first.nodeValue!.replace(/^\s*-\s*/, "")
    }
    const details = doc.createElement("details")
    details.className = "whui-note"
    const summary = doc.createElement("summary")
    summary.textContent = "유의사항"
    list.replaceWith(details)
    // 상품 상태나 원산지가 달라지는 안내는 접지 않는다.
    if (cautions.length) {
      const shown = doc.createElement("div")
      shown.className = "whui-caution"
      for (const el of cautions) {
        const line = doc.createElement("p")
        line.append(...el.childNodes)
        el.remove()
        shown.append(line)
      }
      details.after(shown)
    }
    if (list.children.length) details.append(summary, list)
    else details.remove()
  }
  // 단계 번호를 뺐으므로 번호로 가리키는 안내도 고친다.
  for (const el of body.querySelectorAll("ul.text-box span")) if (text(el).startsWith("1번 항목에서")) el.textContent = text(el).replace("1번 항목에서", "위에서")
  footer.append(primary)
  frame.setAttribute("data-whui-steps", "")
  return box.innerHTML
}

/** 받은 양식 파일이 맡을 양식이면 바꾼 글자, 아니면 null. */
export function rebuildTemplate(content: string): string | null {
  if (content.includes('id="prodform_add"')) return rebuildRegister(content)
  if (content.includes('id="prodform_detail"')) return rebuildSku(content)
  if (content.includes("general-prod-add-section") || content.includes('id="add_shop"')) return rebuildAddSteps(content)
  return null
}

// ---- 창의 상태 -----------------------------------------------------------------

const LOCKED = "쇼핑몰과 카테고리를 정하면 다음 단계가 열립니다."
const none = { kind: "", brand: "", shop: "", code: "", shopNo: "", status: "" }

export function registerSource(scope: Any, reference?: ReferenceSource): ProductFormSource {
  const jumps = new Set<(tab: number) => void>()
  const original = scope.changeTab
  scope.changeTab = (tab: number) => {
    original(tab)
    jumps.forEach((l) => l(scope.tabActive))
  }
  const read = (): ProductView => {
    const shops = scope.data?.site_list?.length ?? 0
    return {
      ...none,
      title: "쇼핑몰 상품 등록",
      name: str(scope.data?.prodall?.name),
      brand: str(scope.data?.prodall?.market?.brand_name),
      shop: shops ? `쇼핑몰 ${shops}곳` : "",
      code: str(scope.data?.c_sale_cd),
      invalid: [1, 2, 3, 4, 5].filter((tab) => scope.validTab(tab)),
      tab: scope.tabActive || 1,
      locked: scope.tabDisabled ? str(scope.uid_tooptip_custom) || LOCKED : undefined,
      busy: !!scope.flag?.submit,
    }
  }
  return {
    sections: REGISTER_SECTIONS,
    steps: REGISTER_STEPS,
    reference,
    plain: true,
    ...watchView(scope, read),
    show(tab) { if (scope.tabActive !== tab) scope.$apply(() => original(tab)) },
    onJump: (l) => { jumps.add(l); return () => { jumps.delete(l) } },
  }
}

const MEMO = 4
const LOG = 5
export function skuSource(scope: Any, form: EventTarget): ProductFormSource {
  const adding = scope.detailType === "add"
  const read = (): ProductView => {
    const data = scope.prodData ?? {}
    const status = adding ? "" : str(data.stock_status)
    return {
      ...none,
      title: adding ? "SKU상품 등록" : undefined,
      kind: "SKU상품",
      name: str(data.prod_name), brand: str(data.brand), code: adding ? "" : str(data.sku_cd),
      status, tone: STOCK_STATUS[status]?.tone,
      // 배송처 같은 필수 항목은 처음부터 안내가 떠 있다. 저장을 누른 뒤에만 구역 목록에 표시한다.
      invalid: scope.clickSubmit ? [2] : [],
      tab: scope.tabActive === MEMO ? 6 : scope.tabActive === LOG ? 7 : 2,
    }
  }
  return {
    sections: SKU_SECTIONS,
    plain: adding,
    ...watchView(scope, read),
    show(tab) {
      const next = tab === 6 ? MEMO : tab === 7 ? LOG : 0
      if (scope.tabActive !== next) scope.$apply(() => { scope.tabActive = next })
    },
    onJump(l) {
      const run = () => l(0)
      form.addEventListener("submit", run)
      return () => form.removeEventListener("submit", run)
    },
  }
}

let connected: Any
const scopes = new Map<string, Any>()
const ids = new WeakMap<object, string>()
let seq = 0

/** 바꾼 양식의 상태. 플토가 양식을 다 그리기 전이면 undefined. */
export function rebuiltSource(form: Element): ProductFormSource | undefined {
  const frame = form.querySelector("[data-whui-source]")
  const scope = scopes.get(frame?.getAttribute("data-whui-source") ?? "")
  if (!scope) return
  return frame!.getAttribute("data-whui-product") === "sku" ? skuSource(scope, form) : registerSource(scope, connected && referenceSource(scope, connected, form))
}

const installed = new WeakSet<object>()
export function installProductAdd(services: Any, enabled: () => boolean, failed: (error: unknown) => void = () => {}) {
  const defaults = services?.get("$http")?.defaults
  const root = services?.get("$rootScope")
  if (!Array.isArray(defaults?.transformResponse) || !root || installed.has(defaults)) return
  installed.add(defaults)
  connected = services
  root.whuiForm = (scope: Any) => {
    let id = ids.get(scope)
    if (!id) {
      const key = id = String(++seq)
      ids.set(scope, key)
      scopes.set(key, scope)
      scope.$on("$destroy", () => scopes.delete(key))
    }
    return id
  }
  defaults.transformResponse.push((data: unknown) => {
    if (typeof data !== "string" || !enabled()) return data
    try {
      return rebuildTemplate(data) ?? data
    } catch (e) {
      failed(e)
      return data
    }
  })
}
