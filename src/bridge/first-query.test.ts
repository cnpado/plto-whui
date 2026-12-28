import { test } from "node:test"
import assert from "node:assert/strict"
import { ErpGrid } from "./erp-grid"
import { ErpSearch } from "./erp-search"

type Col = { field: string; sort: { direction?: string; priority?: number } }
type Data = { orderby: unknown; selectDate?: string; sdate?: string; edate?: string }

/** ERP 표와 검색바의 첫 조회 흐름만 흉내 낸다. erpFirst()는 저장된 정렬을 되돌리고 첫 조회를 보내는 ERP 동작이다. */
function fixture({ loading = true, query = undefined as unknown, flat = false } = {}) {
  const form: Record<string, unknown> = { selectDate: "1YEARS", sdate: "2025-12-24", edate: "2026-12-24" }
  const iso = { el_id: "bar", searchForm: form, searchData: {}, $apply: (fn: () => void) => fn(), searchDo: () => { send() },
    $$childHead: { date_change() {} } }
  const cols: Col[] = ["wdate", "ord_time", "shop_sale_name"].map((field) => ({ field, sort: {} }))
  const sent: Data[] = []
  const watchers: ((v: boolean) => void)[] = []
  const request = { requestUrl: "/app/order/list", requestWillAction: (data: Data) => ({ ...data, ...form }) as Data }
  const send = () => sent.push(request.requestWillAction({ orderby: "shop_sale_name desc" }))
  const native = { options: { externalRequestOptions: request }, methods: { reloadData: send as (...a: unknown[]) => unknown } }
  const $root = { $$childHead: iso, $on: () => () => {} }
  const scope = {
    domestic: native, gridDataLoading: loading, $root, $parent: { pageData: flat ? query : { domestic: query } },
    $on: () => () => {}, $apply: (fn: () => void) => fn(), $evalAsync: (fn: () => void) => fn(),
    $watch: (_: string, fn: (v: boolean) => void) => { watchers.push(fn); fn(scope.gridDataLoading); return () => { watchers.length = 0 } },
  }
  const view = { querySelector: () => ({ id: "bar" }), getAttribute: () => "main.order_shipment_integrated_list" }
  const wrapper = { id: "g", getAttribute: () => "domestic", closest: () => view }
  const sorted = () => cols.filter((c) => c.sort.direction).sort((a, b) => (a.sort.priority ?? 0) - (b.sort.priority ?? 0))
  const make = () => {
    const grid: ErpGrid = Reflect.construct(ErpGrid, [wrapper, wrapper,
      { appScope: scope, columns: cols, options: {}, getColumnSorting: sorted }, { get: () => $root }])
    grid.isOrderList = true
    return grid
  }
  const search: ErpSearch = Object.assign(Object.create(ErpSearch.prototype), { view, iso, $root })
  return {
    make, form, sent, search,
    sortedKeys: () => sorted().map((c) => c.field),
    erpFirst() { cols.forEach((c) => { c.sort = c.field === "shop_sale_name" ? { direction: "desc", priority: 0 } : {} }); send() },
    loaded() { scope.gridDataLoading = false; [...watchers].forEach((w) => w(false)) },
  }
}

const DEFAULT = [{ key: "wdate", sort: "desc" }, { key: "ord_time", sort: "desc" }]

test("첫 조회 전에 붙으면 ERP의 첫 조회 한 번에 기본 정렬과 1주를 넣는다", () => {
  const f = fixture()
  const log: string[] = []
  f.make().useDefaultOrderSort(message => log.push(message))
  assert.equal(f.sent.length, 0)
  f.erpFirst()
  f.loaded()
  assert.equal(f.sent.length, 1)
  assert.deepEqual(f.sent[0].orderby, DEFAULT)
  assert.equal(f.sent[0].selectDate, "WEEK")
  assert.equal((Date.parse(f.sent[0].edate!) - Date.parse(f.sent[0].sdate!)) / 86400000, 7)
  assert.deepEqual(f.sortedKeys(), ["wdate", "ord_time"])
  assert.deepEqual(log, ["첫 조회에 기본 조건 적용"])
})

test("첫 요청이 이미 기본 정렬이면 저장된 머리글만 고치고 같은 요청을 반복하지 않는다", () => {
  for (const loading of [true, false]) {
    for (const flat of [true, false]) {
      const f = fixture({ loading, flat, query: { orderby: DEFAULT } })
      f.form.selectDate = "WEEK"
      f.make().useDefaultOrderSort()
      f.search.initializePeriod()
      f.loaded()
      assert.equal(f.sent.length, 0)
      assert.deepEqual(f.sortedKeys(), ["wdate", "ord_time"])
    }
  }
})

test("정렬이 맞아도 기본 기간이 다르면 1주 조건은 반영한다", () => {
  const previous = globalThis.window
  Object.assign(globalThis, { window: { setTimeout: (fn: () => void) => fn() } })
  try {
    const f = fixture({ query: { orderby: DEFAULT } })
    f.make().useDefaultOrderSort()
    f.search.initializePeriod()
    assert.deepEqual(f.sent.map(d => [d.selectDate, d.orderby]), [["WEEK", DEFAULT]])
  } finally {
    if (previous) globalThis.window = previous
    else Reflect.deleteProperty(globalThis, "window")
  }
})

test("메모에서 이동해 정한 기간은 첫 조회에서도 유지한다", () => {
  const f = fixture()
  f.make().useDefaultOrderSort()
  f.search.keepPeriod()
  Object.assign(f.form, { selectDate: "", sdate: "2026-01-02" })
  f.erpFirst()
  assert.equal(f.sent[0].sdate, "2026-01-02")
  assert.deepEqual(f.sent[0].orderby, DEFAULT)
})

test("국내 조건이 빈 객체로 준비될 때도 ERP의 첫 요청을 기다려 한 번만 조회한다", () => {
  const f = fixture({ query: {} })
  f.make().useDefaultOrderSort()
  assert.equal(f.sent.length, 0)
  f.erpFirst()
  f.loaded()
  assert.deepEqual(f.sent.map(d => [d.selectDate, d.orderby]), [["WEEK", DEFAULT]])
})

test("로딩 중 빈 표만 갱신을 모으고 첫 행·빈 응답·선택 변경은 즉시 구분한다", () => {
  for (const empty of [false, true]) {
    const scope = { gridDataLoading: true }
    const rows: object[] = []
    const grid: ErpGrid = Reflect.construct(ErpGrid, [{}, {}, { appScope: scope, rows }, {}])
    const signals = new Set([grid.getTableVersion()])
    for (let i = 0; i < 10; i++) {
      grid.refreshVersion()
      signals.add(grid.getTableVersion())
    }
    assert.equal(signals.size, 1)
    assert.equal(grid.getVersion(), 10)
    if (!empty) {
      rows.push({})
      assert.equal(grid.getTableVersion(), 10)
    }
    scope.gridDataLoading = false
    grid.refreshVersion()
    assert.equal(grid.getTableVersion(), 11)
    grid.refreshVersion()
    assert.equal(grid.getTableVersion(), 12)
  }
})

test("첫 조회가 이미 나간 뒤 붙으면 기본 정렬로 한 번 다시 조회하고, 정해 둔 기간은 바꾸지 않는다", () => {
  const inFlight = fixture()
  inFlight.make().useDefaultOrderSort()
  inFlight.loaded()
  assert.equal(inFlight.sent.length, 1)
  const done = fixture({ loading: false, query: { orderby: "shop_sale_name desc" } })
  done.search.keepPeriod()
  done.form.selectDate = "1MONTH"
  done.make().useDefaultOrderSort()
  assert.equal(done.sent.length, 1)
  for (const f of [inFlight, done]) assert.deepEqual(f.sent[0].orderby, DEFAULT)
  assert.equal(done.sent[0].selectDate, "1MONTH")
})

test("조회 조건을 국내/해외로 나누지 않는 화면도 이미 보낸 조회를 알아보고 바로 다시 조회한다", () => {
  const sent = fixture({ flat: true, query: { orderby: "shop_sale_name desc" } })
  sent.make().useDefaultOrderSort()
  assert.deepEqual(sent.sent.map((d) => [d.selectDate, d.orderby]), [["WEEK", DEFAULT]])
  const waiting = fixture({ flat: true, query: {} })
  waiting.make().useDefaultOrderSort()
  assert.equal(waiting.sent.length, 0)
})

test("표를 다시 붙여도 사용자가 고른 기간을 바꾸지 않는다", () => {
  const f = fixture()
  f.make().useDefaultOrderSort()
  f.erpFirst()
  f.form.selectDate = "3MONTH"
  f.erpFirst()
  f.make().useDefaultOrderSort()
  f.erpFirst()
  assert.deepEqual(f.sent.map((d) => d.selectDate), ["WEEK", "3MONTH", "3MONTH"])
})

test("머리말이 기본 기간을 먼저 정해도 표의 첫 조회에 넣고 따로 검색하지 않는다", () => {
  const previous = globalThis.window
  const timers: (() => void)[] = []
  Object.assign(globalThis, { window: { setTimeout: (fn: () => void) => timers.push(fn) } })
  try {
    // 표보다 먼저 정한 때, 표가 기다리는 동안 정한 때 모두 한 번만 조회한다.
    for (const headerFirst of [true, false]) {
      const f = fixture()
      if (headerFirst) f.search.initializePeriod()
      f.make().useDefaultOrderSort()
      if (!headerFirst) f.search.initializePeriod()
      timers.splice(0).forEach((fn) => fn())
      f.erpFirst()
      f.search.initializePeriod()
      timers.splice(0).forEach((fn) => fn())
      assert.deepEqual(f.sent.map((d) => d.selectDate), ["WEEK"])
    }
    // ERP 조회가 먼저 나갔으면 정렬과 기간을 한 번에 다시 조회한다.
    for (const headerFirst of [true, false]) {
      const f = fixture({ query: { orderby: "shop_sale_name desc" } })
      if (headerFirst) f.search.initializePeriod()
      f.make().useDefaultOrderSort()
      if (!headerFirst) f.search.initializePeriod()
      timers.splice(0).forEach((fn) => fn())
      assert.deepEqual(f.sent.map((d) => [d.selectDate, d.orderby]), [["WEEK", DEFAULT]])
    }
    // 첫 조회가 끝난 표에서는 머리말이 1주로 다시 조회한다.
    const late = fixture({ loading: false, query: { orderby: DEFAULT } })
    late.search.initializePeriod()
    timers.splice(0).forEach((fn) => fn())
    assert.deepEqual(late.sent.map((d) => d.selectDate), ["WEEK"])
  } finally {
    if (previous) globalThis.window = previous
    else Reflect.deleteProperty(globalThis, "window")
  }
})
