import assert from "node:assert/strict"
import { test } from "node:test"
import { groupOrders, latestOrderGroups, visibleOrders, expandableBundles, otherProducts } from "./bundle-products"

const main = { uniq: 1, bundle_no: 33, shop_sale_name: "MK295", sale_cnt: 1 }
const cover = { ...main, uniq: 2, shop_sale_name: "키스킨", sale_cnt: 2 }
const results = [main, cover]
const visible = new Set(["1"])

test("합포장 미표시 상품의 이름과 수량만 반환", () => {
  assert.deepEqual(otherProducts({ results }, "33", visible), [{ name: "키스킨", qty: "2" }])
  assert.deepEqual(otherProducts({ results }, "33", new Set(["1", "2"])), [])
})

test("다른 묶음, 잘린 결과, 기준 주문 누락은 실패 처리", async () => {
  for (const response of [{ results: [main, { ...cover, bundle_no: 99 }] }, { results, recordsTotalCount: 3 }, { results: [cover] }, null]) {
    await assert.rejects(Promise.resolve().then(() => otherProducts(response, "33", visible)))
  }
})

test("한 행만 남은 합포장에만 펼치기를 제공한다", () => {
  const row = (bundle_no: number | string, multi_bundle_yn = 1) => ({ entity: { bundle_no, multi_bundle_yn } })
  assert.deepEqual(expandableBundles([row(33), row(33), row(33)]), ["", "", ""])
  assert.deepEqual(expandableBundles([row(33), row(44), row("33"), row(55, 0), row("")]), ["", "44", "", "", ""])
  assert.deepEqual(expandableBundles([row(33)]), ["33"])
  for (const none of [0, "0", " 0 ", " "]) assert.deepEqual(expandableBundles([row(none)]), [""])
})

test("합포장은 기본으로 펼치고 접어도 원본 순서와 선택을 바꾸지 않는다", () => {
  const rows = [main, { ...main, bundle_no: 55 }, cover, { ...main, bundle_no: 0 }, { ...main, bundle_no: 0 }]
    .map((entity, i) => ({entity, isSelected:i === 2}))
  const { ordered } = groupOrders(rows)
  assert.deepEqual(visibleOrders(ordered, new Set(["33"])), [rows[0], rows[1], rows[3], rows[4]])
  assert.deepEqual(visibleOrders(ordered, new Set()), [rows[0], rows[2], rows[1], rows[3], rows[4]])
  assert.equal(rows[2].isSelected, true)
})

test("최신순은 두 행이 사이에 있어도 가장 최근 수집 위치에 합포장을 모은다", () => {
  const rows = [33, 44, 55, 33].map((bundle_no, i) => ({
    entity: { bundle_no, wdate: "2026-01-01 10:00:0" + (4 - i) }, isSelected: i === 3,
  }))
  const { ordered } = latestOrderGroups(rows)
  const view = (collapsed: string[]) => visibleOrders(ordered, new Set(collapsed))
  assert.deepEqual(view([]), [rows[0], rows[3], rows[1], rows[2]])
  assert.deepEqual(view(["33"]), rows.slice(0, 3))
  assert.equal(view([])[1], rows[3])
  assert.equal(rows[3].isSelected, true)
})

test("묶음 안의 최신 행이 뒤에 내려와도 수집 시각, 주문 시각 순으로 대표 행과 묶음 순서를 정한다", () => {
  const row = (bundle_no: number | string, wdate: string, ord_time: string) => ({ entity: { bundle_no, wdate, ord_time } })
  const old = row(33, "09:00", "08:00")
  const newer = row("33", "10:00", "08:30")
  const other = row(44, "10:00", "08:10")
  const first = row(55, "10:00", "08:40")
  const rows = [old, newer, other, first]
  assert.deepEqual(latestOrderGroups(rows).ordered, [[first], [newer, old], [other]])
  assert.deepEqual(rows, [old, newer, other, first])
})

test("검색 일치 행은 묶음 안에서만 먼저 보이고 검색 해제 시 원래 순서로 돌아간다", () => {
  const rows = [cover, { ...main, bundle_no: 44 }, main, { ...main, shop_sale_name: "MK295 블랙" }].map(entity => ({entity}))
  const view = (word: string, key = "", exact = false) => groupOrders(rows, word, key, exact).ordered.flat()
  assert.deepEqual(view("mk295"), [rows[2], rows[3], rows[0], rows[1]])
  assert.deepEqual(view("MK295", "shop_sale_name", true), [rows[2], rows[0], rows[3], rows[1]])
  assert.deepEqual(view("MK295", "to_name"), view(""))
  assert.deepEqual(view(""), [rows[0], rows[2], rows[3], rows[1]])
})
