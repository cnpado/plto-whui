/* SKU상품 매칭 창에 처음 찾을 말. 상품은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"
import { prefillSkuSearch, rememberSkuRow } from "./sku-search"

function open(row: Record<string, unknown>, model: unknown = "DEMO100", tabActive = "productGrid") {
  const product: any = { data: { model }, prodProductSearch: () => "열림" }
  rememberSkuRow(product)
  assert.equal(product.prodProductSearch(1, [{}, row]), "열림")
  const runs: (() => void)[] = []
  const searches: string[] = []
  const did = (r: any) => r.results
  const picker: any = {
    tabActive, searchDo: () => searches.push(picker.productGrid.searchForm.search_word),
    productGrid: { searchForm: { search_key: "all", search_word: "" }, options: { externalRequestOptions: { requestDidAction: did } } },
  }
  prefillSkuSearch(picker, product, (run) => runs.push(run))
  return { product, picker, form: picker.productGrid.searchForm, request: picker.productGrid.options.externalRequestOptions, did, runs, searches }
}

test("줄에 적은 SKU코드가 먼저이고, 이미 연결했거나 비어 있으면 모델명으로 찾는다", () => {
  assert.deepEqual(open({ sku_cd: " DEMO-1 " }).form, { search_key: "sku_cd", search_word: "DEMO-1" })
  assert.deepEqual(open({ sku_cd: "DEMO-1", prod_no: 3 }).form, { search_key: "prod_name", search_word: "DEMO100" })
  assert.deepEqual(open({}).form, { search_key: "prod_name", search_word: "DEMO100" })
})

test("찾을 말이 없거나 다른 탭, 다른 화면에서 열면 플토 그대로 둔다", () => {
  const same = { search_key: "all", search_word: "" }
  assert.deepEqual(open({}, null).form, same)
  assert.deepEqual(open({}, "DEMO100", "parentProductGrid").form, same)
  const { picker } = open({}, null)
  prefillSkuSearch(picker, undefined)
  prefillSkuSearch(picker, { data: { model: "DEMO100" } })
  assert.deepEqual(picker.productGrid.searchForm, same)
})

test("모델명으로 찾은 것이 없으면 전체 목록으로 한 번만 되돌린다", () => {
  const none = open({})
  assert.deepEqual(none.request.requestDidAction({ recordsTotal: 0, results: [] }), [])
  assert.equal(none.request.requestDidAction, none.did)
  none.runs.forEach((run) => run())
  assert.deepEqual(none.searches, [""])
  assert.equal(none.form.search_key, "all")
  const found = open({})
  found.request.requestDidAction({ recordsTotal: 2, results: [1, 2] })
  assert.equal(found.runs.length, 0)
  // 적은 코드가 없을 때는 빈 결과를 그대로 보여 잘못 적은 것을 알린다.
  const code = open({ sku_cd: "DEMO-9" })
  code.request.requestDidAction({ recordsTotal: 0, results: [] })
  assert.equal(code.runs.length, 0)
})
