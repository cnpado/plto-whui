import assert from "node:assert/strict"
import { test } from "node:test"
import { countShops } from "./shop-counts"

const accounts = [{ value: "A|one" }, { value: "A|two" }, { value: "B|", searchId: "B|direct" }]

test("두 번째 페이지에서 열어도 쇼핑몰만 해제하고 전체 주문과 계정별 건수를 조회한다", async () => {
  const query = {
    start: 500, length: 500, shop_cd: "A", shop_id: "A|one", multi_shop_id: ["A|one"],
    multi_type: "shop", multi_search_word: [{ code: "A", id: "one" }],
    sdate: "2026-12-01", status: ["신규주문"], search_word: "키보드",
  }
  const totals = new Map([["", 650], ["A|one", 500], ["A|two", 150], ["B|direct", 0]])
  const result = await countShops(query, accounts, async params => {
    assert.equal(params.start, 0)
    assert.equal(params.length, 1)
    assert.equal(params.multi_search_word, "")
    assert.equal(params.multi_shop_id, "")
    assert.equal(params.sdate, query.sdate)
    assert.deepEqual(params.status, query.status)
    assert.equal(params.search_word, query.search_word)
    return totals.get(String(params.shop_id))!
  }, new AbortController().signal, () => {})
  assert.equal(result.rows, 650)
  assert.deepEqual(result.byValue, new Map([["A|one", 500], ["A|two", 150], ["B|", 0]]))
  assert.equal(query.start, 500)
  assert.equal(query.multi_search_word.length, 1)
})

test("다른 상세검색을 보존하고 전체가 0건이면 계정 조회를 생략한다", async () => {
  const query = { multi_type: "sku_cd", multi_search_word: ["a", "b"] }
  const result = await countShops(query, accounts, async params => {
    assert.equal(params.shop_cd, "")
    assert.equal(params.multi_type, query.multi_type)
    assert.deepEqual(params.multi_search_word, query.multi_search_word)
    return 0
  }, new AbortController().signal, () => {})
  assert.deepEqual([...result.byValue.values()], [0, 0, 0])
})

test("조건 변경으로 취소하면 이전 계정 집계를 표시하지 않는다", async () => {
  const controller = new AbortController()
  await assert.rejects(countShops({}, accounts, async () => {
    controller.abort()
    return 650
  }, controller.signal, () => { throw new Error("만료된 결과") }), /AbortError/)
})
