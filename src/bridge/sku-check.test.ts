/* 마스터상품과 다른 SKU상품을 가려내는지. 상품은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"
import { currentSkus, savedSkus, skuGaps, skuSource } from "./sku-check"

const saved = (code: string, option = "", more = {}) => ({ prod_no: 1, sku_cd: code, prod_name: "예시 " + code, opt_name1: option, ...more })
const row = (code: string, option = "", more = {}) => ({ prod_no: 1, sku_cd: code, prod_name: "예시 " + code, attr1: option, attr1_title: option, ...more })
const single = (...rows: any[]) => ({ data: { opt_type: "옵션없음" }, prodOpt: { matchStockList: rows, options_table: [row("무시")] } })
const combined = (...rows: any[]) => ({ data: { opt_type: "조합형" }, prodOpt: { matchStockList: [row("무시")], options_table: rows } })
const gaps = (scope: any, master: any[]) => skuGaps(currentSkus(scope), savedSkus(master)).map((g) => [g.option, g.code, g.master?.code])

test("옵션 이름이 없거나 달라도 마스터에 없는 SKU면 알린다", () => {
  assert.deepEqual(gaps(single(row("B")), [saved("A", "검정")]), [["", "B", "A"]])
  assert.deepEqual(gaps(combined(row("B", "블랙")), [saved("A", "검정")]), [["블랙", "B", "A"]])
  assert.deepEqual(gaps(single(row("A")), [saved("A", "검정")]), [])
})

test("옵션 이름이 같으면 그 옵션의 SKU와 견주어 서로 바뀐 연결도 찾는다", () => {
  const master = [saved("A", "검정"), saved("B", "흰색")]
  assert.deepEqual(gaps(combined(row("B", "검정"), row("A", "흰색")), master), [["검정", "B", "A"], ["흰색", "A", "B"]])
  // 옵션 일부만 파는 것은 정상이다.
  assert.deepEqual(gaps(combined(row("B", "흰색")), master), [])
  assert.deepEqual(gaps(single(row("B")), master), [])
  // 맞는 것을 하나로 정할 수 없으면 권하지 않는다.
  assert.deepEqual(gaps(single(row("C")), master), [["", "C", undefined]])
})

test("연결하지 않은 줄과 SKU가 없는 마스터는 알리지 않는다", () => {
  assert.deepEqual(gaps(single({ sku_cd: "B" }, {}), [saved("A")]), [])
  assert.deepEqual(gaps(single(row("B")), [{ opt_name1: "검정" }]), [])
})

test("세트상품은 세트 코드로, 로켓그로스는 배송별 SKU로 견준다", () => {
  assert.deepEqual(gaps(single(row("SET-1", "", { set_no: 5, set_cd: "SET-1" })), [saved("부품", "", { set_no: 5, set_cd: "SET-1" })]), [])
  const growth: any = single({ coupang: row("A"), rocket: row("B") })
  assert.deepEqual(gaps(growth, [saved("A")]), [])
  growth.data.checkGrowth = { available: true }
  assert.deepEqual(gaps(growth, [saved("A")]), [["", "B", "A"]])
})

function open(data = {}, results?: any[]) {
  let watch = () => {}
  const asked: string[] = []
  const scope: any = { ...single(row("B")), $watch: (_: unknown, run: () => void) => { watch = run } }
  Object.assign(scope.data, { shop_cd: "DEMO", sale_no: 7, ...data })
  const model = {
    onlineProductList: async (q: any) => { asked.push(q.multi_type + ":" + q.multi_search_word); return { data: { results: results ?? [
      { shop_cd: "DEMO", sale_no: 7, ol_shop_no: 71 }, { shop_cd: "Z000", sale_no: 7, ol_shop_no: 70 }] } } },
    detail: async (_c: string, _i: string, no: number) => { asked.push("detail:" + no); return { data: { results: { ol_shop_no: no, opt_sub_table: [saved("A")] } } } },
  }
  return { scope, asked, digest: () => watch(), source: skuSource(scope, { get: () => model }) }
}
const settle = () => new Promise((done) => setTimeout(done))

test("창을 열면 마스터상품을 한 번 읽고, 다시 연결하면 안내가 사라진다", async () => {
  const { scope, asked, digest, source } = open()
  let told = 0
  source!.subscribe(() => told++)
  source!.subscribe(() => {})
  await settle()
  assert.deepEqual(asked, ["sale_no:7", "detail:70"])
  assert.equal(source!.view()[0].master?.code, "A")
  assert.equal(source!.view(), source!.view())
  scope.prodOpt.matchStockList = [row("A")]
  digest()
  assert.deepEqual(source!.view(), [])
  assert.equal(told, 2)
})

test("마스터상품은 확인하지 않고, 읽지 못하면 조용히 넘어간다", async () => {
  assert.equal(open({ shop_cd: "Z000" }).source, undefined)
  assert.equal(open({ sale_no: null }).source, undefined)
  const { source } = open({}, [])
  source!.subscribe(() => assert.fail())
  await settle()
  assert.deepEqual(source!.view(), [])
})
