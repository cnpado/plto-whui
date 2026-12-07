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

// AngularJS·ui-grid 객체는 타입이 없어 any로 다룬다. 이 파일 밖으로는 아래 타입만 내보낸다.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

export type Align = "left" | "center" | "right"

export interface ErpColumn {
  key: string
  title: string
  width: number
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
  entity: Record<string, unknown> & {
    _uiGridData?: { uiGridColTemplates?: Record<string, string>; uiGridClass?: string }
  }
  isSelected: boolean
}

export interface ErpSnapshot {
  rows: ErpRow[]
  columns: ErpColumn[]
  selectedCount: number
  page: number
  totalPages: number
  pageSize: number
  pageSizes: number[]
  totalItems: number
  loading: boolean
}

export type AttachResult = { ok: true; grid: ErpGrid } | { ok: false; reason: string }

const REQUIRED_SCREEN_METHODS = ["reloadData", "selectedData", "setSelectedRow", "clearSelectedRows"]

export class ErpGrid {
  private version = 0
  private listeners = new Set<() => void>()
  private unwatch: (() => void) | null = null
  private frame = 0
  private filterCache = new Map<string, (ctx: object) => string>()

  private constructor(
    readonly wrapper: HTMLElement,
    readonly gridEl: HTMLElement,
    private readonly grid: Any,
    private readonly injector: Any,
  ) {}

  /** 구조가 예상과 다르면 붙지 않고 이유를 돌려준다. 이때 새 표는 뜨지 않고 ERP 표가 그대로 보인다. */
  static attach(wrapper: HTMLElement): AttachResult {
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
    if (typeof grid.sortColumn !== "function") return { ok: false, reason: "no-sortColumn" }
    if (typeof grid.api.selection?.toggleRowSelection !== "function") return { ok: false, reason: "no-selection-api" }
    if (typeof grid.api.pagination?.seek !== "function") return { ok: false, reason: "no-pagination-api" }
    if (!grid.options.useExternalPagination || !grid.options.useExternalSorting)
      return { ok: false, reason: "not-external-paging" }

    const appScope = grid.appScope
    if (!appScope || typeof appScope.$eval !== "function") return { ok: false, reason: "no-appScope" }
    const screenGrid = appScope.$parent?.grid
    const missing = REQUIRED_SCREEN_METHODS.filter((m) => typeof screenGrid?.methods?.[m] !== "function")
    if (missing.length) return { ok: false, reason: `pa-ui-grid-methods:${missing.join(",")}` }

    const injector = angular.element(gridEl).injector()
    if (!injector) return { ok: false, reason: "no-injector" }

    return { ok: true, grid: new ErpGrid(wrapper, gridEl, grid, injector) }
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
      if (!this.listeners.size) this.detach()
    }
  }

  getVersion = (): number => this.version

  private schedule() {
    if (this.frame) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      this.version++
      this.listeners.forEach((l) => l())
    })
  }

  detach() {
    this.unwatch?.()
    this.unwatch = null
    if (this.frame) cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  // ---- 읽기 -------------------------------------------------------------

  snapshot(): ErpSnapshot {
    const g = this.grid
    const o = g.options
    const rows: ErpRow[] = g.rows.filter((r: Any) => r.visible !== false)
    return {
      rows,
      columns: this.columns(),
      selectedCount: g.api.selection.getSelectedCount?.() ?? rows.filter((r) => r.isSelected).length,
      page: g.api.pagination.getPage(),
      totalPages: g.api.pagination.getTotalPages(),
      pageSize: o.paginationPageSize,
      pageSizes: Array.isArray(o.paginationPageSizes) ? o.paginationPageSizes : [],
      totalItems: Number(o.totalItems) || 0,
      loading: !!g.appScope.gridDataLoading,
    }
  }

  private columns(): ErpColumn[] {
    const o = this.grid.options
    const canResize = o.enableColumnResizing !== false && typeof this.grid.api.colResizable?.raise?.columnSizeChanged === "function"
    const canMove = o.enableColumnMoving !== false && typeof this.grid.api.colMovable?.moveColumn === "function"
    const minSize = Number(o.minimumColumnSize) || 30
    return this.grid.columns
      .filter((c: Any) => !c.isRowHeader && c.visible !== false)
      .map((c: Any): ErpColumn => {
        const def = c.colDef ?? {}
        const cls = typeof def.cellClass === "string" ? def.cellClass : ""
        // 사용자가 폭을 바꾼 열은 width가 숫자다. '*' 같은 비율 폭이면 ui-grid가 계산한 drawnWidth를 쓴다.
        const width = (typeof c.width === "number" ? c.width : Number(c.drawnWidth)) || Number(def.width) || 120
        const pinned = c.renderContainer === "left"
        return {
          key: c.field ?? c.name,
          title: c.displayName ?? def.displayName ?? c.name,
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
    let fn = this.filterCache.get(col.cellFilter)
    if (!fn) {
      try {
        fn = this.injector.get("$interpolate")(`{{ v | ${col.cellFilter} }}`) as (ctx: object) => string
      } catch {
        fn = (ctx: Any) => (ctx.v == null ? "" : String(ctx.v))
      }
      this.filterCache.set(col.cellFilter, fn)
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

  // ---- 쓰기: 모두 ERP 자신의 API·식을 Angular digest 안에서 실행 ----------------

  private apply(fn: () => void) {
    const scope = this.grid.appScope
    if (scope.$root.$$phase) fn()
    else scope.$apply(fn)
  }

  /** ERP 템플릿 버튼의 ng-click 식을 그대로 실행한다(상세 열기, 메모, 매칭 등). */
  run(expr: string, row: ErpRow, event: Event) {
    this.apply(() => {
      this.grid.appScope.$eval(expr, { row, grid: this.grid, $event: event })
    })
  }

  /** 행 선택 토글. ERP의 rowSelectionChanged 처리(묶음 단위 선택 등)가 그대로 돈다. */
  toggleRow(row: ErpRow) {
    this.apply(() => this.grid.api.selection.toggleRowSelection(row.entity, null))
  }

  setAllSelected(selected: boolean) {
    this.apply(() => {
      if (selected) this.grid.api.selection.selectAllRows()
      else this.grid.api.selection.clearSelectedRows()
    })
  }

  private findColumn(key: string): Any {
    return this.grid.columns.find((c: Any) => !c.isRowHeader && (c.field ?? c.name) === key)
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
