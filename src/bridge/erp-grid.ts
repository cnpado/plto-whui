/*
 * ERP(AngularJS 1.7 + angular-ui-grid + 플레이오토 <pa-ui-grid> 래퍼) 어댑터.
 *
 * 새 표는 ERP 표를 없애지 않는다. ERP 표는 화면 밖에 숨긴 채 살려 두고,
 * - 데이터·열·선택·페이지 상태는 ui-grid 객체에서 읽고
 * - 선택·정렬·페이지 이동·셀 버튼 동작은 ui-grid API와 ERP 템플릿의 ng-click 식으로 되돌려 보낸다.
 * 그래서 상단 처리 버튼(보류·분할·삭제…)이 읽는 ERP 선택 상태가 항상 새 표와 같다.
 *
 * ERP 내부에 기대는 지점은 전부 이 파일에 모은다. 사이트 업데이트로 깨지면 여기만 고친다.
 */

import { findAddresses, type AddressPage } from "./address-search"
import { countSelection, onlySelected, reconcileSelection } from "./grid-selection"
import { productSelection } from "./product-tree"
import { businessRows } from "./grid-rows"
import { pauseHiddenOrderRows } from "./hidden-grid-rows"
import { memoMember } from "./memo-account"
import { relatedQuery, relatedRows, type RelatedKind } from "./related"
import { saveProducts, type ProductContext, type ProductDrafts } from "./product-edits"
import { priceSelection, type PriceIO } from "./price-products"
import { bundleMates, otherProducts } from "./bundle-products"
import { awaitOrderQuery } from "./erp-search"
import { countShops, type ShopAccount, type ShopCounts } from "./shop-counts"
import { ResultClock } from "./table-refresh"
import { hasClass, htmlToText, labelOf, parseTemplate, tooltipOf, type TEl, type TNode } from "./template"

// AngularJS·ui-grid 객체는 타입이 없어 any로 다룬다. 이 파일 밖으로는 아래 타입만 내보낸다.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

export type Align = "left" | "center" | "right"

export interface ErpColumn {
  key: string
  title: string
  /** 열 제목의 도움말 */
  hint?: string
  width: number
  nativeHidden?: boolean
  pinned: boolean
  sortable: boolean
  resizable: boolean
  movable: boolean
  minWidth: number
  maxWidth: number
  sort: "asc" | "desc" | null
  align: Align
  cellFilter: string | null
}

/** ui-grid의 GridRow. 새 표는 이 객체를 그대로 행으로 쓴다(복사하지 않음). */
export interface ErpRow {
  uid: string
  visible?: boolean
  entity: Record<string, unknown> & {
    shop_cd?: unknown
    _uiGridData?: { uiGridColTemplates?: Record<string, string>; uiGridClass?: string; uiGridRowIndex?: number }
  }
  isSelected: boolean
}

export interface ErpSnapshot {
  rows: ErpRow[]
  columns: ErpColumn[]
  selectedCount: number
  selectedMasters?: number
  hiddenSelected?: number
  page: number
  totalPages: number
  pageSize: number
  pageSizes: number[]
  totalItems: number
  loading: boolean
  /** ERP 「주문 정보 수정」 모드. 셀이 입력칸으로 바뀌는데 새 표는 아직 그리지 못해 원래 표로 바꿔 보인다. */
  editMode: boolean
}

/** 주문 메모(memoModel.list 결과에서 쓰는 값만). */
export type MemoCode = "uniq" | "ol_shop_no" | "prod_no"
export interface ErpLog {
  wm_name?: string
  wdate?: string
  content?: string
  note?: string
  cd_type?: string
  log_code: string | number
}

// ERP 왼쪽 로그 탭과 같은 조회 범위. 묶음 주문도 선택한 관리번호만 요청한다.
const logLocations = { uniq: "order_shipment", prod_no: "prod_product", ol_shop_no: "online_product" }

export function loadErpLogs(service: Any, code: MemoCode, number: unknown, sol_no: unknown): Promise<ErpLog[]> {
  return new Promise((resolve, reject) => {
    if (!/^[1-9]\d*$/.test(String(number)) || !service?.getLog) return reject(Error("로그 조회 불가"))
    const location = logLocations[code]
    const timer = setTimeout(() => reject(Error("로그 조회 시간 초과")), 15000)
    try {
      service.getLog(location, { location, number, sol_no }, (status: string, rows: ErpLog[]) => {
        clearTimeout(timer)
        if (status !== "success" || !Array.isArray(rows)) return reject(Error("로그 조회 실패"))
        resolve(rows.filter(row => String(row?.log_code) === String(number))
          .sort((a, b) => String(b.wdate ?? "").localeCompare(String(a.wdate ?? ""))))
      })
    } catch (error) {
      clearTimeout(timer)
      reject(error)
    }
  })
}

export function memoTarget(uniq: unknown, memo_code: MemoCode) {
  if (memo_code !== "uniq" && !/^[1-9]\d*$/.test(String(uniq))) throw Error("상품 번호를 확인해 주세요.")
  return { uniq, memo_code, memo_type: memo_code === "uniq" ? "ord" : memo_code === "prod_no" ? "prod" : "ol_shop" }
}
export interface ErpMemo {
  no: number
  writer: string
  /** ERP 상태 글자: 등록, 완료 */
  status: string
  /** HTML일 수 있다. 화면에는 글자로만 보인다. */
  content: string
  author: string
  created: string
  modified: string
}

export type MemoChange = {type:"edit"; text:string} | {type:"delete" | "toggle"}

export function memoActions(m: ErpMemo, user?: {user_grade?:string; m_no?:unknown}, login?:unknown) {
  const owner = /^[1-9]\d*$/.test(m.writer) && m.writer === String(user?.m_no)
  const valid = Number.isSafeInteger(m.no) && m.no > 0 && !!user
  return {
    edit: valid && owner && m.status === "등록",
    delete: valid && owner && m.writer === String(login),
    toggle: valid && (m.status === "등록" || m.status === "완료"),
  }
}

export function memoContent(text:string) {
  const content = text.trim().replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\r?\n/g,"<br>")
  if (!content) throw Error("내용을 적어 주세요.")
  return content
}

export function loadErpMemos(services:Any, uniq:unknown, code:MemoCode): Promise<ErpMemo[]> {
  let model: Any
  try {
    model = services.get("memoModel")
  } catch {
    return Promise.reject(new Error("memoModel 없음"))
  }
  if (typeof model?.list !== "function") return Promise.reject(new Error("memoModel.list 없음"))
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("응답 없음")), 15000)
    const done = (state: unknown, data: Any) => {
      window.clearTimeout(timer)
      const list = data?.results
      if (!Array.isArray(list)) return reject(new Error(typeof state === "string" ? state : "형식이 다름"))
      resolve(
        list.map(
          (m: Any): ErpMemo => ({
            no: Number(m.memo_no),
            writer: String(m.wm_no ?? ""),
            status: String(m.memo_status ?? ""),
            content: String(m.content ?? ""),
            author: String(m.name ?? ""),
            created: String(m.wdate ?? ""),
            modified: String(m.content_mdate ?? ""),
          }),
        ),
      )
    }
    try {
      model.list(memoTarget(uniq, code), done)
    } catch (e) {
      window.clearTimeout(timer)
      reject(e)
    }
  })
}

export async function changeErpMemo(model:Any, original:ErpMemo, change:MemoChange,
  load:()=>Promise<ErpMemo[]>, permissions:(m:ErpMemo)=>ReturnType<typeof memoActions>, active:()=>boolean) {
  const method = change.type === "toggle" ? "end" : change.type
  if (!active() || typeof model?.[method] !== "function") throw Error("메모 화면을 다시 확인해 주세요.")
  const rows = await load()
  const m = rows.find(item=>item.no === original.no)
  if (!active() || !m || m.writer !== original.writer || m.status !== original.status ||
      m.content !== original.content || m.modified !== original.modified)
    throw Error("메모가 변경되었습니다. 새로고침 후 다시 확인해 주세요.")
  if (!permissions(m)[change.type]) throw Error("이 메모를 변경할 권한이 없습니다.")
  const status = m.status === "완료" ? "등록" : "완료"
  const memo_no = m.no
  if (change.type === "delete") {
    await new Promise<void>((resolve,reject)=>{
      const timer = setTimeout(()=>reject(Error("삭제 응답이 없습니다. 새로고침해 결과를 확인해 주세요.")),15000)
      const fail = () => { clearTimeout(timer); reject(Error("메모 삭제 결과를 확인하지 못했습니다.")) }
      try {
        model.delete({memo_no:[memo_no]}, (_state:unknown,data:Any)=>{
          clearTimeout(timer)
          if (data?.results === "success") resolve()
          else fail()
        })?.catch?.(fail)
      } catch { fail() }
    })
  } else {
    const res = change.type === "edit"
      ? await model.edit({memo_no, content:memoContent(change.text)})
      : await model.end({memo_no:[memo_no], memo_status:status})
    if (!res || res.data?.error || (res.status && res.status !== 200)) throw Error("메모 변경 결과를 확인해 주세요.")
  }
  return {rows,m,status}
}

export type AttachResult = { ok: true; grid: ErpGrid } | { ok: false; reason: string }

/** ERP 우클릭 메뉴 항목(angular-bootstrap-contextmenu 형식)을 새 표용으로 옮긴 것. */
export type ErpMenuEntry =
  | { kind: "separator" }
  | { kind: "label"; text: string }
  | { kind: "item"; text: string; tooltip?: string; enabled: boolean; run: (event: Event) => void }
  | { kind: "sub"; text: string; children: ErpMenuEntry[] }

const REQUIRED_SCREEN_METHODS = ["reloadData", "selectedData", "setSelectedRow", "clearSelectedRows"]
// ERP의 '주문수집일'은 초까지 포함하는 수집 시각이다.
const DEFAULT_ORDER_SORT = ["wdate", "ord_time"] as const

export function isDefaultOrderSort(orderby: unknown): boolean {
  return Array.isArray(orderby) && orderby.length === DEFAULT_ORDER_SORT.length &&
    DEFAULT_ORDER_SORT.every((key, i) => orderby[i]?.key === key && orderby[i]?.sort === "desc")
}

// 같은 ERP 표에 어댑터만 다시 붙는 경우에도 조회 시각을 이어 쓴다.
const clocks = new WeakMap<object, ResultClock>()

export class ErpGrid {
  private readonly clock: ResultClock
  private stopClock?: () => void
  private firstRows?: () => void
  private resumeRows?: () => void

  get refreshedAt() {
    return this.clock.at
  }

  private version = 0
  private listeners = new Set<() => void>()
  private unwatch: (() => void) | null = null
  private releaseOrderSort: (() => void) | null = null
  private frame = 0
  private filterCache = new Map<string, (ctx: object) => string>()
  /** 날짜 필터 결과. ERP의 날짜 변환은 느려서 행·열마다 원래 값이 바뀔 때만 다시 계산한다. */
  private dateCache = new WeakMap<object, Map<string, { value: unknown; text: string }>>()
  /**
   * 화면 성격(attach 뒤 main.tsx가 정한다).
   * - isOrderList: 주문 목록(배송 주문 엔티티) 화면. 오른쪽 상세 패널을 두고, 도구 열을 숨긴다(정보·메모가 패널에 있음).
   * - screenStatus: 이 화면의 기본 주문상태(신규주문 화면의 「신규주문」). 공동 메모 자동 접수가 신규주문 화면인지 가릴 때 쓴다.
   */
  isOrderList = false
  get serviceKind() {
    const state = this.wrapper.closest("[ui-view]")?.getAttribute("ui-view")
    return state === "main.work" ? "work" : state === "main.order_customer_inquiry_list" ? "inquiry" : null
  }

  /** 행 포커스는 체크박스를 바꾸지 않고 원본 상세 처리기만 호출한다. */
  showServiceRow(row: ErpRow) {
    if (!this.stillAttached() || !this.grid.rows.includes(row) || row.visible === false ||
        this.wrapper.closest(".ng-hide, [hidden]") || this.grid.appScope.gridDataLoading) return
    const s = this.grid.appScope
    const data = row.entity
    if (this.serviceKind === "work") {
      const id = String(data.id)
      if (typeof s.detail === "function" && s.workData?.[s.tabIndex]?.[id])
        this.apply(() => s.detail(data.id, data.worklog_job_no))
    } else if (this.serviceKind === "inquiry" && data.inq_uniq != null && s.selectedInq?.inq_uniq !== data.inq_uniq) {
      const selected = s.grid.methods.selectedData("all")
      this.apply(() => s.$emit("OnSelectChangeBefore", {
        id: this.wrapper.id, selectData: data, selectDataSelected: row.isSelected,
        selectedCount: selected.length, selectedAll: false, selectedDatas: selected,
      }))
    }
  }

  /** 재조회 후 이전 문의의 저장 버튼이 남지 않도록 현재 목록에 속한 상세만 허용한다. */
  serviceRow() {
    const s = this.grid.appScope
    const work = this.serviceKind === "work"
    const key = work ? s.selectedJobId : s.selectedInq?.inq_uniq
    if (key == null || s.gridDataLoading || !Array.isArray(this.grid.rows)) return null
    return (this.grid.rows as ErpRow[]).find(r => r.visible !== false && String(work ? r.entity.id : r.entity.inq_uniq) === String(key)) ?? null
  }
  get productQuery() {
    if (this.gridEl.closest('[ui-view^="main."]')?.getAttribute("ui-view") !== "main.online_product_list") return undefined
    return this.grid.appScope.$parent?.pageData
  }
  get skuProduct() {
    return this.gridEl.closest('[ui-view^="main."]')?.getAttribute("ui-view") === "main.prod_product_list"
  }
  screenStatus: string | null = null

  protected static bindings(source: ErpGrid) {
    return [source.wrapper, source.gridEl, source.grid, source.injector] as const
  }

  protected constructor(
    readonly wrapper: HTMLElement,
    readonly gridEl: HTMLElement,
    private readonly grid: Any,
    private readonly injector: Any,
  ) {
    this.clock = clocks.get(grid) ?? new ResultClock()
    clocks.set(grid, this.clock)
  }

  private trackResults() {
    const grid = this.grid
    // 탭이 숨겨진 사이 끝나는 조회도 기록한다. 로딩 해제만으로는 갱신 처리하지 않는다.
    const observe = () => {
      this.clock.observe(grid.options.data, !!grid.appScope.gridDataLoading)
      if (this.resumeRows && !grid.appScope.gridDataLoading) this.resumeBackgroundRows()
      if (this.firstRows) this.checkRows()
    }
    observe()
    this.stopClock = grid.appScope.$watch(observe)
  }

  pauseBackgroundRows() {
    if (this.isOrderList && this.grid.appScope.gridDataLoading && !this.resumeRows) {
      this.resumeRows = pauseHiddenOrderRows()
    }
  }

  resumeBackgroundRows() {
    this.resumeRows?.()
    this.resumeRows = undefined
  }

  onFirstRows(callback: () => void) {
    this.firstRows = callback
    this.checkRows()
  }

  private checkRows() {
    if (this.grid.appScope.gridDataLoading || !this.grid.rows?.length) return
    this.firstRows?.()
    this.firstRows = undefined
  }

  /** ERP 열 field 목록(화면 성격 판단용). */
  columnKeys(): string[] {
    return (this.grid.columns ?? []).map((c: Any) => String(c.field ?? c.name ?? ""))
  }

  /** 구조가 예상과 다르면 붙지 않고 이유를 돌려준다. 이때 새 표는 뜨지 않고 ERP 표가 그대로 보인다.
   *  embedded: 작업 창 안의 그리드. 페이지와 정렬을 화면 안에서 처리하므로 목록 화면의 조건은 보지 않는다. */
  static attach(wrapper: HTMLElement, embedded = false): AttachResult {
    const angular = (window as Any).angular
    if (!angular?.element || !angular.version) return { ok: false, reason: "no-angular" }
    if (angular.version.major !== 1) return { ok: false, reason: `angular-${angular.version.full}` }

    const gridEls = wrapper.querySelectorAll<HTMLElement>(":scope > .ui-grid")
    if (gridEls.length !== 1) return { ok: false, reason: `ui-grid-count-${gridEls.length}` }
    const gridEl = gridEls[0]

    const ctrl = angular.element(gridEl).controller("uiGrid")
    const grid = ctrl?.grid
    if (!grid?.options || !grid.api) return { ok: false, reason: "no-grid-controller" }
    if (!Array.isArray(grid.options.data)) return { ok: false, reason: "data-not-array" }
    // 컨트롤러가 먼저 생기고 열은 다음 digest에 준비될 수 있다. 주문 표 분류와 기본 정렬은 한 번만 한다.
    if (!grid.columns?.some((c: Any) => !c.isRowHeader && (c.field || c.name))) return { ok: false, reason: "no-data-columns" }
    if (typeof grid.sortColumn !== "function") return { ok: false, reason: "no-sortColumn" }
    if (typeof grid.api.selection?.toggleRowSelection !== "function") return { ok: false, reason: "no-selection-api" }
    if (typeof grid.api.pagination?.seek !== "function") return { ok: false, reason: "no-pagination-api" }
    if (!embedded && (!grid.options.useExternalPagination || !grid.options.useExternalSorting))
      return { ok: false, reason: "not-external-paging" }

    const appScope = grid.appScope
    if (!appScope || typeof appScope.$eval !== "function") return { ok: false, reason: "no-appScope" }
    const screenGrid = appScope.$parent?.grid
    const missing = embedded ? [] : REQUIRED_SCREEN_METHODS.filter((m) => typeof screenGrid?.methods?.[m] !== "function")
    if (missing.length) return { ok: false, reason: `pa-ui-grid-methods:${missing.join(",")}` }

    const injector = angular.element(gridEl).injector()
    if (!injector) return { ok: false, reason: "no-injector" }

    const adapter = new ErpGrid(wrapper, gridEl, grid, injector)
    adapter.trackResults()
    return { ok: true, grid: adapter }
  }

  // ---- 구독 -------------------------------------------------------------

  /** Angular digest가 돌 때마다(데이터 로드, 선택, ERP 버튼 처리 후) 한 프레임에 한 번 알린다. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    if (!this.unwatch) {
      const $rootScope = this.injector.get("$rootScope")
      // 리스너 없는 watch 함수는 digest마다 호출된다. 여기서 프레임 단위로 묶어 알린다.
      this.unwatch = $rootScope.$watch(() => {
        this.schedule()
        return undefined
      })
    }
    return () => {
      this.listeners.delete(listener)
      if (!this.listeners.size) this.stopWatching()
    }
  }

  getVersion = (): number => this.version

  // 첫 응답 전 빈 표는 Angular의 다른 초기화 작업마다 다시 그리지 않는다.
  // 행이 생기거나 빈 응답이 확정되는 즉시 최신 열·선택·페이지를 함께 읽는다.
  getTableVersion = (): number =>
    this.grid.appScope.gridDataLoading && !this.grid.rows?.length ? -1 : this.version

  /** 같은 DOM 자리에 ERP가 컨트롤러만 교체한 경우도 이전 표를 재사용하지 않는다. */
  stillAttached(): boolean {
    const ng = (window as Any).angular
    return this.gridEl.isConnected && this.gridEl.parentElement === this.wrapper &&
      ng?.element(this.gridEl).controller("uiGrid")?.grid === this.grid && !this.grid.appScope.$$destroyed
  }

  /** 숨긴 동안 놓친 digest를 첫 렌더 전에 반영한다. */
  refreshVersion() {
    if (!this.grid.appScope.gridDataLoading && Array.isArray(this.grid.rows)) {
      reconcileSelection(this.grid.rows, this.grid.selection)
    }
    this.version++
  }

  protected schedule() {
    if (this.frame) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      // ERP의 행 복원이 끝난 뒤 현재 표의 선택 카운터만 맞춘다.
      this.refreshVersion()
      this.listeners.forEach((l) => l())
    })
  }

  detach() {
    this.resumeBackgroundRows()
    this.firstRows = undefined
    this.stopClock?.()
    this.releaseOrderSort?.()
    this.releaseOrderSort = null
    this.stopWatching()
  }

  private stopWatching() {
    this.unwatch?.()
    this.unwatch = null
    if (this.frame) cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  // ---- 읽기 -------------------------------------------------------------

  /** 입력 중인 검색 폼 대신 마지막 조회에 사용한 사본을 읽는다. */
  get orderQuery() {
    const page = this.wrapper.getAttribute("parent") || "domestic"
    return this.isOrderList ? this.grid.appScope.$parent?.pageData?.[page] : undefined
  }

  get resultData(): unknown { return this.grid.options.data }

  async shopCounts(accounts: ShopAccount[], signal: AbortSignal, progress: (counts: ShopCounts) => void) {
    const model = this.service("shipmentModel")
    const query = this.orderQuery
    const scope = this.grid.appScope
    const native = scope[this.wrapper.getAttribute("parent") || "grid"]
    if (!query || typeof model?.list !== "function" ||
        !native?.options?.externalRequestOptions?.requestUrl?.endsWith("/app/order/list")) {
      throw new Error("쇼핑몰별 주문 건수를 지원하지 않는 화면입니다.")
    }
    return countShops(query, accounts, async params => {
      // 계정 수가 많아도 ERP의 연속 요청 제한에 걸리지 않도록 간격을 둔다.
      if (params.shop_cd) await new Promise(resolve => window.setTimeout(resolve, 430))
      signal.throwIfAborted()
      return new Promise<number>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error("건수 조회 시간 초과")), 15000)
        model.list(params, (_state: unknown, data: Any) => {
          window.clearTimeout(timer)
          const total = data?.recordsTotalCount
          if (!Array.isArray(data?.results) || !Number.isSafeInteger(total) || total < 0) {
            reject(new Error("주문 건수 확인 실패"))
            return
          }
          resolve(total)
        })
      })
    }, signal, progress)
  }

  /** 현재 목록과 선택을 건드리지 않고 같은 조회 범위에서 묶음번호만 완전일치로 조회한다. */
  async bundleProducts(bundle: string, visible: Set<string>) {
    const model = this.service("shipmentModel")
    const query = this.orderQuery
    if (!bundle || !query || typeof model?.list !== "function" || !String(model.list).includes('/app/order/list"'))
      throw new Error("묶음 조회를 지원하지 않는 화면입니다.")
    const params = { ...query, start: 0, length: 100, search_key: "bundle_no", search_type: "exact",
      search_word: bundle, multi_search_word: "", delay_ship: String(query.delay_ship ?? "") }
    return new Promise<{ name: string; qty: string }[]>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("응답 없음")), 15000)
      model.list(params, (_state: unknown, data: Any) => {
        window.clearTimeout(timer)
        try {
          resolve(otherProducts(data, bundle, visible))
        } catch (error) {
          reject(error)
        }
      })
    })
  }

  private businessRows(): ErpRow[] {
    const view = this.gridEl.closest('[ui-view^="main."]')?.getAttribute("ui-view") ?? ""
    return businessRows(this.grid.rows, this.grid.options.data, view)
  }

  snapshot(): ErpSnapshot {
    const g = this.grid
    const o = g.options
    const records = this.businessRows()
    const rows = records.filter(r => r.visible !== false)
    return {
      rows,
      columns: this.columns(),
      ...countSelection(records, !!this.productQuery),
      ...this.pageState(),
      totalItems: Number(o.totalItems) || 0,
      loading: !!g.appScope.gridDataLoading,
      editMode: this.isEditMode(),
    }
  }

  private pageState() {
    const { api, options: o } = this.grid
    return {
      page: Number(api.pagination.getPage()),
      totalPages: Number(api.pagination.getTotalPages()),
      pageSize: Number(o.paginationPageSize),
      pageSizes: (Array.isArray(o.paginationPageSizes) ? o.paginationPageSizes : []) as number[],
    }
  }

  /** 작업 창 안의 그리드. 정렬과 거르기를 마친 순서는 ui-grid의 표시 행에만 있다. */
  embeddedSnapshot() {
    const { grid } = this
    const o = grid.options
    const { page, totalPages, pageSize, pageSizes } = this.pageState()
    const columns = this.columns()
    return {
      rows: [...(grid.renderContainers?.body?.visibleRowCache ?? grid.rows)],
      columns: [...columns.filter(c => c.pinned), ...columns.filter(c => !c.pinned)],
      loading: !!grid.appScope.gridDataLoading,
      // 가장 작은 단위로도 한 페이지에 다 들어오면 페이지 줄을 두지 않는다.
      pager: o.enablePaginationControls === false || (totalPages <= 1 && pageSize <= Math.min(...pageSizes)) ? null : { page, totalPages, pageSize, pageSizes, total: Number(o.totalItems) || 0 },
      // ui-grid가 붙으면서 정하지 않은 값도 채워 둔다. 원본에 체크 칸이 있을 때만 여러 줄 선택이다.
      multiSelect: o.multiSelect !== false && o.enableRowHeaderSelection !== false,
      selectAll: o.enableSelectAll !== false,
      emptyText: htmlToText([o.emptyText, o.emptyTextSub].filter(Boolean).join("<br>")) || "데이터가 없습니다.",
    }
  }

  /** 지금 줄들의 셀 템플릿 원문. 공용 표로 옮길 수 있는지 볼 때 쓴다. */
  embeddedTemplates(): string[] {
    return (this.grid.rows as ErpRow[]).flatMap(row => Object.values(row.entity._uiGridData?.uiGridColTemplates ?? {}).map(t => String(t ?? "")))
  }

  /** 화면 안에서 정렬하는 그리드는 정렬 상태를 바꾼 뒤 행을 다시 나열해야 한다. */
  sortEmbedded(key: string) {
    const col = this.findColumn(key)
    if (col) this.apply(() => { Promise.resolve(this.grid.sortColumn(col, false)).then(() => this.apply(() => this.grid.refresh())) })
  }

  /** 주문 목록 화면의 「주문 정보 수정」 상태. ERP가 $rootScope.orderListEditStatus로 관리한다. */
  isEditMode = (): boolean => this.injector.get("$rootScope").orderListEditStatus === true

  private columns(): ErpColumn[] {
    const o = this.grid.options
    const canResize = o.enableColumnResizing !== false && typeof this.grid.api.colResizable?.raise?.columnSizeChanged === "function"
    const canMove = o.enableColumnMoving !== false && typeof this.grid.api.colMovable?.moveColumn === "function"
    const minSize = Number(o.minimumColumnSize) || 30
    const includeHidden = this.isOrderList || this.skuProduct || !!this.productQuery
    return this.grid.columns
      .filter((c: Any) => !c.isRowHeader && (includeHidden || c.visible !== false))
      .map((c: Any): ErpColumn => {
        const def = c.colDef ?? {}
        const cls = typeof def.cellClass === "string" ? def.cellClass : ""
        // 사용자가 폭을 바꾼 열은 width가 숫자다. '*' 같은 비율 폭이면 ui-grid가 계산한 drawnWidth를 쓴다.
        let width = (typeof c.width === "number" ? c.width : Number(c.drawnWidth)) || Number(def.width) || 120
        // 입/출고 내역의 등록일은 플토 기본 폭(135)에서 시각이 잘린다. 사용자가 바꾼 폭은 그대로 둔다.
        if (def.name === "wdate" && width === 135) width = 152
        const pinned = c.renderContainer === "left"
        return {
          nativeHidden: c.visible === false,
          key: c.field ?? c.name,
          title: c.displayName ?? def.displayName ?? c.name,
          hint: typeof def.headerTooltip === "string" ? def.headerTooltip : undefined,
          width: Math.round(width),
          pinned,
          resizable: canResize && def.enableColumnResizing !== false,
          // 고정 열은 옮기지 않는다. 고정 영역과 일반 영역을 넘나드는 이동은 막는다.
          movable: canMove && !pinned && def.enableColumnMoving !== false,
          minWidth: Math.max(Number(def.minWidth) || 0, minSize),
          maxWidth: Number(def.maxWidth) || 2000,
          sortable: def.enableSorting !== false && this.grid.options.enableSorting !== false,
          sort: c.sort?.direction === "asc" || c.sort?.direction === "desc" ? c.sort.direction : null,
          align: /text-center/.test(cls) ? "center" : /text-right/.test(cls) ? "right" : "left",
          cellFilter: typeof def.cellFilter === "string" && def.cellFilter ? def.cellFilter : null,
        }
      })
  }

  /** ERP가 이 셀에 만든 HTML 템플릿. 없으면 null(원래 값을 그대로 쓰는 열). */
  cellTemplate(row: ErpRow, key: string): string | null {
    const t = row.entity._uiGridData?.uiGridColTemplates
    return t && Object.prototype.hasOwnProperty.call(t, key) ? String(t[key] ?? "") : null
  }

  /** 원래 값에 ERP 열 정의의 cellFilter(예: dateValid, isNullHyphen)를 적용한 글자. */
  plainValue(row: ErpRow, col: ErpColumn): string {
    const v = row.entity[col.key]
    if (!col.cellFilter) return v == null ? "" : String(v)
    if (!/date/i.test(col.cellFilter) || Object(v) === v) return this.filterText(v, col.cellFilter)
    let cache = this.dateCache.get(row.entity)
    if (!cache) this.dateCache.set(row.entity, cache = new Map())
    const key = col.key + "|" + col.cellFilter
    const hit = cache.get(key)
    if (hit && Object.is(hit.value, v)) return hit.text
    const text = this.filterText(v, col.cellFilter)
    cache.set(key, { value: v, text })
    return text
  }

  private filterText(v: unknown, filter: string): string {
    let fn = this.filterCache.get(filter)
    if (!fn) {
      try {
        fn = this.injector.get("$interpolate")(`{{ v | ${filter} }}`) as (ctx: object) => string
      } catch {
        fn = (ctx: Any) => (ctx.v == null ? "" : String(ctx.v))
      }
      this.filterCache.set(filter, fn)
    }
    try {
      return fn({ v })
    } catch {
      return v == null ? "" : String(v)
    }
  }

  /** ERP 템플릿의 읽기 식(ng-bind, ng-disabled, ng-class, {{ }})을 그 행 기준으로 계산한다. 화면을 바꾸지 않는다. */
  evaluate(expr: string, row: ErpRow): unknown {
    try {
      return this.grid.appScope.$eval(expr, { row, grid: this.grid })
    } catch {
      return undefined
    }
  }

  /** 글자 안의 {{ 식 }}을 그 행 기준 값으로 바꾼다(예: 택배사 열의 「{{row.entity.carr_name}}」). */
  interpolate(text: string, row: ErpRow): string {
    if (!text.includes("{{")) return text
    return text.replace(/\{\{(.+?)\}\}/g, (_, expr: string) => {
      const v = this.evaluate(expr, row)
      return v == null ? "" : String(v)
    })
  }

  // ---- 쓰기: 모두 ERP 자신의 API·식을 Angular digest 안에서 실행 ----------------

  private apply(fn: () => void) {
    const scope = this.grid.appScope
    if (scope.$root.$$phase) fn()
    else scope.$apply(fn)
  }

  /** 주문금액을 볼 수 있는지. ERP 요약 탭과 같은 조건(배송 전용 사용자는 금액 권한이 있을 때만). 알 수 없으면 숨긴다. */
  canSeePrice(): boolean {
    try {
      const root = this.injector.get("$rootScope")
      const user = this.injector.get("userInfo")
      return !root.deliveryUser || !!user?.permission?.price?.use_yn
    } catch {
      return false
    }
  }

  /**
   * 이 행의 셀 템플릿에서 글자가 label인 버튼(예: 도구 열의 「주문분할」)을 찾는다.
   * 열을 새 표에서 숨겨도 ERP는 템플릿을 만들어 두므로, 그 버튼의 ng-disabled·ng-click을 그대로 쓴다.
   */
  templateButton(row: ErpRow, key: string, label: string): { disabled: boolean; click: (e: Event) => void } | null {
    const html = this.cellTemplate(row, key)
    if (!html) return null
    const find = (nodes: TNode[]): TEl | null => {
      for (const n of nodes) {
        if (n.t !== "el") continue
        if (n.tag === "button" && labelOf(n.children) === label && n.attrs["ng-click"]) return n
        const r = find(n.children)
        if (r) return r
      }
      return null
    }
    const btn = find(parseTemplate(html))
    if (!btn) return null
    const dis = btn.attrs["ng-disabled"]
    return { disabled: dis ? !!this.evaluate(dis, row) : false, click: (e) => this.run(btn.attrs["ng-click"], row, e) }
  }

  /** 상세를 여는 도구 열 버튼. 화면에 따라 이름이 「상세」 또는 「주문상세」다. */
  detailButton(row: ErpRow) {
    return this.templateButton(row, "widget", "상세") ?? this.templateButton(row, "widget", "주문상세")
  }

  /** 이 행의 셀에서 누를 수 있는 것이 상세 열기뿐인지. */
  opensDetailOnly(row: ErpRow, key: string): boolean {
    const html = this.cellTemplate(row, key)
    if (!html) return false
    const labels: string[] = []
    const collect = (nodes: TNode[]) => {
      for (const n of nodes) {
        if (n.t !== "el") continue
        if (n.attrs["ng-click"]) labels.push(labelOf(n.children))
        collect(n.children)
      }
    }
    collect(parseTemplate(html))
    return labels.length > 0 && labels.every((label) => label === "상세" || label === "주문상세")
  }

  /** ERP 템플릿 버튼의 ng-click 식을 그대로 실행한다(상세 열기, 메모, 매칭 등). */
  run(expr: string, row: ErpRow, event: Event) {
    this.apply(() => {
      this.grid.appScope.$eval(expr, { row, grid: this.grid, $event: event })
    })
  }

  private selectionTargets(rows: ErpRow[]) {
    return this.productQuery ? productSelection(this.businessRows().filter(r => r.visible !== false), rows) : rows
  }

  /** 이 행과 함께 고를 같은 묶음의 행. 접혀 있는 행도 포함한다. */
  bundleRows(row: ErpRow): ErpRow[] {
    return this.productQuery ? [row] : bundleMates(this.businessRows().filter(r => r.visible !== false), row)
  }

  /** 묶음 전체 선택 토글. 일부만 선택돼 있으면 모두 선택한다. ERP가 묶음을 함께 골라 주지 않으므로 행마다 적용한다. */
  toggleBundle(row: ErpRow) {
    const targets = this.bundleRows(row)
    if (targets.length < 2) return this.toggleRow(row)
    const selected = !targets.every(r => r.isSelected)
    this.apply(() => {
      for (const target of targets) {
        if (!!target.isSelected !== selected) this.grid.api.selection.toggleRowSelection(target.entity, null)
      }
    })
  }

  /** 행 하나의 선택 토글. 마스터상품은 하위 상품까지 적용한다. 주문 묶음 전체는 toggleBundle을 쓴다. */
  toggleRow(row: ErpRow) {
    this.apply(() => {
      const selected = !row.isSelected
      for (const target of this.selectionTargets([row])) {
        if (!!target.isSelected !== selected) this.grid.api.selection.toggleRowSelection(target.entity, null)
      }
    })
  }

  /** 이 행들을 선택에 더한다(Shift+클릭 범위 선택). */
  selectRows(rows: ErpRow[]) {
    this.apply(() => {
      for (const r of this.selectionTargets(rows)) if (!r.isSelected) this.grid.api.selection.selectRow(r.entity)
    })
  }

  /** 다른 선택을 풀고 이 행만 선택한다. 마스터상품이어도 하위 상품은 넣지 않는다. */
  selectOnly(row: ErpRow) {
    this.apply(() => {
      this.grid.api.selection.clearSelectedRows()
      this.grid.api.selection.selectRow(row.entity)
    })
  }

  /** 화면(pa-ui-grid)의 표 함수 묶음. ERP 작업은 여기의 selectedData로 대상을 읽는다. */
  get screenMethods(): { selectedData: (...args: Any[]) => Any } {
    return this.grid.appScope.$parent.grid.methods
  }

  private contextRow: ErpRow | null = null
  protected selectionRows(): ErpRow[] { return this.businessRows() }

  /**
   * 우클릭 대상 정하기. 고른 행을 우클릭하면 고른 행 전체, 고른 행이 없으면 그 행만 대상이다.
   * 다른 행을 고른 채 고르지 않은 행을 우클릭하면 false(메뉴를 열지 않는다).
   */
  beginContext(row: ErpRow): boolean {
    this.endContext()
    if (row.isSelected) return true
    if (this.selectionRows().some(r => r.isSelected)) return false
    this.contextRow = row
    return true
  }

  /**
   * 고른 행 없이 우클릭한 대상만 ERP에 잠시 선택돼 있는지. ERP 작업은 실제 선택만 읽으므로 피할 수 없다.
   * 이때 화면에는 선택한 행이 없는 것으로 보인다.
   */
  contextOnly(): boolean {
    const key = this.isOrderList ? "uniq" : this.skuProduct ? "prod_no" : this.productQuery ? "ol_shop_no" : ""
    return !!this.contextRow && onlySelected(this.selectionRows(), this.contextRow, key)
  }

  /** 우클릭 대상의 임시 선택을 푼다. 그사이 선택이 달라졌으면 건드리지 않는다. */
  endContext() {
    const only = this.contextOnly()
    this.contextRow = null
    if (only) this.setAllSelected(false)
  }

  /**
   * 우클릭 메뉴 준비. ERP 자신의 우클릭 처리기를 그대로 돌린다.
   *
   * pa-ui-grid는 ERP 표 캔버스에 `.ui-grid-row-inner` 위임 contextmenu 처리기를 달아 두고,
   * 우클릭하면 그 행을 선택에 **추가**(selectRow)한 뒤 내부 함수 _setContextMenu()로 appScope.contextMenu를 다시 만든다.
   * 이 함수는 밖에서 부를 수 없어서, 숨겨 둔 ERP 표의 왼쪽 고정 영역 캔버스에 임시 행 요소를 넣고 contextmenu를 보낸다.
   * 메뉴 표시 지시자(context-menu)는 본문 캔버스에만 달려 있어서 ERP 메뉴는 뜨지 않는다.
   *
   * 반환: 메뉴 항목. 구조가 달라 준비하지 못하면 null.
   */
  prepareContextMenu(row: ErpRow): ErpMenuEntry[] | null {
    const g = this.grid
    const scope = g.appScope
    let index = Number(row.entity._uiGridData?.uiGridRowIndex)
    if (g.rows[index] !== row) index = g.rows.indexOf(row)
    if (index < 0) return null

    const canvases = Array.from(this.gridEl.querySelectorAll<HTMLElement>(".ui-grid-canvas"))
    const host = canvases.find((c) => !c.hasAttribute("context-menu") && c.parentElement?.firstElementChild === c)
    if (!host) return null

    const marker: unknown[] = []
    this.apply(() => {
      scope.contextMenu = marker
      const fake = document.createElement("div")
      fake.className = "ui-grid-row-inner"
      fake.setAttribute("row-index", String(index))
      fake.style.display = "none"
      const cell = document.createElement("div")
      cell.className = "ui-grid-cell"
      const inner = document.createElement("span")
      cell.appendChild(inner)
      fake.appendChild(cell)
      host.appendChild(fake)
      try {
        inner.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: -9999, clientY: -9999 }))
      } finally {
        fake.remove()
      }
    })
    // 처리기가 돌지 않았다면(구조 변경) 표시하지 않는다.
    if (scope.contextMenu === marker || !Array.isArray(scope.contextMenu)) return null
    return this.convertMenu(scope.contextMenu)
  }

  private convertMenu(options: Any[]): ErpMenuEntry[] {
    const out: ErpMenuEntry[] = []
    const scope = this.grid.appScope
    const call = (fn: Any, fallback: boolean) => {
      try {
        return typeof fn === "function" ? !!fn.call(scope) : fallback
      } catch {
        return fallback
      }
    }
    const runner = (fn: Any, text: string) => (event: Event) =>
      this.apply(() => fn.call(scope, scope, event, undefined, text))

    for (const o of options) {
      if (o === null) {
        out.push({ kind: "separator" })
      } else if (Array.isArray(o)) {
        // [글자, 하위 메뉴 배열] 또는 [글자, 클릭 함수, 사용 가능 함수]
        const text = typeof o[0] === "function" ? String(o[0].call(scope)) : String(o[0] ?? "")
        if (Array.isArray(o[1])) {
          const children = this.convertMenu(o[1])
          if (children.length) out.push({ kind: "sub", text, children })
        } else if (typeof o[1] === "function") {
          out.push({ kind: "item", text, enabled: call(o[2], true), run: runner(o[1], text) })
        }
      } else if (o && typeof o === "object") {
        if (!call(o.visible ?? o.displayed, true)) continue
        let text = typeof o.text === "function" ? String(o.text.call(scope)) : (o.text ?? "")
        let tooltip: string | undefined
        if (typeof o.html === "string") {
          const nodes = parseTemplate(o.html)
          if (hasClass(nodes, "divider")) out.push({ kind: "separator" })
          text = labelOf(nodes) || text
          tooltip = tooltipOf(nodes)
          if (hasClass(nodes, "dropdown-header")) {
            out.push({ kind: "label", text })
            continue
          }
        }
        if (Array.isArray(o.children)) {
          const children = this.convertMenu(o.children)
          if (children.length) out.push({ kind: "sub", text, children })
          continue
        }
        if (typeof o.click !== "function") continue
        out.push({ kind: "item", text, tooltip, enabled: call(o.enabled, true), run: runner(o.click, text) })
      }
    }
    // 앞뒤·연달은 구분선 정리
    return out.filter((e, i, a) => e.kind !== "separator" || (i > 0 && i < a.length - 1 && a[i - 1].kind !== "separator"))
  }

  // ---- 상세 패널용 읽기 ---------------------------------------------------

  /** 열 정의(표에서 숨긴 열 포함)를 셀 렌더러가 쓰는 모양으로. 열 정의가 없는 값(to_zipcd 등)은 원래 값 그대로 보인다. */
  fieldColumn(key: string): ErpColumn {
    const c = this.findColumn(key)
    const def = c?.colDef ?? {}
    return {
      key,
      title: c?.displayName ?? def.displayName ?? key,
      width: 0,
      pinned: false,
      sortable: false,
      resizable: false,
      movable: false,
      minWidth: 0,
      maxWidth: 0,
      sort: null,
      align: "left",
      cellFilter: typeof def.cellFilter === "string" && def.cellFilter ? def.cellFilter : null,
    }
  }

  /** 이 행의 셀 템플릿에 있는 ng-click 식 중 pattern에 맞는 첫 식(예: showDetail, leftTabAction(2)). */
  findAction(row: ErpRow, pattern: RegExp): string | null {
    const t = row.entity._uiGridData?.uiGridColTemplates
    if (!t) return null
    for (const html of Object.values(t)) {
      for (const m of String(html ?? "").matchAll(/ng-click="([^"]+)"/g)) {
        const expr = m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
        if (pattern.test(expr)) return expr
      }
    }
    return null
  }

  /**
   * 주문 메모 목록. 왼쪽 「메모」 탭과 같은 ERP 서비스(memoModel.list → POST /app/memos/list)를 쓴다.
   * 인증·주소는 ERP가 처리한다. 읽기만 한다.
   */
  loadLogs(code: MemoCode, number: unknown, solution: unknown) {
    return loadErpLogs(this.service("logHistorySVC"), code, number, solution)
  }

  loadMemos(uniq: unknown, code: MemoCode = "uniq"): Promise<ErpMemo[]> {
    return loadErpMemos(this.injector,uniq,code)
  }

  // ---- 쇼핑몰 상품 및 SKU상품 정보 수정 -------------------------------------

  productContext(): ProductContext | null {
    const sku = this.skuProduct
    if (!sku && !this.productQuery) return null
    const page = this.grid.appScope.$parent
    const info = this.service("userInfo")
    const permission = info?.permission?.[sku ? "stock" : "online"]
    const user = info?.user
    if (!user?.sol_no || !user.user_m_no || permission?.use_yn !== true || !Number.isInteger(page?.tabIndex)) return null
    const account = user.sol_no + ":" + user.user_m_no
    if (sku) {
      const method = this.service("productModel")?.changeProdInfo
      if (permission.roles?.editStock !== true || typeof page.modifyProdModal !== "function" ||
          !page.grid?.options?.externalRequestOptions?.requestUrl?.endsWith("/app/stock/base/list") ||
          typeof method !== "function" || !String(method).includes("/app/stock/base-batch") || !String(method).includes("PATCH")) return null
      return { sku, account, tab: page.tabIndex, stock: undefined, prices: this.canSeePrice() }
    }
    if (permission.roles?.editProd !== true ||
        typeof page.isSingleProd !== "boolean" || typeof page.isGlobalProd !== "boolean" ||
        !page.grid?.options?.externalRequestOptions?.requestUrl?.endsWith("/app/product/online/list") ||
        typeof page.editProds !== "function") return null
    const method = this.service("onlineProductModel")?.editBatch
    if (typeof method !== "function" || !String(method).includes("/app/product/online/batch") ||
        !String(method).includes("PATCH")) return null
    return { account, tab: page.tabIndex, single: page.isSingleProd, global: page.isGlobalProd, prices: this.canSeePrice(),
      stock: this.service("$rootScope")?.user_profile?.sol_stock }
  }

  productEditScope = () => {
    const ctx = this.productContext()
    return ctx ? JSON.stringify([ctx.account, ctx.tab, ctx.sku, ctx.single, ctx.global, ctx.prices]) : null
  }

  async saveProductDrafts(drafts: ProductDrafts) {
    const scope = this.productEditScope()
    const current = () => {
      const ctx = this.productContext()
      const rows = this.grid.options.data
      const solution = this.service("userInfo")?.user?.sol_no
      if (!ctx || scope !== this.productEditScope() || !this.stillAttached() || this.gridEl.closest(".ng-hide, [hidden]") ||
          this.grid.appScope.gridDataLoading || !Array.isArray(rows) ||
          !solution || rows.some(e => e.sol_no !== solution))
        throw new Error("현재 상품 목록과 권한을 확인할 수 없습니다.")
      return { rows, ctx }
    }
    return saveProducts(drafts, {
      current,
      reload: async () => {
        const before = current().rows
        await this.reloadAndWait()
        if (before === current().rows) throw new Error("새 상품 목록을 확인할 수 없습니다.")
      },
      send: payload => this.sendProduct(payload, () => current().ctx),
    })
  }

  private sendProduct(payload: Record<string, unknown>, context: () => ProductContext) {
    return new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("저장 응답이 없습니다. 반영 여부를 확인하세요.")), 30000)
      this.apply(() => {
        try {
          const ctx = context()
          const done = (status: string, response: Any) => {
            window.clearTimeout(timer)
            if (status === "success" && (ctx.sku || response?.data?.results === "success")) resolve()
            else reject(new Error("플레이오토에서 저장 성공을 확인하지 못했습니다."))
          }
          if (ctx.sku) this.service("productModel").changeProdInfo(payload, done)
          else this.service("onlineProductModel").editBatch(payload, done)
        } catch (error) {
          window.clearTimeout(timer)
          reject(error)
        }
      })
    })
  }

  /** 가격 일괄 조정 대상으로 고른 행. 접히거나 숨은 행도 선택돼 있으면 포함한다. */
  priceSelection() {
    return priceSelection(this.businessRows().filter(r => r.isSelected).map(r => r.entity))
  }

  /** 표의 탭·검색과 관계없이 쇼핑몰 상품을 조회하고 판매가를 저장하는 통로. */
  priceIO(): PriceIO {
    const context = () => this.stillAttached() ? this.productContext() : null
    return {
      context,
      wait: () => new Promise(resolve => window.setTimeout(resolve, 430)),
      list: async query => {
        const model = this.service("onlineProductModel")
        if (!context() || !String(model?.onlineProductList).includes("/app/product/online/list")) throw new Error("상품 조회를 지원하지 않는 화면입니다.")
        let timer: number | undefined
        try {
          const response = await Promise.race([model.onlineProductList(query), new Promise((_, reject) => {
            timer = window.setTimeout(() => reject(new Error()), 30000)
          })]).catch(() => { throw new Error("상품 조회에 실패했습니다. 다시 시도해 주세요.") })
          return response?.data
        } finally {
          window.clearTimeout(timer)
        }
      },
      send: payload => this.sendProduct(payload, () => {
        const ctx = context()
        if (!ctx) throw new Error("현재 계정과 가격 수정 권한을 확인할 수 없습니다.")
        return ctx
      }),
    }
  }

  // ---- 주문 정보 저장·메모 쓰기 ------------------------------------------------

  memoAccount() {
    const info = this.service("userInfo")
    const user = info?.user
    return info?.permission?.order?.use_yn === true ? memoMember(user)?.account ?? "" : ""
  }

  memoOrders(account: string) {
    if (!account || this.memoAccount() !== account || !this.isOrderList || !this.stillAttached() ||
        this.grid.appScope.gridDataLoading || this.isEditMode()) return []
    const current = new Set(this.grid.options.data)
    return this.businessRows().map(r => r.entity).filter(e =>
      current.has(e) && String(e.sol_no) === account.split(":")[0] && /^[1-9]\d*$/.test(String(e.uniq)))
  }

  protected containsRow(row: ErpRow) { return this.grid.rows.includes(row) }

  private relatedAccess(row: ErpRow, kind: RelatedKind) {
    const info = this.service("userInfo")
    const permission = info?.permission?.[kind === "order" ? "order" : "online"]
    if (!this.stillAttached() || !this.containsRow(row) || !info?.user?.sol_no ||
        permission?.use_yn !== true || (row.entity.sol_no && row.entity.sol_no !== info.user.sol_no))
      throw new Error("조회 권한과 현재 계정을 확인해 주세요.")
    return info.user.sol_no + ":" + info.user.user_m_no
  }

  async related(row: ErpRow, kind: RelatedKind, extended: boolean) {
    const owner = this.relatedAccess(row, kind)
    const query = relatedQuery(row.entity, kind, extended)
    if (!query.search_word || !row.entity.shop_id || !row.entity.shop_cd)
      throw new Error("연결할 쇼핑몰 계정이나 번호가 없습니다.")
    const request = kind === "order"
      ? this.service("shipmentModel")?.list?.(query)
      : this.service("onlineProductModel")?.onlineProductList?.(query)
    let timer: number | undefined
    try {
      const response = await Promise.race([request, new Promise((_, reject) => {
        timer = window.setTimeout(() => reject(new Error()), 15000)
      })]).catch(() => { throw new Error("조회에 실패했습니다. 다시 시도해 주세요.") })
      const data = response?.data
      if (owner !== this.relatedAccess(row, kind) || !Array.isArray(data?.results))
        throw new Error("조회 결과를 확인할 수 없습니다.")
      return { rows: relatedRows(row.entity, kind, data.results), partial: Number(data.recordsFiltered) > query.length }
    } finally {
      window.clearTimeout(timer)
    }
  }

  openRelated(row: ErpRow, kind: RelatedKind) {
    this.relatedAccess(row, kind)
    const e = row.entity
    if (kind === "order") {
      this.apply(() => this.grid.appScope.goAnotherMenu(e.shop_ord_no, e.pa_shop_cd || e.shop_cd))
    } else {
      this.apply(() => this.service("commonSVC").goOnlineProductFromOrder(e.shop_sale_no, e.shop_cd, e.pa_shop_cd))
    }
  }

  async productContentDetail(no: number) {
    if (!Number.isSafeInteger(no) || no <= 0) throw Error("템플릿 번호 없음")
    const { data } = await this.service("onlineProductModel").addcontentDetail({no})
    if (Number(data?.addcontent_no) !== no) throw Error("템플릿 조회 실패")
    return data as Record<string, unknown>
  }

  private service(name: string): Any {
    try {
      return this.injector.get(name)
    } catch {
      return null
    }
  }

  /**
   * 표에서 고친 값을 ERP 저장 함수로 보낼 수 있는지. 못 보내면 이유.
   * ERP 「주문 정보 저장」이 쓰는 shipmentModel.updateOrder(PATCH /app/order/list-info)가
   * 지금 우리가 아는 모양(주소·상세주소·연락처·상품명·옵션명을 보내는 함수)인지 함수 본문으로 확인한다.
   * 모양이 바뀌었으면 잘못 저장하지 않도록 편집을 끈다.
   */
  orderEditUnsupported(): string | null {
    if (!this.isOrderList) return "주문 목록에서 수정할 수 있습니다."
    const scope = this.grid.appScope
    const native = scope[this.wrapper.getAttribute("parent") || "grid"] ?? scope.$parent?.grid
    if (!native?.options?.externalRequestOptions?.requestUrl?.endsWith("/app/order/list"))
      return "주문 정보를 다시 확인할 수 없는 목록입니다."
    const info = this.service("userInfo")
    if (!info?.user?.sol_no || !info.user.user_m_no || info.permission?.order?.use_yn !== true ||
        info.permission.order.roles?.editColumn !== true) return "주문 정보 수정 권한을 확인해 주세요."
    const fn = this.service("shipmentModel")?.updateOrder
    if (typeof fn !== "function") return "ERP 저장 함수(updateOrder)를 찾지 못했습니다."
    const src = String(fn)
    const need = ["/app/order/list-info", "editedList", "shop_sale_name", "shop_opt_name", "ship_msg", "to_name", "to_htel", "to_tel", "to_zipcd", "to_addr1", "to_addr2"]
    const miss = need.filter((k) => !src.includes(k))
    if (miss.length) return `ERP 저장 함수 모양이 달라졌습니다(${miss.join(", ")}).`
    return null
  }

  /** ERP 「주문 정보 수정」의 돋보기와 같은 주소 조회. 원본 검색 창은 띄우지 않는다. */
  async searchAddress(keyword: string, page: number): Promise<AddressPage> {
    return findAddresses(this.injector, keyword, page)
  }

  protected editRows(): Record<string, unknown>[] { return this.grid.options.data }

  /** ERP 「주문 정보 저장」과 같은 호출. editedList는 PAYLOAD_KEYS 모양. */
  saveOrderEdits(editedList: Record<string, unknown>[]): Promise<void> {
    const why = this.orderEditUnsupported()
    if (why) return Promise.reject(new Error(why))
    if (this.isEditMode()) return Promise.reject(new Error("ERP 「주문 정보 수정」 중에는 저장하지 않습니다."))
    const solution = this.service("userInfo")?.user?.sol_no
    const rows = this.editRows()
    if (!this.stillAttached() || this.gridEl.closest(".ng-hide, [hidden]") || this.grid.appScope.gridDataLoading ||
        !Array.isArray(rows) || editedList.some(item => {
          const found = rows.filter(e => String(e.uniq) === String(item.uniq))
          return found.length !== 1 || found[0].sol_no !== solution || found[0].ord_status !== item.ord_status
        })) return Promise.reject(new Error("현재 목록에서 같은 주문을 확인할 수 없습니다."))
    const model = this.service("shipmentModel")
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("응답이 없습니다.")), 30000)
      this.apply(() =>
        model.updateOrder({ editedList }, (state: unknown, data: Any) => {
          window.clearTimeout(timer)
          if (state === "success") return resolve()
          const msg = data?.data?.messages?.[0] ?? data?.messages?.[0] ?? data?.data?.error ?? data?.error
          reject(new Error(typeof msg === "string" && msg ? msg : "주문 정보 수정에 실패했습니다."))
        }),
      )
    })
  }

  /** 저장을 끝낸 뒤 정리한다. */
  finishEdit() {}

  /** 지금 검색 조건 그대로 ERP가 목록을 다시 불러오게 한다(ERP 저장 후와 같음). */
  reloadData() {
    const methods = this.grid.appScope.$parent?.grid?.methods
    this.apply(() => methods?.reloadData?.())
  }

  /**
   * 목록을 다시 불러오고, 새 목록이 들어올 때까지 기다린다(읽기만 한다).
   * 끝난 표시: 불러오는 중(gridDataLoading)이 아니고, 그 사이 불러오는 중이었거나 데이터 배열이 바뀌었다.
   * 둘 다 보이지 않으면 새 값인지 알 수 없으므로 시간이 지나면 실패한다(저장은 확인하지 못한 것으로 다룬다).
   */
  reloadAndWait(timeoutMs = 20000): Promise<void> {
    const methods = this.grid.appScope.$parent?.grid?.methods
    if (typeof methods?.reloadData !== "function") return Promise.reject(new Error("ERP 목록 다시 불러오기 함수를 찾지 못했습니다."))
    const before = this.grid.options.data
    const loading = () => !!this.grid.appScope.gridDataLoading
    return new Promise((resolve, reject) => {
      const start = Date.now()
      let sawLoading = false
      const tick = () => {
        if (loading()) sawLoading = true
        else if (sawLoading || this.grid.options.data !== before) return resolve()
        if (Date.now() - start > timeoutMs) return reject(new Error("목록을 다시 불러오는 데 너무 오래 걸립니다."))
        window.setTimeout(tick, 100)
      }
      try {
        this.apply(() => methods.reloadData())
      } catch (e) {
        return reject(e)
      }
      if (loading()) sawLoading = true
      window.setTimeout(tick, 100)
    })
  }

  /** 지금 ERP가 불러 둔 이 페이지의 주문(uniq → ERP 값). 표 행이 아니라 데이터 배열에서 읽어 막 불러온 값을 쓴다. */
  orderEntities(): Map<string, Record<string, unknown>> {
    const rows = this.editRows()
    const data: Any[] = Array.isArray(rows) ? rows : []
    return new Map(data.filter((e) => e && e.uniq != null).map((e) => [String(e.uniq), e as Record<string, unknown>]))
  }

  /**
   * 주문 메모 등록. 왼쪽 「메모」 탭과 같은 호출(memoModel.add → POST /app/memos)이고,
   * 등록 후 ERP처럼 그 주문의 메모 버튼 상태(memo_yn=1, memo_complete_yn=0)를 갱신한다.
   * 글은 HTML로 저장되므로(ERP는 줄바꿈을 <br>로 바꿔 보냄) 꺾쇠 등을 이스케이프한다.
   */
  memoActions(m: ErpMemo) {
    return memoActions(m, this.service("userInfo")?.user, this.service("$rootScope")?.user_profile?.user_id)
  }

  async changeMemo(code:MemoCode, uniq:unknown, original:ErpMemo, change:MemoChange, active:()=>boolean) {
    const model = this.service("memoModel")
    const {rows,m,status} = await changeErpMemo(model,original,change,
      ()=>this.loadMemos(uniq,code),memo=>this.memoActions(memo),()=>active() && this.stillAttached())
    if (change.type === "edit" || !this.stillAttached()) return
    const remaining = rows.filter(item=>item.no !== m.no)
    const scope = this.grid.appScope
    this.apply(()=>{
      if (change.type === "delete" && !remaining.length) scope.setMemoBtnActive?.(code,uniq,true)
      else scope.setMemoCompleteActive?.(code,uniq,
        (change.type === "toggle" && status === "등록") || remaining.some(item=>item.status !== "완료"))
    })
  }

  async addMemo(uniq: unknown, text: string, code: MemoCode = "uniq"): Promise<void> {
    const target = memoTarget(uniq, code)
    const model = this.service("memoModel")
    if (typeof model?.add !== "function") throw new Error("ERP 메모 함수(memoModel.add)를 찾지 못했습니다.")
    const content = memoContent(text)
    let res: Any
    try {
      res = await model.add({ content, ...target })
    } catch (e: Any) {
      throw new Error(e?.data?.error ?? e?.data?.messages?.[0] ?? "메모 등록에 실패했습니다.")
    }
    if (res && res.status && res.status !== 200) throw new Error("메모 등록에 실패했습니다.")
    const scope = this.grid.appScope
    this.apply(() => {
      try {
        scope.setMemoBtnActive?.(code, uniq)
        scope.setMemoCompleteActive?.(code, uniq, true)
      } catch {
        /* 표에 없는 주문이면 버튼 갱신은 건너뛴다 */
      }
    })
  }

  setAllSelected(selected: boolean) {
    if (selected) {
      const records = this.businessRows()
      // 제목까지 선택하는 ui-grid의 전체 선택은 실제 업무 행만 있는 경우에 사용한다.
      if (records.length !== this.grid.rows.length) return this.selectRows(records)
    }
    this.apply(() => {
      if (selected) this.grid.api.selection.selectAllRows()
      else this.grid.api.selection.clearSelectedRows()
    })
  }

  private findColumn(key: string): Any {
    return this.grid.columns.find((c: Any) => !c.isRowHeader && (c.field ?? c.name) === key)
  }

  useDefaultOrderSort(report?: (message: string) => void) {
    if (!this.isOrderList || this.releaseOrderSort || typeof this.grid.getColumnSorting !== "function") return

    const scope = this.grid.appScope
    // pa-ui-grid는 parent 속성으로 국내/해외 요청 설정을 구분한다.
    const parent = this.wrapper.getAttribute("parent")
    const native = scope[parent || "grid"]
    const methods = native?.methods
    const request = native?.options?.externalRequestOptions
    const reloadData = methods?.reloadData
    const requestWillAction = request?.requestWillAction
    const orderListApi = request?.requestUrl?.endsWith("/app/order/list")
    const columns = DEFAULT_ORDER_SORT.map((key) => this.findColumn(key))
    // 일부 화면은 헤더의 다중 선택을 막지만 같은 주문 목록 API가 두 시각을 정렬한다.
    if (typeof reloadData !== "function" || typeof requestWillAction !== "function" ||
        (this.grid.options.suppressMultiSort && !orderListApi) ||
        columns.some((col) => !col || col.colDef?.enableSorting === false)) return

    const getSorted = (): Any[] => this.grid.getColumnSorting()
    const isDefault = (sorted: Any[]) => sorted.length === columns.length &&
      columns.every((col, priority) => sorted[priority] === col && col.sort?.direction === "desc")

    const setDefault = () => {
      const sorted = getSorted()
      if (isDefault(sorted)) return
      for (const col of sorted) col.sort = {}
      columns.forEach((col, priority) => { col.sort = { direction: "desc", priority } })
    }

    const reloadWithDefault = function (this: Any, ...args: unknown[]) {
      setDefault()
      return reloadData.apply(this, args)
    }

    // ERP는 저장된 표 상태를 되돌린 뒤 첫 조회를 보낸다. 그 전에 붙었으면 그 조회에 기본 정렬과 기간을 넣어 한 번만 조회한다.
    // 물류배송 등 일부 화면은 보낸 조건을 국내/해외로 나누지 않고 pageData에 바로 둔다.
    const pageData = scope.$parent?.pageData
    const sentQuery = this.orderQuery ?? (pageData && "orderby" in pageData ? pageData : undefined)
    // 일부 화면은 요청을 만들기 전에 국내·해외 각각에 빈 객체를 먼저 배정한다.
    let beforeFirst = scope.gridDataLoading === true && (!sentQuery || !Object.keys(sentQuery).length)
    // 저장된 열 표시가 서버에 보낸 정렬과 다를 수 있다. 같은 요청을 다시 보내지 않고 표시만 맞춘다.
    const reloadNow = !beforeFirst && !isDefaultOrderSort(sentQuery?.orderby)
    if (!beforeFirst && !reloadNow) setDefault()
    // 이미 나간 조회를 기본 정렬로 다시 할 때도 그 조회에 기간을 함께 넣어 머리말이 또 조회하지 않게 한다.
    const first = beforeFirst || reloadNow ? awaitOrderQuery(this.wrapper.closest("[ui-view]"), scope.$root) : null

    const applyRequestSort = function (this: Any, data: Any) {
      if (beforeFirst) {
        beforeFirst = false
        setDefault()
        first?.sending()
        report?.("첫 조회에 기본 조건 적용")
      }
      // ERP의 sortChanged가 다중 정렬에 쓰는 형식이다. 페이지 이동도 같은 서버 정렬을 사용한다.
      if (!isDefault(getSorted())) return requestWillAction.call(this, data)
      data.orderby = DEFAULT_ORDER_SORT.map((key) => ({ key, sort: "desc" }))
      // 페이지 경계에서 합포장이 갈라지지 않도록 ERP의 묶음 단위 조회 설정을 유지한다.
      return requestWillAction.call(this, data)
    }

    request.requestWillAction = applyRequestSort
    methods.reloadData = reloadWithDefault
    const releaseDialog = this.bindOrderSortDialog(getSorted)
    // 첫 조회가 이미 나가 있었으면 위 함수를 거치지 않고 끝난다. 그때는 기본 정렬로 다시 조회한다.
    const offLoading = beforeFirst ? scope.$watch("gridDataLoading", (loading: boolean) => {
      if (loading) return
      offLoading?.()
      if (!beforeFirst) return
      beforeFirst = false
      first?.sending()
      report?.("첫 조회 완료 후 기본 조건 재조회")
      methods.reloadData(undefined, true, true)
    }) as () => void : undefined
    this.releaseOrderSort = () => {
      offLoading?.()
      first?.cancel()
      releaseDialog()
      if (methods.reloadData === reloadWithDefault) methods.reloadData = reloadData
      if (request.requestWillAction === applyRequestSort) request.requestWillAction = requestWillAction
    }
    if (reloadNow) {
      report?.("기본 정렬 재조회")
      first?.sending()
      this.apply(() => methods.reloadData(undefined, true, true))
    }
  }

  private bindOrderSortDialog(getSorted: () => Any[]): () => void {
    const scope = this.grid.appScope
    const gridId = this.wrapper.id
    let attached = true
    const unlisten = scope.$on("commonSVC:modalOpened", (_event: unknown, { ctrl, modal }: Any) => {
      if (ctrl !== "OrderMultiSort") return
      modal.rendered.then(() => {
        if (!attached || !this.wrapper.isConnected) return
        const root = scope.$root
        let dialog = root.$$childTail
        while (dialog && (!Object.hasOwn(dialog, "gridOrderDatas") || dialog.data?.grid_id !== gridId)) {
          dialog = dialog.$$prevSibling
        }
        if (!dialog || typeof dialog.changeTitle !== "function") return

        // ERP 창은 저장된 표 설정을 읽으므로, 창을 열 때 현재 목록의 정렬을 가져온다.
        const initial = getSorted().map((col) => ({ key: col.name, sort: col.sort.direction }))
        dialog.gridOrderDatas = initial.map((row) => ({ ...row }))
        dialog.changeCheck = () => {
          const draft = dialog.gridOrderDatas
          return draft.length !== initial.length ||
            initial.some((row, i) => draft[i].key !== row.key || draft[i].sort !== row.sort)
        }
        const changeTitle = dialog.changeTitle
        dialog.changeTitle = (index: number) => {
          changeTitle.call(dialog, index)
          const row = dialog.gridOrderDatas[index]
          if (row.key) dialog.gridOrderDatas = [row]
        }
        dialog.resetSort = () => {
          dialog.gridOrderDatas = DEFAULT_ORDER_SORT.map((key) => ({ key, sort: "desc" }))
        }

        const resetButton = Array.from(document.querySelectorAll('[ng-click="resetSort()"]')).at(-1)
        const help = resetButton?.closest(".modal-content")?.querySelectorAll("li") ?? []
        for (const item of help) {
          for (const node of item.childNodes) {
            if (node.nodeType === Node.TEXT_NODE && node.nodeValue?.includes("(기본값:")) {
              node.nodeValue = node.nodeValue.replace(/\(기본값:[^)]*\)/, "(기본값: 묶음별 최근 수집 시각 최신순 → 같은 시각이면 주문 시각 최신순)")
            }
          }
        }
      })
    })
    return () => {
      attached = false
      unlisten()
    }
  }

  /** 헤더 클릭과 같은 정렬 순환. ERP가 sortChanged를 받아 서버에서 다시 불러온다. */
  sort(key: string) {
    const col = this.findColumn(key)
    if (!col) return
    this.apply(() => this.grid.sortColumn(col, false))
  }

  /**
   * 열 폭 변경. ui-grid 헤더 경계를 끌었을 때와 같은 일을 한다:
   * width 갱신 → 캔버스 갱신 → columnSizeChanged. ERP가 이 이벤트를 받아 표 설정을 저장한다.
   */
  resizeColumn(key: string, width: number) {
    const col = this.findColumn(key)
    if (!col || col.colDef?.enableColumnResizing === false) return
    const def = col.colDef ?? {}
    const min = Math.max(Number(def.minWidth) || 0, Number(this.grid.options.minimumColumnSize) || 30)
    const max = Number(def.maxWidth) || 2000
    const w = Math.round(Math.min(max, Math.max(min, width)))
    const before = typeof col.width === "number" ? col.width : Number(col.drawnWidth) || w
    const delta = w - before
    if (!delta) return
    this.apply(() => {
      col.width = w
      col.hasCustomWidth = true
      this.grid.refreshCanvas?.(true)
      this.grid.api.colResizable.raise.columnSizeChanged(def, delta)
    })
  }

  /**
   * 열 순서 변경. ui-grid의 moveColumn(원래 위치, 새 위치)을 쓴다. 위치는 숨긴 열·행머리 열을 뺀 순번이다.
   * ui-grid가 columnPositionChanged를 올리고 ERP가 받아 표 설정을 저장한다.
   * side: 대상 열의 앞(before)·뒤(after) 중 어디에 놓을지.
   */
  moveColumn(fromKey: string, toKey: string, side: "before" | "after") {
    const movable = this.grid.columns.filter((c: Any) => !c.isRowHeader && c.colDef?.visible !== false)
    const keyOf = (c: Any) => c.field ?? c.name
    const from = movable.findIndex((c: Any) => keyOf(c) === fromKey)
    let to = movable.findIndex((c: Any) => keyOf(c) === toKey)
    if (from < 0 || to < 0) return
    if (side === "after") to++
    if (from < to) to--
    if (to === from) return
    this.apply(() => this.grid.api.colMovable.moveColumn(from, to))
  }

  seek(page: number) {
    this.apply(() => this.grid.api.pagination.seek(page))
  }

  setPageSize(size: number) {
    this.apply(() => {
      this.grid.options.paginationPageSize = size
      this.grid.api.pagination.seek(1)
    })
  }
}
