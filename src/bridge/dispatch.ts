import { bundleKey } from "@/lib/order-bundle"
import { workTabKey } from "./erp-shell"
import { dispatchOrders } from "./shipment-orders"
export { dispatchOrders }
import { ErpGrid, type ErpRow, type ErpSnapshot, type ErpMenuEntry } from "./erp-grid"
import { bundleMates } from "./bundle-products"
import { notify } from "@/lib/ask"
import { isDispatchOrder, stages } from "@/lib/dispatch-job"

// 원본 표의 열·정렬·검색·서식을 그대로 쓰고 템플릿 결과의 페이지와 선택은 별도로 관리한다.
export class DispatchGrid extends ErpGrid {
  private templates = new Map<string, (row: ErpRow["entity"]) => unknown>()
  private cache = new WeakMap<ErpRow, Map<string,string | null>>()
  private page = 1
  private size: number
  private records: ErpRow[]
  private verified?: Awaited<ReturnType<typeof dispatchOrders>>
  private lifetime = new AbortController()
  constructor(source: ErpGrid, rows: ErpRow["entity"][], private loading: boolean, selected:string[] = [],
    private edits?: { account:string; publish:(rows:Awaited<ReturnType<typeof dispatchOrders>>, selected:string[])=>void },
    failure?: ErpGrid["failure"]) {
    super(...DispatchGrid.bindings(source))
    const scope = DispatchGrid.bindings(source)[2].appScope
    const columns = scope[source.wrapper.getAttribute?.("parent") || "domestic"]?.options?.columns ?? []
    for (const c of columns) {
      if (typeof c.template === "function" && c.key !== "widget" && !String(c.template).includes("prodList["))
        this.templates.set(c.key, c.template.bind(c))
    }
    this.isOrderList = true
    this.failure = failure
    this.size = source.snapshot().pageSize || 100
    const ids = new Set(selected)
    this.records = rows.map(entity => ({ uid:String(entity.uniq), entity, isSelected:ids.has(String(entity.uniq)) }))
  }
  get resultData() { return this.records }
  templateButton(row:ErpRow,key:string,label:string) {
    if (key!=="widget") return super.templateButton(row,key,label)
    const find = () => super.snapshot().rows.find(r=>String(r.entity.uniq)===String(row.entity.uniq) &&
      r.entity.sol_no===row.entity.sol_no && r.entity.bundle_no===row.entity.bundle_no && r.entity.ord_status===row.entity.ord_status)
    const native = find()
    const button = native && super.templateButton(native,key,label)
    if (!button) return null
    return { disabled:button.disabled, click:(event:Event)=>{
      if (this.lifetime.signal.aborted || !this.containsRow(row) || find()!==native || !this.edits ||
        this.edits.account!==workTabKey() || super.snapshot().loading) return
      const current = super.templateButton(native,key,label)
      if (current && !current.disabled) current.click(event)
    }}
  }
  // 추가 페이지에는 ui-grid가 만든 HTML이 없다. 전체 주문 조회의 동일한 열 함수를 보이는 칸에만 적용한다.
  cellTemplate(row: ErpRow, key:string) {
    const native = super.cellTemplate(row,key)
    if (native !== null) return native
    const template = this.templates.get(key)
    if (!template) return null
    let cache = this.cache.get(row)
    if (!cache) this.cache.set(row,cache = new Map())
    if (cache.has(key)) return cache.get(key) ?? null
    let html: string | null = null
    try {
      const value = template({...row.entity})
      if (value != null) html = String(value)
    } catch { /* 열 함수가 현재 ERP 페이지에 의존하면 원본 필드 표시 */ }
    cache.set(key,html)
    return html
  }
  templateShopCounts(options: {value:string}[]) {
    const byValue = new Map(options.map(o => [o.value, 0]))
    for (const {entity} of this.records) {
      const key = String(entity.shop_cd) + "|" + String(entity.shop_id ?? "")
      byValue.set(key, (byValue.get(key) ?? 0) + 1)
    }
    return { byValue, rows: this.records.length }
  }
  snapshot(): ErpSnapshot {
    const native = super.snapshot()
    const start = (this.page - 1) * this.size
    const rows = this.records.slice(start, start + this.size)
    const selectedCount = this.records.filter(r => r.isSelected).length
    return {
      ...native, rows, selectedCount, hiddenSelected: selectedCount - rows.filter(r => r.isSelected).length,
      totalItems: this.records.length, pageSize: this.size, page: this.page,
      totalPages: Math.ceil(this.records.length / this.size), loading: this.loading,
      columns: [{ key:"dispatch_templates", title:"출고 탭", width:180, pinned:false,
        resizable:true, movable:true, minWidth:88, maxWidth:640, sortable:false, sort:null,
        align:"left", cellFilter:null }, ...native.columns],
    }
  }
  selectedIds() { return this.records.filter(r => r.isSelected).map(r => String(r.entity.uniq)) }
  selectedEntities() { return this.records.filter(r => r.isSelected).map(r => r.entity) }
  excelFields() {
    const scope = DispatchGrid.bindings(this)[2].appScope.$parent
    if (!this.stillAttached() || !scope?.excelFieldList || !scope.grid?.methods?.getColumnsVisible) return null
    return { excelFieldList:scope.excelFieldList, visibleTable:scope.grid.methods.getColumnsVisible() }
  }
  seek(page: number) { this.page = page; this.schedule() }
  setPageSize(size: number) { this.size = size; this.seek(1) }
  protected selectionRows() { return this.records }
  // 묶음이 페이지 경계에서 갈라져도 일부만 처리되지 않도록 모든 페이지에서 찾는다.
  bundleRows(row: ErpRow) { return bundleMates(this.records, row) }
  toggleBundle(row: ErpRow) {
    const targets = this.bundleRows(row)
    const selected = !targets.every(r => r.isSelected)
    targets.forEach(r => { r.isSelected = selected })
    this.schedule()
  }
  toggleRow(row: ErpRow) { row.isSelected = !row.isSelected; this.schedule() }
  selectRows(rows: ErpRow[]) { rows.forEach(r => { r.isSelected = true }); this.schedule() }
  selectOnly(row: ErpRow) { this.setAllSelected(false); this.selectRows([row]) }
  setAllSelected(on: boolean) { this.records.forEach(r => { r.isSelected = on }); this.schedule() }
  protected containsRow(row:ErpRow) { return this.records.includes(row) }
  attach() {
    if (this.lifetime.signal.aborted) this.lifetime = new AbortController()
  }
  detach() {
    this.lifetime.abort()
    super.detach()
  }
  // 저장 전후 모두 같은 통합 검색으로 재조회한다. 원본 표의 현재 페이지와 행 번호가 다르다.
  async reloadAndWait() {
    this.verified = undefined
    const query = this.orderQuery
    if (!query || !this.edits) throw Error("통합 주문 조회 조건을 확인할 수 없습니다.")
    const {signal} = this.lifetime
    const rows = await dispatchOrders(this.edits.account,{...query,status:[...stages]},signal)
    signal.throwIfAborted()
    this.verified = rows.filter(isDispatchOrder)
  }
  protected editRows() {
    const visible = new Set(this.snapshot().rows.map(r=>String(r.entity.uniq)))
    return (this.verified ?? []).filter(r=>visible.has(r.id)).map(r=>r.entity)
  }
  async saveOrderEdits(list:Record<string,unknown>[]) {
    this.lifetime.signal.throwIfAborted()
    if (!this.edits || this.edits.account!==workTabKey()) throw Error("로그인 계정이 변경되었습니다.")
    const rows = this.orderEntities()
    const contact = ["to_name","to_zipcd","to_addr1","to_addr2","to_tel","to_htel"]
    for (const item of list) {
      const old = rows.get(String(item.uniq))
      const bundle = bundleKey(old?.bundle_no)
      if (!old || !bundle || !contact.some(k=>old[k]!==item[k])) continue
      if (this.verified?.some(r=>bundleKey(r.bundle)===bundle &&
        !contact.every(k=>old[k]===item[k] || r.entity[k]===item[k] || list.some(v=>String(v.uniq)===r.id && v[k]===item[k]))))
        throw Error("같은 묶음의 이름, 주소, 연락처를 함께 수정해야 합니다. 전체에서 묶음을 확인하세요.")
    }
    await super.saveOrderEdits(list)
  }
  finishEdit() {
    if (this.verified && !this.lifetime.signal.aborted) this.edits?.publish(this.verified,this.selectedIds())
    this.verified = undefined
  }
  prepareContextMenu(row:ErpRow):ErpMenuEntry[] | null {
    if (!this.containsRow(row) || this.loading) return null
    this.selectRows([row])
    const before = super.snapshot()
    const selected = new Map(this.selectedEntities().map(e=>[String(e.uniq),e]))
    const native = before.rows.filter(({entity:r})=>{
      const e = selected.get(String(r.uniq))
      return e && e.sol_no===r.sol_no && e.bundle_no===r.bundle_no && e.ord_status===r.ord_status
    })
    const target = native.find(r=>String(r.entity.uniq)===String(row.entity.uniq))
    if (!target || before.loading || native.length!==selected.size || before.hiddenSelected ||
      new Set(native.map(r=>String(r.entity.uniq))).size!==selected.size) return null
    const original = before.rows.filter(r=>r.isSelected)
    const selectNative = () => {
      super.selectOnly(target)
      super.selectRows(native)
    }
    const matches = () => {
      const current = super.snapshot()
      return !this.lifetime.signal.aborted && !current.loading && !current.hiddenSelected &&
        current.selectedCount===native.length && native.every(r=>current.rows.includes(r) && r.isSelected)
    }
    // 메뉴 조회만으로 원본 표의 선택을 바꾸지 않는다.
    let menu:ErpMenuEntry[] | null
    try {
      selectNative()
      if (!matches()) return null
      menu = super.prepareContextMenu(target)
      if (!menu || !matches()) return null
    } finally {
      super.setAllSelected(false)
      super.selectRows(original)
    }
    const run = (action:(event:Event)=>void,event:Event) => {
      const current = super.snapshot()
      const ids = this.selectedIds()
      if (!this.lifetime.signal.aborted && !current.loading && this.edits?.account===workTabKey() &&
        ids.length===selected.size && ids.every(id=>selected.has(id)) &&
        native.every(r=>current.rows.includes(r) && selected.get(String(r.entity.uniq))?.ord_status===r.entity.ord_status)) {
        selectNative()
        if (matches()) return action(event)
      }
      notify("주문 선택이 달라졌습니다","다시 선택하세요.")
    }
    function guard(entry:ErpMenuEntry):ErpMenuEntry {
      if (entry.kind==="sub") return {...entry,children:entry.children.map(guard)}
      if (entry.kind!=="item") return entry
      return {...entry,run:event=>run(entry.run,event)}
    }
    return menu.map(guard)
  }
}
