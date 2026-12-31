/*
 * ERP 공통 검색바(<left-content>) 어댑터.
 *
 * 거의 모든 목록 화면이 같은 검색바 부품을 쓴다. 새 머리말(검색 줄·날짜 줄)은 그 부품의 값(searchForm)에 직접 쓰고,
 * 그 부품의 함수(searchDo·resetDo·date_change)로 검색한다. 그래서 ERP 검색 규칙·저장된 검색 조건이 그대로 쓰인다.
 *
 * 위쪽 버튼(주문수집·직접입력·동기화), 상태 버튼(전체·신규주문…), 처리 버튼(출고지시…), 국내/해외 탭은
 * ERP가 권한·조건에 맞춰 이미 그려 둔 버튼을 읽어서 같은 모양으로 보이고, 누르면 그 원래 버튼을 누른다.
 *
 * ERP는 디버그 정보를 꺼 두어 요소에서 scope를 바로 얻을 수 없다. $rootScope부터 scope 트리를 돌아
 * el_id가 검색바 id와 같은 scope를 찾는다.
 */

import { parseNick } from "@/lib/corp"
import { categoryIds, categoryPath, mergeCategories, pickedCategory, readCategories, type ProductCategory } from "@/lib/product-category"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

export interface Option {
  label: string
  value: string
}

export interface MirrorButton {
  label: string
  disabled: boolean
  /** 드롭다운이면 하위 항목 */
  items?: MirrorButton[]
  /** 숫자 뱃지(중복의심 주문 수 등) */
  badge?: string | null
  el: HTMLElement
}

export const PRODUCT_STATES = new Set(["main.online_product_list", "main.prod_product_list"])

/** 표 카드 안 맨 윗줄에 유형 탭(라인 탭)이 있는 화면과 그 탭 이름. */
export const TYPE_TAB_STATES: Record<string, string> = {
  "main.online_product_list": "상품 유형",
  "main.work": "작업 유형",
  "main.order_customer_inquiry_list": "문의 유형",
}

export interface StateTab {
  label: string
  count: string
  active: boolean
  el: HTMLElement
}

export interface SearchSnapshot {
  title: string
  total: number | null
  form: {
    search_key: string
    search_type: string
    search_word: string
    date_type: string
    sdate: string
    edate: string
    selectDate: string
  }
  keyItems: Option[]
  dateTypes: Option[]
  hasWord: boolean
  hasDate: boolean
  /** 오른쪽 위 버튼 */
  actions: MirrorButton[]
  /** 상태 탭(전체·신규주문…) */
  states: StateTab[]
  /** 주문 국내/해외 또는 상품·작업·문의 유형 탭. 상태와 별개로 선택한다. */
  tabs: StateTab[]
}

/** 열 머리 필터의 고를 값 하나 */
export interface FilterOption {
  value: string
  /** 직접입력 등에서 표의 계정 값과 다른 ERP 상세검색용 ID */
  searchId?: string
  label: string
  /** 사용자가 붙인 이름(쇼핑몰 계정 별칭에서 #법인을 뺀 것). label과 sub 사이에 보인다. */
  alias?: string
  /** 법인(쇼핑몰 계정 별칭 맨 앞 #법인명). 있으면 고르는 창에서 법인별로 묶는다. */
  corp?: string
  /** 보조 글자(쇼핑몰 계정 ID 등) */
  sub?: string
}

/**
 * 열 머리 필터 하나. 값은 ERP 검색바(searchForm)에 쓰고 ERP 검색으로 다시 불러온다.
 * multi: 여러 개 고르기(체크박스·이것만·적용), 아니면 하나 고르기(누르면 바로 검색).
 */
export interface HeaderFilter {
  id: string
  /** 이 필터를 다는 표 열(ERP 열 key) */
  column: string
  label: string
  multi: boolean
  options: FilterOption[]
  selected: string[]
  /** 고르는 창 아래에 붙이는 안내(예: 쇼핑몰을 하나만 고를 수 있는 까닭) */
  note?: string
}

/*
 * 열 머리 필터로 옮기는 ERP 상세검색 항목. 모두 ERP 상세검색의 하나 고르기 칸(searchDetail)에 값을 넣는다.
 * - 쇼핑몰(계정)은 상세검색의 「쇼핑몰 선택」(shop_cd)과 「쇼핑몰(ID)」(shop_id) 칸에 넣는다.
 *   이 칸은 하나만 고를 수 있어서, 둘 이상 고를 때만 ERP 「멀티검색」 칸(multi_type: shop)을 빌린다.
 *   멀티검색 칸은 코드·주문번호 여러 개 찾기와 한 벌뿐이라, 사용자가 그 칸을 쓰고 있으면 쇼핑몰은 하나만 고른다.
 * - 열이 없는 항목(메모)은 도구 줄의 「+ 필터」에서 건다. 숨긴 열의 필터도 같다.
 * - 고를 값 목록·이름은 실행할 때 ERP 화면의 항목에서 읽는다. ERP가 항목을 빼거나 값이 없으면 그 필터만 사라진다.
 */
type FilterDef = { id: string; column: string; label: string } & ({ kind: "shop" } | { kind: "detail"; field: string })
const FILTER_DEFS: FilterDef[] = [
  { id: "shop", column: "shop_name", label: "쇼핑몰(계정)", kind: "shop" },
  { id: "depot", column: "depot_name", label: "배송처", kind: "detail", field: "delivery_vendor" },
  { id: "supp", column: "supp_name", label: "매입처", kind: "detail", field: "supp_vendor" },
  { id: "map", column: "map_yn", label: "매칭", kind: "detail", field: "map_yn" },
  { id: "unstore", column: "ship_unable_reason", label: "출고가능", kind: "detail", field: "unstore_status" },
  { id: "delay", column: "ship_delay_yn", label: "배송지연", kind: "detail", field: "delay_status" },
  { id: "bundle", column: "multi_bundle_yn", label: "묶음주문", kind: "detail", field: "multi_bundle_yn" },
  { id: "tag", column: "tag_pack", label: "사용자태그", kind: "detail", field: "tag_yn" },
  { id: "gift", column: "ord_bundle_gift_terms_prod", label: "규칙사은품", kind: "detail", field: "gift_prod_use_yn" },
  { id: "shipser", column: "ship_ser_name", label: "배송속성", kind: "detail", field: "ship_ser_yn" },
  { id: "memo", column: "memo_yn", label: "메모", kind: "detail", field: "memo_yn" },
]
const SHOP_MULTI = "multi_shop_id"
/** 상세검색의 쇼핑몰 칸(코드)과 쇼핑몰(ID) 칸(값은 「코드|ID」) */
const SHOP_CD = "shop_cd"
const SHOP_ID = "shop_id"
/** 쇼핑몰 필터 값: 표 행의 shop_cd·shop_id로 만든 「코드|ID」(건수 세기와 같은 열쇠) */
const shopValue = (o: Any) => `${o.shop_cd}|${o.shop_id ?? ""}`
const hasWords = (v: unknown) => (Array.isArray(v) ? v.length > 0 : String(v ?? "").trim() !== "")

export interface CategorySnapshot {
  /** 집계가 아직 오지 않았으면 false */
  ready: boolean
  categories: ProductCategory[]
  /** 분류를 걸지 않았을 때의 마스터상품 수. 모르면 없다. */
  total?: number
  picked: number | null
}

/**
 * 분류를 걸지 않고 조회했을 때의 분류별 건수. ERP는 분류를 걸면 다른 분류의 건수를 0으로 주므로 따로 남긴다.
 * 표와 머리말이 검색바를 각각 붙이고 화면을 오가도 이어지도록 검색바별로 둔다.
 */
const fullCategories = new WeakMap<object, { list: unknown; key: string; categories: ProductCategory[]; total: number }>()
/** 분류를 건 동안 온 집계. 분류를 푼 뒤 새 결과가 오기 전에 전체 건수로 잘못 남기지 않는다. */
const narrowedLists = new WeakSet<object>()
/** 분류를 고친 뒤의 목록. 플토의 집계(list)는 다음 조회 전까지 고치기 전 그대로라 새 집계가 올 때까지 대신 쓴다. */
const editedCategories = new WeakMap<object, { list: unknown; categories: ProductCategory[]; version: number }>()

// 머리말과 표가 같은 ERP 검색바에 각각 붙으므로 검색바별로 한 번만 적용한다.
const initializedPeriods = new WeakSet<object>()

/** 원장(상품·재고·템플릿) 목록은 언제 등록했든 다 보여야 하므로 전체 기간으로 연다. 내역 목록은 1주. */
/** 상태 버튼에 「전체」가 없는 화면. 값은 플토의 countSearch에 주면 조건이 풀리는 이름. */
const RESET_STATE: Record<string, string> = { "main.stock_inventory_list": "all", "main.prod_set_list": "total" }

const ALL_PERIOD_STATES = new Set([
  "main.online_product_list",
  "main.prod_product_list",
  "main.prod_set_list",
  "main.stock_inventory_list",
  "main.setForm_template_list",
])

export const DATE_PRESETS: { key: string; label: string }[] = [
  { key: "TODAY", label: "오늘" },
  { key: "PREDAY", label: "어제" },
  { key: "WEEK", label: "1주" },
  { key: "1MONTH", label: "1개월" },
  { key: "3MONTH", label: "3개월" },
  { key: "1YEARS", label: "1년" },
  { key: "ALL", label: "전체" },
]

/*
 * 머리말이 대신 그리는 ERP 컨트롤. 화면마다 상자 모양·자리가 다르다.
 * - 국내/해외 탭: ul.a-content-nav-tabs
 * - 상태 버튼: .pui-order-desc(신규주문·배송관리·물류배송), button.pui-order-detail-btn(전체 주문 조회),
 *   button.pui-order-detail-label(클레임 주문 관리)
 * - 처리 버튼: button.pui-order-btn(+ 숫자 .badge)
 */
const STATE_SEL = ".pui-order-desc, button.pui-order-detail-btn, button.pui-order-detail-label"
const MIRROR_ROOTS = `ul.a-content-nav-tabs, button.pui-order-btn, ${STATE_SEL}`
const MIRRORED = `.a-content-nav-tabs, .pui-order-btn, ${STATE_SEL}, .badge`

/**
 * 숨겨도 되는 ERP 상단 상자: 위 컨트롤마다 표(.ui-grid)·검색바를 품지 않는 가장 바깥 조상까지 올라간 상자.
 * 그 안의 누를 것이 모두 머리말이 대신 그리는 것일 때만 숨긴다(모르는 컨트롤이 있으면 그대로 둔다).
 */
function findMirroredBoxes(view: HTMLElement): HTMLElement[] {
  const top = view.querySelector<HTMLElement>(".page-content") ?? view
  const boxes = new Set<HTMLElement>()
  for (const el of view.querySelectorAll<HTMLElement>(MIRROR_ROOTS)) {
    if (el.closest("left-content, .ui-grid, .modal")) continue
    let box = el
    for (let p = box.parentElement; p && p !== top && p !== view && !p.querySelector(".ui-grid, left-content"); p = p.parentElement) box = p
    boxes.add(box)
  }
  return [...boxes].filter((box) => Array.from(box.querySelectorAll("button, a, select, input, [ng-click]")).every((c) => c.closest(MIRRORED)))
}

const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim()
const shown = (el: Element) => !el.closest(".ng-hide") && getComputedStyle(el).display !== "none"
const isDisabled = (el: Element) =>
  (el as HTMLButtonElement).disabled || !!el.closest(".disabled, [disabled]") || el.getAttribute("aria-disabled") === "true"

function walk(scope: Any, f: (s: Any) => Any): Any {
  for (let c = scope.$$childHead; c; c = c.$$nextSibling) {
    const r = f(c) || walk(c, f)
    if (r) return r
  }
  return null
}

/** 검색바의 scope. 검색바가 없거나 모양이 다르면 null. */
function searchBarScope(view: Element, $root: Any): Any {
  const lc = view.querySelector<HTMLElement>("left-content[id]")
  return lc && $root ? walk($root, (s) => (s.el_id === lc.id && s.searchForm && s.searchData ? s : null)) : null
}

/** 주문 표의 첫 조회를 기다리거나(waiting) 이미 기본 기간을 넣어 보낸(sent) 검색바 */
const firstQuery = new WeakMap<object, "waiting" | "sent">()

/** 1주. ERP의 date_change("WEEK")는 $timeout 뒤에 날짜를 바꿔 첫 조회에 늦으므로 같은 값을 바로 쓴다. */
function fillWeek(form: Any) {
  if (form.selectDate === "WEEK") return
  const day = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-")
  const now = new Date()
  Object.assign(form, {
    selectDate: "WEEK", change_sdate: false, change_edate: false,
    sdate: day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7)), edate: day(now),
  })
}

/**
 * 주문 표가 ERP의 첫 조회를 기다린다고 알린다. 그동안 머리말은 기본 기간을 양식에만 쓰고 따로 검색하지 않는다.
 * sending()은 첫 조회 직전에 불러 기본 기간을 넣는다. 이미 기간을 정한 화면(메모에서 이동, 사용자가 고른 기간)은 건드리지 않는다.
 * cancel()은 첫 조회 전에 표를 놓을 때 부른다.
 */
export function awaitOrderQuery(view: Element | null, $root: Any) {
  const find = () => (view ? searchBarScope(view, $root) : null)
  const iso = find()
  if (iso) firstQuery.set(iso, "waiting")
  return {
    sending() {
      const bar = iso ?? find()
      if (!bar) return
      firstQuery.set(bar, "sent")
      if (initializedPeriods.has(bar)) return
      initializedPeriods.add(bar)
      fillWeek(bar.searchForm)
    },
    cancel() {
      if (iso && firstQuery.get(iso) === "waiting") firstQuery.delete(iso)
    },
  }
}

export class ErpSearch {
  get isOnlineProductList() {
    return this.view.getAttribute("ui-view") === "main.online_product_list"
  }

  get typeTabLabel() {
    return TYPE_TAB_STATES[this.view.getAttribute("ui-view") ?? ""] ?? null
  }

  get inquiryStatus() {
    if (this.view.getAttribute("ui-view") !== "main.order_customer_inquiry_list") return null
    return this.view.querySelector<HTMLSelectElement>("#search-detail-inq_status")
  }

  setInquiryStatus(value: string) {
    const status = this.inquiryStatus
    if (!status || status.disabled || status.value === value) return
    status.value = value
    status.dispatchEvent(new Event("change", { bubbles: true }))
    this.search()
  }

  private listeners = new Set<() => void>()
  private version = 0
  private offWatch: (() => void) | null = null
  /** 숨겨 둔(새 머리말이 대신 보이는) ERP 상단 상자. data-whui-mirrored를 단다. */
  private mirroredBoxes: HTMLElement[] = []

  private constructor(
    readonly view: HTMLElement,
    readonly lc: HTMLElement,
    private readonly iso: Any,
    private readonly $root: Any,
  ) {
    this.markMirrored()
    // 한 번의 Angular 갱신 안에서도 watch가 여러 번 돈다. DOM과 검색 조건은 갱신이 끝난 뒤 한 번만 읽는다.
    let queued = false
    let previous: string | undefined
    this.offWatch = iso.$watch(() => {
      if (queued) return
      queued = true
      queueMicrotask(() => {
        queued = false
        if (!this.offWatch || iso.$$destroyed) return
        const next = this.key()
        if (next === previous) return
        previous = next
        // ERP가 상태 상자를 늦게 그리거나 다시 그릴 수 있어 바뀔 때마다 다시 찾는다.
        this.markMirrored()
        this.emit()
      })
    })
  }

  private markMirrored() {
    const next = findMirroredBoxes(this.view)
    for (const b of this.mirroredBoxes) if (!next.includes(b)) b.removeAttribute("data-whui-mirrored")
    for (const b of next) b.setAttribute("data-whui-mirrored", "")
    this.mirroredBoxes = next
  }

  private unmarkMirrored() {
    for (const b of this.mirroredBoxes) b.removeAttribute("data-whui-mirrored")
    this.mirroredBoxes = []
  }

  /** 보이는 탭 화면(view)의 검색바를 찾는다. 없거나 모양이 다르면 null. */
  static attach(view: HTMLElement): ErpSearch | null {
    const lc = view.querySelector<HTMLElement>("left-content[id]")
    const ng = (window as Any).angular
    if (!lc || !ng) return null
    const $root = ng.element(document.body).injector?.()?.get("$rootScope")
    if (!$root) return null
    const iso = searchBarScope(view, $root)
    if (!iso || typeof iso.searchDo !== "function") return null
    return new ErpSearch(view, lc, iso, $root)
  }

  detach() {
    this.offWatch?.()
    this.offWatch = null
    this.listeners.clear()
    this.unmarkMirrored()
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
  getVersion = () => this.version

  private emit() {
    this.lastSnapshot = undefined
    this.version++
    this.listeners.forEach((l) => l())
  }

  /** ERP 조회 건수. 사용자 관리처럼 표에는 줄이 있는데 0을 주는 화면은 표의 건수를 쓴다. */
  private totalCount(): unknown {
    const total = this.iso.searchData?.totalCount
    if (total == null || Number(total) !== 0) return total
    const el = this.view.querySelector("pa-ui-grid > .ui-grid")
    const options = el && (window as Any).angular?.element(el).controller("uiGrid")?.grid?.options
    return options?.data?.length ? Math.max(Number(options.totalItems) || 0, options.data.length) : total
  }

  /** 보이는 값이 바뀌었는지만 본다. */
  private key(): string {
    const f = this.iso.searchForm ?? {}
    const k = [
      f.search_key,
      f.search_type,
      f.search_word,
      f.date_type,
      f.sdate,
      f.edate,
      f.selectDate,
      this.iso.searchData?.search_date_type?.length,
      this.iso.searchData?.search_key_items?.length,
      this.totalCount(),
      ...Array.from(this.view.querySelectorAll(`${MIRROR_ROOTS}, .a-content-nav-tabs > li`)).map(
        (b) => text(b) + (b.matches(".active, .disabled, [disabled]") ? "*" : "") + b.querySelectorAll(".active, .disabled, [disabled]").length,
      ),
      ...Array.from(this.lc.querySelectorAll('[ng-repeat="row in searchBtn.actions_right"]')).map((b) => text(b)),
      f.multi_type,
      JSON.stringify(f.multi_search_word ?? ""),
      this.iso.selectedShopType,
      f.shop_cd,
      f.shop_id,
      f.inq_status,
      ...FILTER_DEFS.map((d) => (d.kind === "detail" ? f[d.field] : "")),
      this.isOnlineProductList ? this.categoryKey() : "",
    ].join("|")
    return k
  }

  /** 검색바 안쪽 검색 부품(left-content-search)의 scope: date_change·resetDo·calendarChange */
  private searchScope(): Any {
    return walk(this.iso, (s) => (typeof s.date_change === "function" ? s : null))
  }

  private apply(fn: () => void) {
    if (this.$root.$$phase) this.iso.$evalAsync(fn)
    else this.iso.$apply(fn)
  }

  private lastSnapshot?: SearchSnapshot
  snapshot(): SearchSnapshot {
    // 머리말·유형 탭·빈 목록이 같은 렌더에서 읽는 버튼과 상태를 공유한다.
    if (this.lastSnapshot) return this.lastSnapshot
    const f = this.iso.searchForm ?? {}
    const d = this.iso.searchData ?? {}
    const str = (v: unknown) => (v == null ? "" : String(v))
    const opts = (list: Any): Option[] =>
      Array.isArray(list) ? list.map((o: Any) => ({ label: str(o.label), value: str(o.value) })) : []
    const total = Number(this.totalCount())
    const states = this.readStates()
    const tabs = this.readTabs()
    // SKU상품 관리에서만 분류와 상태는 같은 countSearch를 사용하며 '전체'가 양쪽에 있다.
    const sku = this.view.getAttribute("ui-view") === "main.prod_product_list"
    if (sku) {
      for (const tab of tabs) {
        if (!states.some(state => state.label === tab.label)) states.push(tab)
      }
    }
    queueMicrotask(() => { this.lastSnapshot = undefined })
    return this.lastSnapshot = {
      title: "",
      total: Number.isFinite(total) ? total : null,
      form: {
        search_key: str(f.search_key),
        search_type: str(f.search_type || "partial"),
        search_word: str(f.search_word),
        date_type: str(f.date_type),
        sdate: str(f.sdate),
        edate: str(f.edate),
        selectDate: str(f.selectDate),
      },
      keyItems: opts(d.search_key_items),
      dateTypes: opts(d.search_date_type),
      hasWord: !d.search_hide && !!this.lc.querySelector('[ng-model="searchForm.search_word"]'),
      hasDate: Array.isArray(d.search_date_type) && d.search_date_type.length > 0 && !!this.lc.querySelector('[ng-model="searchForm.sdate"]'),
      actions: this.readActions(),
      states,
      tabs: sku ? [] : tabs,
    }
  }

  // ---- 검색 조건 ------------------------------------------------------------

  set(patch: Partial<SearchSnapshot["form"]>) {
    this.apply(() => Object.assign(this.iso.searchForm, patch))
  }

  /** 지금 조건으로 1페이지부터 조회한다. */
  search() {
    this.query(true)
  }

  /** 보던 페이지를 그대로 두고 다시 조회한다. afterSave: 방금 저장한 값이 조회에 반영되도록 ERP의 대기를 남긴다. */
  reload(afterSave = false) {
    this.query(false, !afterSave)
  }

  private query(firstPage: boolean, noDelay = true) {
    this.apply(() => {
      // ERP는 요청 전에 0.8초를 기다리고 보던 페이지도 유지한다. 상품 화면에서는 ERP의 초기화처럼 두 인자(1페이지로, 대기 없이)를 넘긴다.
      // 다른 화면의 searchDo는 인자의 뜻이 다를 수 있어 그대로 부른다.
      if (this.isOnlineProductList) this.iso.searchDo(firstPage, noDelay)
      else this.iso.searchDo()
    })
  }

  /** 메모 등에서 지정한 검색 항목과 기간을 보존한다. */
  keepPeriod() {
    initializedPeriods.add(this.iso)
  }

  initializePeriod() {
    if (initializedPeriods.has(this.iso) || !this.searchScope()) return
    if (this.isOnlineProductList && !this.iso.searchData?.search_key_items?.length) return
    initializedPeriods.add(this.iso)
    if (this.view.getAttribute("ui-view")?.startsWith("main.order_shipment_")) {
      if (this.iso.searchForm.selectDate === "WEEK") return
      this.apply(() => fillWeek(this.iso.searchForm))
      // 표가 첫 조회를 기다리고 있거나 그사이 보냈으면 그 조회에 이 기간이 들어간다.
      window.setTimeout(() => { if (!firstQuery.has(this.iso)) this.search() }, 30)
      return
    }
    this.applySearchDefaults()
  }

  private applySearchDefaults() {
    const form = this.iso.searchForm
    const period = ALL_PERIOD_STATES.has(this.view.getAttribute("ui-view") ?? "") ? "ALL" : "WEEK"
    const items = this.iso.searchData?.search_key_items
    const all = this.isOnlineProductList && Array.isArray(items)
      ? items.find(item => String(item.label).trim() === "전체")
      : undefined
    const changeKey = all && form.search_key !== all.value
    if (changeKey) this.set({ search_key: all.value })
    if (form.selectDate !== period) this.preset(period)
    else if (changeKey) this.search()
  }

  reset() {
    const s = this.searchScope()
    if (!s?.resetDo) return
    this.apply(() => s.resetDo())
    if (initializedPeriods.has(this.iso)) {
      // ERP가 검색 양식을 초기화한 뒤 화면별 기본값으로 조회한다.
      window.setTimeout(() => {
        if (this.lc.isConnected) this.applySearchDefaults()
      }, 0)
    }
  }

  /** 빠른 기간(오늘·1주…)을 고르고 바로 검색한다. */
  preset(key: string) {
    const s = this.searchScope()
    if (!s) return
    this.apply(() => s.date_change(key))
    // date_change는 $timeout 안에서 날짜를 바꾼다. 바뀐 뒤 검색한다.
    window.setTimeout(() => this.search(), 30)
  }

  /** 기간(시작·끝)을 한 번에 고르고 바로 검색한다. 값은 yyyy-mm-dd. */
  setRange(sdate: string, edate: string) {
    const s = this.searchScope()
    this.apply(() => {
      this.iso.searchForm.sdate = sdate
      s?.calendarChange?.("sdate")
      this.iso.searchForm.edate = edate
      s?.calendarChange?.("edate")
    })
    this.search()
  }

  // ---- 상품 분류(마스터상품 사용자 임의 분류) ------------------------------------

  private get categoryResult(): Any {
    return this.iso.$parent?.onlineCateResults
  }

  private categoryIds(): number[] {
    const ids = this.iso.searchForm?.ol_cate_no
    return (Array.isArray(ids) ? ids : ids == null || ids === "" ? [] : [ids]).map(Number)
  }

  /** 분류별 건수를 바꾸는 다른 조건. 유형 탭은 건수에 영향을 주지 않는다. */
  private categoryScope(): string {
    const { ol_cate_no: _cate, prod_type: _type, std_ol_type: _kind, ...rest } = this.iso.searchForm ?? {}
    return JSON.stringify(rest)
  }

  private categoryKey(): string {
    const r = this.categoryResult
    const list = Array.isArray(r?.list) ? r.list : null
    const ids = this.categoryIds()
    if (list && ids.length) narrowedLists.add(list)
    else if (list && !narrowedLists.has(list) && fullCategories.get(this.iso)?.list !== list)
      fullCategories.set(this.iso, { list, key: this.categoryScope(), categories: readCategories(list), total: Number(r.count) || 0 })
    return [ids.join(","), r?.count, list?.map((c: Any) => `${c.ol_cate_no}:${c.pa_ol_cate_no}:${c.ol_cate_name}:${c.accum_cnt}`).join(","),
      ids.length ? this.categoryScope() : "", editedCategories.get(this.iso)?.version].join("/")
  }

  /** 분류 폴더와 건수. 쇼핑몰 상품 관리가 아니면 null. */
  categories(): CategorySnapshot | null {
    if (!this.isOnlineProductList) return null
    this.categoryKey()
    const list = this.categoryResult?.list
    if (!Array.isArray(list)) return { ready: false, categories: [], picked: null }
    const edited = editedCategories.get(this.iso)
    const now = edited?.list === list ? mergeCategories(readCategories(list), edited.categories) : readCategories(list)
    const ids = this.categoryIds()
    const picked = pickedCategory(now, ids)
    const full = fullCategories.get(this.iso)
    if (picked == null) return { ready: true, categories: full?.categories ?? now, total: full?.total, picked }
    if (full?.key === this.categoryScope()) return { ready: true, categories: full.categories, total: full.total, picked }
    // 분류를 건 채 다른 조건을 바꾸면 고른 분류 안의 건수만 안다.
    const known = new Set(ids)
    return { ready: true, categories: now.map((c) => known.has(c.id) ? c : { ...c, total: undefined }), picked }
  }

  /** 지금 걸린 분류의 이름(상위 포함) */
  get categoryName(): string {
    const s = this.categories()
    return s?.picked == null ? "" : categoryPath(s.categories, s.picked).map((c) => c.name).join(" > ")
  }

  /** 분류를 걸고(하위 포함) 다시 조회한다. null은 해제. */
  setCategory(id: number | null) {
    const s = this.categories()
    if (!s?.ready) return
    this.apply(() => {
      if (id == null) delete this.iso.searchForm.ol_cate_no
      else this.iso.searchForm.ol_cate_no = categoryIds(s.categories, id)
    })
    this.search()
  }

  /** 고친 분류를 조회 없이 보인다. 건수와 걸어 둔 분류는 이어 쓴다. */
  updateCategories(next: ProductCategory[]) {
    const list = this.categoryResult?.list
    const now = this.categories()
    if (!Array.isArray(list) || !now?.ready) return
    const full = fullCategories.get(this.iso)
    if (full) full.categories = mergeCategories(full.categories, next)
    editedCategories.set(this.iso, { list, categories: next, version: (editedCategories.get(this.iso)?.version ?? 0) + 1 })
    this.apply(() => {
      // 고른 분류에 하위를 더하거나 지웠으면 다음 조회부터 그 하위도 맞춘다.
      if (now.picked != null && next.some((c) => c.id === now.picked)) this.iso.searchForm.ol_cate_no = categoryIds(next, now.picked)
    })
    this.emit()
  }

  /** 분류를 고칠 수 있는지. 권한이 없으면 ERP가 분류 관리 버튼을 그리지 않는다. */
  get canEditCategories(): boolean {
    return !!this.lc.querySelector('[ng-click="setOnlineCategory()"]')
  }

  // ---- 열 머리 필터 ----------------------------------------------------------

  /** 이 화면에서 쓸 수 있는 열 머리 필터(ERP에 그 항목과 고를 값이 있을 때만). */
  filters(): HeaderFilter[] {
    const f = this.iso.searchForm ?? {}
    const out: HeaderFilter[] = []
    for (const d of FILTER_DEFS) {
      if (d.kind === "shop") {
        const accounts = this.shopAccounts()
        if (!accounts.length) continue
        const options = accounts.map((o: Any): FilterOption => {
          // ERP 「쇼핑몰(ID)」 칸도 별칭(seller_nick)을 ID 옆에 붙여 보인다. 맨 앞 #법인명은 법인으로 뗀다.
          const { corp, alias } = parseNick(o.seller_nick)
          return {
            value: shopValue(o),
            searchId: o.search_shop_id,
            label: String(o.shop_name ?? ""),
            alias: alias || undefined,
            corp: corp ?? undefined,
            sub: o.shop_id ? String(o.shop_id) : "직접입력",
          }
        })
        const busy = this.multiBusy()
        out.push({
          id: d.id,
          column: d.column,
          label: d.label,
          multi: !busy,
          options,
          selected: this.shopSelected(accounts),
          note: busy ? "상세검색의 여러 개 찾기를 쓰는 중이라 쇼핑몰은 하나만 고를 수 있습니다." : undefined,
        })
      } else {
        const row = this.detailRow(d.field)
        if (!row) continue
        // 「전체」(빈 값)는 고르는 창이 따로 그린다.
        const options = this.listOf(row)
          .map((o: Any) => ({ value: String(o[row.item_value] ?? ""), label: String(o[row.item_key] ?? "") }))
          .filter((o: FilterOption) => o.value !== "" && o.label !== "전체")
        const v = f[d.field]
        if (options.length) out.push({ id: d.id, column: d.column, label: d.label, multi: false, options, selected: v === "" || v == null ? [] : [String(v)] })
      }
    }
    return out
  }

  /** 필터 값을 바꾸고 ERP 검색으로 다시 불러온다. 빈 배열은 풀기. */
  setFilter(id: string, values: string[]) {
    this.apply(() => this.writeFilter(id, values))
    this.search()
  }

  /** 열 머리 필터를 모두 푼다(기간·검색어·상태 같은 다른 검색 조건은 그대로). */
  clearFilters() {
    this.apply(() => this.filters().forEach((x) => x.selected.length && this.writeFilter(x.id, [])))
    this.search()
  }

  private writeFilter(id: string, values: string[]) {
    const d = FILTER_DEFS.find((x) => x.id === id)
    const f = this.iso.searchForm
    if (!d || !f) return
    if (d.kind === "detail") {
      const v = values[0] ?? ""
      f[d.field] = v
      const row = this.detailRow(d.field)
      if (row) row.select_value = v
      return
    }
    // 하나면(또는 멀티검색 칸이 이미 다른 찾기에 쓰이면) 상세검색 쇼핑몰 칸, 둘 이상이면 멀티검색 칸.
    const many = values.length > 1 && !this.multiBusy()
    this.writeShopSelect(many ? null : (values[0] ?? null))
    if (many) this.writeShopMulti(values)
    else this.releaseShopMulti()
  }

  /** 상세검색의 쇼핑몰 칸과 쇼핑몰(ID) 칸에 계정 하나를 넣는다. null은 비우기. */
  private writeShopSelect(value: string | null) {
    const f = this.iso.searchForm
    const cdRow = this.detailRow(SHOP_CD)
    const idRow = this.detailRow(SHOP_ID)
    const acc = value ? this.shopAccounts().find((o: Any) => shopValue(o) === value) : null
    const cd = acc ? String(acc[cdRow?.item_value ?? "shop_cd"] ?? acc.shop_cd ?? "") : ""
    const id = acc ? String(acc[idRow?.item_value ?? "search_shop_id"] ?? value ?? "") : ""
    f[SHOP_CD] = cd
    f[SHOP_ID] = id
    if (cdRow) cdRow.select_value = cd
    if (idRow) idRow.select_value = id
  }

  /** 멀티검색 칸을 쇼핑몰 찾기로 쓰고 있었으면 원래 종류(코드 여러 개 찾기 등)로 돌린다. */
  private releaseShopMulti() {
    const f = this.iso.searchForm
    if (f.multi_type !== "shop") return
    const ss = this.searchScope()
    // ERP의 종류 바꾸기 함수가 값·선택을 비운다.
    const first = (this.iso.searchData?.search_multi_items ?? []).find((m: Any) => m.value !== "shop")
    f.multi_type = this.prevMultiType ?? first?.value ?? ""
    if (typeof ss?.changeMultiType === "function") ss.changeMultiType()
    else f.multi_search_word = ""
  }

  /** 멀티검색 칸에 쇼핑몰 여러 개를 넣는다. */
  private writeShopMulti(values: string[]) {
    const f = this.iso.searchForm
    const ss = this.searchScope()
    const row = this.multiRow(SHOP_MULTI)
    if (f.multi_type !== "shop") {
      this.prevMultiType = f.multi_type
      f.multi_type = "shop"
      if (typeof ss?.changeMultiType === "function") ss.changeMultiType()
    }
    if (row) row.select_value = values
    if (typeof ss?.selectSearchForm === "function" && row) {
      // ERP 멀티검색에서 쇼핑몰을 고를 때와 같은 함수(검색어 목록을 비우고 다시 채운다).
      ss.selectSearchForm(SHOP_MULTI, values, row.item_list)
    } else {
      const list = row?.item_list ?? []
      f.multi_search_word = values.map((v) => {
        const [code, sid] = v.split("|")
        return { code, id: sid, shop_name: list.find((o: Any) => o.shop_cd == code)?.shop_name ?? "" }
      })
    }
  }

  private prevMultiType: string | null = null

  /** 지금 화면(국내/해외 등)에서 고를 수 있는 쇼핑몰 계정. 상세검색 쇼핑몰(ID) 칸의 목록을 쇼핑몰 칸이 보이는 코드로 거른다. */
  private shopAccounts(): Any[] {
    const cdRow = this.detailRow(SHOP_CD)
    const idRow = this.detailRow(SHOP_ID)
    if (!cdRow || !idRow) return []
    const codes = new Set(this.listOf(cdRow).map((o: Any) => String(o[cdRow.item_value])))
    return (Array.isArray(idRow.item_list) ? idRow.item_list : []).filter((o: Any) => codes.has(String(o.shop_cd)))
  }

  /** 지금 걸린 쇼핑몰(멀티검색 칸 → 쇼핑몰(ID) 칸 → 쇼핑몰 칸만 고른 경우 그 쇼핑몰의 모든 계정 순). */
  private shopSelected(accounts: Any[]): string[] {
    const f = this.iso.searchForm ?? {}
    if (f.multi_type === "shop" && Array.isArray(f.multi_search_word) && f.multi_search_word.length)
      return f.multi_search_word.map((w: Any) => `${w.code}|${w.id}`)
    const idRow = this.detailRow(SHOP_ID)
    if (f[SHOP_ID]) {
      const acc = accounts.find((o: Any) => String(o[idRow?.item_value ?? "search_shop_id"]) === String(f[SHOP_ID]))
      return [acc ? shopValue(acc) : String(f[SHOP_ID])]
    }
    if (f[SHOP_CD]) return accounts.filter((o: Any) => String(o.shop_cd) === String(f[SHOP_CD])).map(shopValue)
    return []
  }

  /** 멀티검색 칸을 쇼핑몰이 아닌 다른 찾기(코드·주문번호 여러 개 등)가 쓰고 있는지 */
  private multiBusy(): boolean {
    const f = this.iso.searchForm ?? {}
    return f.multi_type !== "shop" && hasWords(f.multi_search_word)
  }

  private detailRow(field: string): Any {
    const row = (this.iso.searchDetail ?? []).find((r: Any) => r.search_name === field)
    if (!row || row.isMulti) return null
    if (typeof row.ngIfFunc === "function" && row.ngIfFunc() === "n") return null
    return row
  }

  private multiRow(name: string): Any {
    return (this.iso.searchDetailMulti ?? []).find((r: Any) => r.search_name === name) ?? null
  }

  /** ERP 화면과 같은 거르기(국내/해외 등)를 거친 고를 값 목록 */
  private listOf(row: Any): Any[] {
    const list = Array.isArray(row.item_list) ? row.item_list : []
    if (typeof row.filter !== "function") return list
    return list.filter((o: Any) => {
      try {
        return !!row.filter(o)
      } catch {
        return true
      }
    })
  }

  /** 상세검색을 펼칠 때 ERP 검색바를 「검색」 탭으로 돌려 둔다(메모·로그 탭이 열려 있었을 수 있다). */
  showSearchTab() {
    if (typeof this.iso.tabAction === "function") this.apply(() => this.iso.tabAction(0))
  }

  // ---- ERP 버튼 따라 그리기 ---------------------------------------------------

  private readActions(): MirrorButton[] {
    return Array.from(this.lc.querySelectorAll<HTMLElement>('[ng-repeat="row in searchBtn.actions_right"]'))
      .filter(shown)
      .flatMap((box) => {
        const btn = box.querySelector<HTMLElement>("button")
        if (!btn) return []
        // 같은 항목이 두 벌(좁은 화면용·넓은 화면용) 그려질 수 있어 글자로 한 번만 남긴다.
        const seen = new Set<string>()
        const items = Array.from(box.querySelectorAll<HTMLElement>('[ng-click="item.action();"], [ng-click="item.action()"]'))
          .filter((el) => text(el) && !seen.has(text(el)) && seen.add(text(el)))
          .map((el) => ({ label: text(el), disabled: isDisabled(el), el }))
        return [{ label: text(btn), disabled: isDisabled(btn), items: items.length ? items : undefined, el: btn }]
      })
  }

  private allState?: HTMLButtonElement

  /** 플토에 없는 「전체」를 상태 줄 맨 앞에 만든다. */
  private withReset(states: StateTab[]): StateTab[] {
    const reset = RESET_STATE[this.view.getAttribute("ui-view") ?? ""]
    if (!reset || !states.length || states.some((s) => s.label.startsWith("전체"))) return states
    if (!this.allState) {
      this.allState = document.createElement("button")
      this.allState.onclick = () => {
        const grid = this.view.querySelector("[ui-grid]")
        const scope = grid && (window as Any).angular?.element(grid).controller("uiGrid")?.grid?.appScope
        if (typeof scope?.countSearch === "function") this.apply(() => scope.countSearch(reset))
      }
    }
    return [{ label: "전체", count: "", active: !states.some((s) => s.active), el: this.allState }, ...states]
  }

  private readStates(): StateTab[] {
    return this.withReset(Array.from(this.view.querySelectorAll<HTMLElement>(STATE_SEL))
      .filter((el) => shown(el) && !el.closest("left-content, .ui-grid, .modal"))
      .map((el) => {
        // .pui-order-desc: 이름 .mb-5 · 수 .pui-order-data / 전체 주문 조회: 이름 span · 수 나머지 글자 / 클레임: 이름 span · 수 p
        const label = text(el.querySelector(".mb-5, span")) || text(el)
        const count = text(el.querySelector(".pui-order-data, p")) || text(el).replace(label, "").trim()
        // 이름 칸에 수까지 들어 있는 화면(「전체 50」)은 끝의 수를 떼어 건수로 둔다.
        const m = !count ? label.match(/^(.*?)\s+([\d,]+)$/) : null
        return { label: m ? m[1] : label, count: m ? m[2] : count, active: el.classList.contains("active"), el }
      }))
  }

  private readTabs(): StateTab[] {
    // 작업 안내 문구도 같은 목록의 li다. 실제 전환할 수 있는 항목만 읽는다.
    return Array.from(this.view.querySelectorAll<HTMLElement>(".a-content-nav-tabs > li"))
      .filter(li => !li.matches(".hide, [hidden]") && (!li.matches(".text") || li.hasAttribute("ng-click") || !!li.querySelector("a, button, [ng-click]")))
      .filter(li => shown(li) && !li.closest("left-content, .ui-grid, .modal"))
      .map((li) => {
        const t = text(li.querySelector("a") ?? li)
        const m = t.match(/^(.*?)\s*(?:\(([\d,]+)\)|\s+([\d,]+))$/)
        return { label: m ? m[1] : t, count: m ? m[2] ?? m[3] : "", active: li.classList.contains("active"), el: li.querySelector<HTMLElement>("a") ?? li }
      })
  }
}

/** 화면(view)의 머리말 처리 버튼(출고지시·주문보류…). 선택 처리 메뉴(ui/SelectionActions)도 같은 버튼을 읽는다. */
export function readToolButtons(view: HTMLElement): MirrorButton[] {
  return Array.from(view.querySelectorAll<HTMLElement>("button.pui-order-btn"))
    .filter((el) => shown(el) && !el.closest("left-content, .ui-grid, .modal"))
    .map((btn) => {
      const badge = btn.parentElement?.querySelector(".badge")
      return { label: text(btn.querySelector("div")) || text(btn), disabled: isDisabled(btn), badge: badge && shown(badge) ? text(badge) : null, el: btn }
    })
}
