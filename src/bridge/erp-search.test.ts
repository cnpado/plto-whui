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
  const view = { querySelector: () => null, querySelectorAll: () => [] }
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

test("메모 이동과 SKU상품 관리의 검색 조건을 유지한다", () => {
  const memo = fixture()
  memo.search.keepPeriod()
  for (const f of [memo, fixture("main.prod_product_list")]) {
    f.search.initializePeriod()
    assert.equal(f.form.search_key, "name")
    assert.deepEqual(f.queries, [])
  }
})
