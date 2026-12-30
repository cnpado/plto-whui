import { test } from "node:test"
import assert from "node:assert/strict"
import { ErpSearch } from "./erp-search"

test("같은 시점에 머리말과 유형 탭이 읽는 검색 상태는 공유하고 다음 갱신에는 다시 읽는다", async () => {
  const view = { querySelectorAll: () => [], getAttribute: () => "main.work" }
  const lc = { querySelector: () => null, querySelectorAll: () => [] }
  const form = { search_word: "기존" }
  const search: ErpSearch = Object.assign(Object.create(ErpSearch.prototype), { view, lc, iso: { searchForm: form } })
  const first = search.snapshot()
  assert.equal(search.snapshot(), first)
  await Promise.resolve()
  form.search_word = "변경"
  assert.equal(search.snapshot().form.search_word, "변경")
})

test("연속된 검색바 감시는 마지막 조건만 읽고 분리한 뒤에는 예약된 검사도 건너뛴다", async () => {
  let watch = () => {}
  let reads = 0
  const iso = {
    searchForm: { search_word: "" },
    $watch(fn: () => void) { watch = fn; return () => {} },
  }
  const view = { querySelector: () => null, querySelectorAll: () => [], getAttribute: () => "main.work" }
  const lc = { querySelectorAll: () => { reads++; return [] } }
  const search: ErpSearch = Reflect.construct(ErpSearch, [view, lc, iso, {}])
  watch()
  iso.searchForm.search_word = "상품"
  watch()
  watch()
  await Promise.resolve()
  assert.equal(reads, 1)
  assert.equal(search.getVersion(), 1)
  watch()
  await Promise.resolve()
  assert.equal(search.getVersion(), 1)
  iso.searchForm.search_word = "상품명"
  watch()
  await Promise.resolve()
  assert.equal(search.getVersion(), 2)
  watch()
  search.detach()
  await Promise.resolve()
  assert.equal(reads, 3)
})

function fixture(state = "main.online_product_list") {
  const form = { selectDate: "WEEK", search_key: "name", date_type: "wdate" }
  const items = [{ label: "전체", value: "any" }]
  const queries: string[] = []
  const iso = {
    searchForm: form, searchData: { search_key_items: items },
    $apply: (fn: () => void) => fn(),
    searchDo: () => queries.push(form.selectDate + "/" + form.search_key),
    $$childHead: {
      date_change: (key: string) => { form.selectDate = key },
      resetDo: () => Object.assign(form, { selectDate: "WEEK", search_key: "name" }),
    },
  }
  const search: ErpSearch = Object.assign(Object.create(ErpSearch.prototype), {
    view: { getAttribute: () => state }, lc: { isConnected: true }, iso, $root: {},
  })
  return { search, form, items, queries }
}

test("쇼핑몰 상품은 검색 항목이 준비되면 전체 기간과 전체 항목을 한 번 적용하고 초기화 때 복원한다", () => {
  const previous = globalThis.window
  Object.assign(globalThis, { window: { setTimeout: (fn: () => void) => fn() } })
  try {
    const { search, form, items, queries } = fixture()
    const all = items.pop()!
    search.initializePeriod()
    items.push(all)
    search.initializePeriod()
    assert.equal(form.date_type, "wdate")
    form.search_key = "code"
    search.initializePeriod()
    assert.equal(form.search_key, "code")
    search.reset()
    assert.deepEqual(queries, ["ALL/any", "ALL/any"])
  } finally {
    if (previous) globalThis.window = previous
    else Reflect.deleteProperty(globalThis, "window")
  }
})

test("기간이 이미 전체면 항목만 바꿔 조회한다", () => {
  const { search, form, queries } = fixture()
  form.selectDate = "ALL"
  search.initializePeriod()
  assert.deepEqual(queries, ["ALL/any"])
})

test("쇼핑몰 상품은 대기 없이 조회하고 검색은 1페이지로, 새로고침은 보던 페이지로 간다", () => {
  const calls = (state: string) => {
    const sent: unknown[][] = []
    const search: ErpSearch = Object.assign(Object.create(ErpSearch.prototype), {
      view: { getAttribute: () => state }, $root: {},
      iso: { $apply: (fn: () => void) => fn(), searchDo: (...args: unknown[]) => sent.push(args) },
    })
    search.search()
    search.reload()
    search.reload(true)
    return sent
  }
  assert.deepEqual(calls("main.online_product_list"), [[true, true], [false, true], [false, false]])
  // 인자의 뜻이 다를 수 있는 다른 화면은 그대로 부른다.
  assert.deepEqual(calls("main.prod_product_list"), [[], [], []])
})

test("메모 이동은 조회하지 않고 SKU상품 관리는 검색 항목을 유지한 채 전체 기간으로 연다", () => {
  const previous = globalThis.window
  Object.assign(globalThis, { window: { setTimeout: (fn: () => void) => fn() } })
  try {
    const memo = fixture()
    memo.search.keepPeriod()
    memo.search.initializePeriod()
    assert.equal(memo.form.search_key, "name")
    assert.deepEqual(memo.queries, [])

    const sku = fixture("main.prod_product_list")
    sku.search.initializePeriod()
    assert.equal(sku.form.search_key, "name")
    assert.deepEqual(sku.queries, ["ALL/name"])
  } finally {
    if (previous) globalThis.window = previous
    else Reflect.deleteProperty(globalThis, "window")
  }
})

test("분류를 걸어도 걸기 전 건수를 유지하고 다른 조건이 바뀌면 고른 분류의 건수만 남긴다", () => {
  const list = (a: number, b: number, c: number) => [
    { ol_cate_no: 1, pa_ol_cate_no: null, ol_cate_name: "소모품", accum_cnt: a },
    { ol_cate_no: 2, pa_ol_cate_no: 1, ol_cate_name: "용지", accum_cnt: b },
    { ol_cate_no: 3, pa_ol_cate_no: null, ol_cate_name: "입력장치", accum_cnt: c },
  ]
  const form: Record<string, unknown> = { search_word: "", prod_type: "" }
  const parent = { onlineCateResults: { list: list(5, 5, 7), count: 20 } }
  const sent: unknown[] = []
  const iso = { searchForm: form, $parent: parent, $apply: (fn: () => void) => fn(), searchDo: () => sent.push(form.ol_cate_no) }
  const search: ErpSearch = Object.assign(Object.create(ErpSearch.prototype), {
    view: { getAttribute: () => "main.online_product_list" }, iso, $root: {},
  })
  const totals = () => search.categories()!.categories.map((c) => c.total)
  assert.equal(search.categories()!.total, 20)
  search.setCategory(1)
  assert.deepEqual(sent, [[1, 2]])
  parent.onlineCateResults = { list: list(5, 5, 0), count: 5 }
  assert.deepEqual([search.categories()!.picked, search.categories()!.total, totals()], [1, 20, [5, 5, 7]])
  // 유형 탭은 건수에 영향을 주지 않는다.
  form.prod_type = "master"
  assert.deepEqual(totals(), [5, 5, 7])
  form.search_word = "A4"
  parent.onlineCateResults = { list: list(2, 2, 0), count: 2 }
  assert.deepEqual([search.categories()!.total, totals(), search.categoryName], [undefined, [2, 2, undefined], "소모품"])
  search.setCategory(null)
  assert.equal("ol_cate_no" in form, false)
  // 분류를 푼 직후 아직 남아 있는 좁은 집계는 전체 건수로 쓰지 않는다.
  assert.deepEqual([search.categories()!.total, totals()], [20, [5, 5, 7]])
  parent.onlineCateResults = { list: list(2, 2, 1), count: 4 }
  assert.deepEqual([search.categories()!.total, totals()], [4, [2, 2, 1]])
})

test("고친 분류는 새 조회가 올 때까지 건수와 함께 보이고 걸어 둔 분류의 하위도 맞춘다", () => {
  const row = (id: number, parent: number | null, name: string, n: number) => ({ ol_cate_no: id, pa_ol_cate_no: parent, ol_cate_name: name, accum_cnt: n })
  const form: Record<string, unknown> = {}
  const parent = { onlineCateResults: { list: [row(1, null, "소모품", 5), row(2, 1, "용지", 5)], count: 20 } }
  const iso = { searchForm: form, $parent: parent, $apply: (fn: () => void) => fn(), searchDo: () => {} }
  const search: ErpSearch = Object.assign(Object.create(ErpSearch.prototype), {
    view: { getAttribute: () => "main.online_product_list" }, iso, $root: {}, listeners: new Set(), version: 0,
  })
  const shown = () => search.categories()!.categories.map((c) => c.name + c.total)
  search.setCategory(1)
  search.updateCategories([{ id: 1, parent: null, name: "소모품류" }, { id: 2, parent: 1, name: "용지" }, { id: 3, parent: 1, name: "토너" }])
  assert.deepEqual(shown(), ["소모품류5", "용지5", "토너0"])
  assert.deepEqual(form.ol_cate_no, [1, 2, 3])
  search.setCategory(null)
  parent.onlineCateResults = { list: [row(1, null, "새로 조회", 7)], count: 20 }
  assert.deepEqual(shown(), ["새로 조회7"])
})

test("원장 목록은 전체 기간, 내역 목록은 1주로 연다", () => {
  const previous = globalThis.window
  Object.assign(globalThis, { window: { setTimeout: (fn: () => void) => fn() } })
  try {
    const master = fixture("main.prod_product_list")
    master.search.initializePeriod()
    assert.equal(master.form.selectDate, "ALL")
    assert.equal(master.form.search_key, "name")

    const history = fixture("main.work")
    history.search.initializePeriod()
    assert.equal(history.form.selectDate, "WEEK")
  } finally {
    if (previous) globalThis.window = previous
    else Reflect.deleteProperty(globalThis, "window")
  }
})

test("ERP가 건수를 0으로 줘도 표에 줄이 있으면 표의 건수를 보인다", () => {
  const previous = globalThis.window
  let rows = [{}, {}]
  Object.assign(globalThis, { window: { angular: { element: () => ({ controller: () => ({ grid: { options: { totalItems: rows.length, data: rows } } }) }) } } })
  try {
    const count = () => (Object.assign(Object.create(ErpSearch.prototype), {
      view: { querySelector: () => ({}), querySelectorAll: () => [], getAttribute: () => "main.configs_user" },
      lc: { querySelector: () => null, querySelectorAll: () => [] },
      iso: { searchForm: {}, searchData: { totalCount: 0 } },
    }) as ErpSearch).snapshot().total
    assert.equal(count(), 2)
    rows = []
    assert.equal(count(), 0)
  } finally {
    if (previous) globalThis.window = previous
    else Reflect.deleteProperty(globalThis, "window")
  }
})
