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
  /** 국내/해외 같은 화면 탭 */
  tabs: StateTab[]
  /** 처리 버튼(출고지시·주문보류…) */
  tools: MirrorButton[]
}

/** 열 머리 필터의 고를 값 하나 */
export interface FilterOption {
  value: string
  label: string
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
}

/*
 * 열 머리 필터로 옮기는 ERP 상세검색 항목.
 * - 쇼핑몰(계정)은 ERP 「멀티검색」 칸(multi_type·multi_search_word)을 쓴다. 이 칸은 배송처·매입처·태그·코드 여러 개 찾기와
 *   한 벌뿐이라 한 번에 하나만 쓸 수 있다. 가장 자주 거르는 쇼핑몰이 이 칸을 쓰고, 나머지는 하나 고르기 항목(searchDetail)을 쓴다.
 * - 고를 값 목록·이름은 실행할 때 ERP 화면의 항목에서 읽는다. ERP가 항목을 빼거나 값이 없으면 그 열의 필터만 사라진다.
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
]
const SHOP_MULTI = "multi_shop_id"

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

export class ErpSearch {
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
    this.offWatch = iso.$watch(
      () => this.key(),
      () => {
        // ERP가 상태 상자를 늦게 그리거나 다시 그릴 수 있어 바뀔 때마다 다시 찾는다.
        this.markMirrored()
        this.emit()
      },
    )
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
    const iso = walk($root, (s) => (s.el_id === lc.id && s.searchForm && s.searchData ? s : null))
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
    this.version++
    this.listeners.forEach((l) => l())
  }

  /** digest마다 불린다. 보이는 값이 바뀌었는지만 본다. */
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
      this.iso.searchData?.totalCount,
      ...Array.from(this.view.querySelectorAll(MIRROR_ROOTS)).map(
        (b) => text(b) + (b.matches(".active, .disabled, [disabled]") ? "*" : "") + b.querySelectorAll(".active, .disabled, [disabled]").length,
      ),
      ...Array.from(this.lc.querySelectorAll('[ng-repeat="row in searchBtn.actions_right"]')).map((b) => text(b)),
      f.multi_type,
      JSON.stringify(f.multi_search_word ?? ""),
      this.iso.selectedShopType,
      ...FILTER_DEFS.map((d) => (d.kind === "detail" ? f[d.field] : "")),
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

  snapshot(): SearchSnapshot {
    const f = this.iso.searchForm ?? {}
    const d = this.iso.searchData ?? {}
    const str = (v: unknown) => (v == null ? "" : String(v))
    const opts = (list: Any): Option[] =>
      Array.isArray(list) ? list.map((o: Any) => ({ label: str(o.label), value: str(o.value) })) : []
    const total = Number(d.totalCount)
    return {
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
      states: this.readStates(),
      tabs: this.readTabs(),
      tools: this.readTools(),
    }
  }

  // ---- 검색 조건 ------------------------------------------------------------

  set(patch: Partial<SearchSnapshot["form"]>) {
    this.apply(() => Object.assign(this.iso.searchForm, patch))
  }

  search() {
    this.apply(() => this.iso.searchDo())
  }

  reset() {
    const s = this.searchScope()
    if (s?.resetDo) this.apply(() => s.resetDo())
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

  // ---- 열 머리 필터 ----------------------------------------------------------

  /** 이 화면에서 쓸 수 있는 열 머리 필터(ERP에 그 항목과 고를 값이 있을 때만). */
  filters(): HeaderFilter[] {
    const f = this.iso.searchForm ?? {}
    const out: HeaderFilter[] = []
    for (const d of FILTER_DEFS) {
      if (d.kind === "shop") {
        const row = this.multiRow(SHOP_MULTI)
        if (!row) continue
        const options = this.listOf(row).map((o: Any) => ({
          // ERP 화면의 멀티검색 목록과 같은 값(shop_cd|shop_id)
          value: `${o.shop_cd}|${o.shop_id}`,
          label: String(o.shop_name ?? ""),
          sub: o.shop_id ? String(o.shop_id) : "직접입력",
        }))
        const words = f.multi_type === "shop" && Array.isArray(f.multi_search_word) ? f.multi_search_word : []
        if (options.length) out.push({ id: d.id, column: d.column, label: d.label, multi: true, options, selected: words.map((w: Any) => `${w.code}|${w.id}`) })
      } else {
        const row = this.detailRow(d.field)
        if (!row) continue
        const options = this.listOf(row).map((o: Any) => ({ value: String(o[row.item_value]), label: String(o[row.item_key] ?? "") }))
        const v = f[d.field]
        if (options.length) out.push({ id: d.id, column: d.column, label: d.label, multi: false, options, selected: v === "" || v == null ? [] : [String(v)] })
      }
    }
    return out
  }

  /**
   * 쇼핑몰 필터를 뺀 지금 검색 조건의 열쇠. 쇼핑몰 필터를 걸기 전 결과(건수·한 페이지에 다 들어오는지)를
   * 걸고 난 뒤에도 쓰려고, 같은 조건인지 비교하는 데 쓴다.
   */
  baseKey(): string {
    const f = { ...(this.iso.searchForm ?? {}) }
    if (f.multi_type === "shop" || !f.multi_search_word || (Array.isArray(f.multi_search_word) && !f.multi_search_word.length)) {
      delete f.multi_type
      delete f.multi_search_word
    }
    // shopType은 ERP가 국내·해외 표를 불러올 때마다 번갈아 덮어쓴다. 지금 탭은 selectedShopType으로 본다.
    delete f.shopType
    for (const k of Object.keys(f)) if (k.startsWith("$$")) delete f[k]
    try {
      return JSON.stringify([this.iso.selectedShopType, f])
    } catch {
      return ""
    }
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
    const ss = this.searchScope()
    if (d.kind === "detail") {
      const v = values[0] ?? ""
      f[d.field] = v
      const row = this.detailRow(d.field)
      if (row) row.select_value = v
      return
    }
    const row = this.multiRow(SHOP_MULTI)
    if (!values.length) {
      if (f.multi_type !== "shop") return
      // 멀티검색 칸을 처음 값(코드 여러 개 찾기)으로 돌린다. ERP의 종류 바꾸기 함수가 값·선택을 비운다.
      const first = (this.iso.searchData?.search_multi_items ?? []).find((m: Any) => m.value !== "shop")
      f.multi_type = this.prevMultiType ?? first?.value ?? ""
      if (typeof ss?.changeMultiType === "function") ss.changeMultiType()
      else f.multi_search_word = ""
      return
    }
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

  private readStates(): StateTab[] {
    return Array.from(this.view.querySelectorAll<HTMLElement>(STATE_SEL))
      .filter((el) => shown(el) && !el.closest("left-content, .ui-grid, .modal"))
      .map((el) => {
        // .pui-order-desc: 이름 .mb-5 · 수 .pui-order-data / 전체 주문 조회: 이름 span · 수 나머지 글자 / 클레임: 이름 span · 수 p
        const label = text(el.querySelector(".mb-5, span")) || text(el)
        const count = text(el.querySelector(".pui-order-data, p")) || text(el).replace(label, "").trim()
        return { label, count, active: el.classList.contains("active"), el }
      })
  }

  private readTabs(): StateTab[] {
    return Array.from(this.view.querySelectorAll<HTMLElement>(".a-content-nav-tabs > li"))
      .filter(shown)
      .map((li) => {
        const t = text(li.querySelector("a") ?? li)
        const m = t.match(/^(.*?)\s*\(([\d,]+)\)/)
        return { label: m ? m[1] : t, count: m ? m[2] : "", active: li.classList.contains("active"), el: li.querySelector<HTMLElement>("a") ?? li }
      })
  }

  private readTools(): MirrorButton[] {
    return Array.from(this.view.querySelectorAll<HTMLElement>("button.pui-order-btn"))
      .filter((el) => shown(el) && !el.closest("left-content, .ui-grid, .modal"))
      .map((btn) => {
        const badge = btn.parentElement?.querySelector(".badge")
        return { label: text(btn.querySelector("div")) || text(btn), disabled: isDisabled(btn), badge: badge && shown(badge) ? text(badge) : null, el: btn }
      })
  }
}
