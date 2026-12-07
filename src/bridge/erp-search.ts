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

export const DATE_PRESETS: { key: string; label: string }[] = [
  { key: "TODAY", label: "오늘" },
  { key: "PREDAY", label: "어제" },
  { key: "WEEK", label: "1주" },
  { key: "1MONTH", label: "1개월" },
  { key: "3MONTH", label: "3개월" },
  { key: "1YEARS", label: "1년" },
  { key: "ALL", label: "전체" },
]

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
  /** 숨겨도 되는(새 머리말이 대신 보이는) ERP 상단 상자 */
  readonly mirroredBoxes: HTMLElement[]

  private constructor(
    readonly view: HTMLElement,
    readonly lc: HTMLElement,
    private readonly iso: Any,
    private readonly $root: Any,
  ) {
    this.mirroredBoxes = Array.from(view.querySelectorAll<HTMLElement>(".a-content > .a-content-nav-tabs-box")).filter((box) =>
      // 새 머리말이 다 대신 보이는 버튼만 있을 때만 숨긴다. 모르는 컨트롤이 있으면 그대로 둔다.
      Array.from(box.querySelectorAll("button, a, select, input, [ng-click]")).every((el) =>
        el.closest(".a-content-nav-tabs, .pui-order-btn, .pui-order-desc, .badge"),
      ),
    )
    this.offWatch = iso.$watch(
      () => this.key(),
      () => this.emit(),
    )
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
      ...this.mirroredBoxes.map((b) => text(b) + b.querySelectorAll(".active, .disabled, [disabled]").length),
      ...Array.from(this.lc.querySelectorAll('[ng-repeat="row in searchBtn.actions_right"]')).map((b) => text(b)),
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
    return Array.from(this.view.querySelectorAll<HTMLElement>(".pui-order-desc"))
      .filter(shown)
      .map((el) => ({
        label: text(el.querySelector(".mb-5")) || text(el),
        count: text(el.querySelector(".pui-order-data")),
        active: el.classList.contains("active"),
        el,
      }))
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
    return Array.from(this.view.querySelectorAll<HTMLElement>(".a-content-nav-tabs-box button.pui-order-btn"))
      .filter(shown)
      .map((btn) => {
        const badge = btn.parentElement?.querySelector(".badge")
        return { label: text(btn.querySelector("div")) || text(btn), disabled: isDisabled(btn), badge: badge && shown(badge) ? text(badge) : null, el: btn }
      })
  }
}
