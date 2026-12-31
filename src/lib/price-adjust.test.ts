import { test } from "node:test"
import assert from "node:assert/strict"
import { adjustmentPlan, outsideAdjustments, needsPriceCheck, priceDraftChanged, adjustPrice, defaultRounding, parseRate } from "./price-adjust"

test("옥션은 10원 올림, 지마켓은 10원 내림으로 할인율을 역산한다", () => {
  assert.equal(adjustPrice(10000, 700, "raise", defaultRounding("A001")), 10760)
  assert.equal(adjustPrice(10000, 700, "raise", defaultRounding("A006")), 10750)
  // 나누어떨어지면 올림도 내림도 값을 더 움직이지 않는다.
  for (const rounding of ["up", "down"] as const) {
    assert.equal(adjustPrice(9000, 1000, "raise", rounding), 10000)
    assert.equal(adjustPrice(27900, 700, "raise", rounding), 30000)
  }
})

test("10원 단위 가격은 인상한 뒤 같은 할인율로 인하하면 원래 값으로 돌아온다", () => {
  for (const rounding of ["up", "down"] as const)
    for (const rate of [1, 333, 700, 1250, 5000, 9999])
      for (let price = 10; price < 3_000_000; price += 7310)
        assert.equal(adjustPrice(adjustPrice(price, rate, "raise", rounding), rate, "lower", rounding), price)
})

test("할인율은 0보다 크고 100보다 작은 소수 둘째 자리까지만 받는다", () => {
  assert.equal(parseRate(" 7 "), 700)
  assert.equal(parseRate("12.35"), 1235)
  for (const text of ["", "0", "0.00", "100", "-5", "7.123", "7%", "1e1"]) assert.equal(parseRate(text), null)
})

test("조정 조건이나 선택을 바꾼 경우에만 닫기 전에 묻는다", () => {
  const before = new Set(["a", "b"])
  const draft = (ids: string[], text = "") => priceDraftChanged(before, new Map(ids.map(id => [id, {}])), text, "raise", false, { A006: "down" })
  assert.equal(draft(["b", "a"]), false)
  assert.equal(draft(["b", "a"], "7."), true)
  assert.equal(draft(["c", "a"]), true)
  assert.equal(draft([]), true)
  assert.equal(priceDraftChanged(new Set(), new Map(), "", "raise", true, {}), true)
  assert.equal(priceDraftChanged(new Set(), new Map(), "", "raise", false, { A006: "up" }), true)
})

test("끝수로 0원이 된 상품은 일괄 저장과 확인 건수에서 함께 뺀다", () => {
  const rows = [{code:"A001", price:27900}, {code:"A006", price:27900}]
  const result = adjustmentPlan(rows, p => adjustPrice(p.price, 9999, "lower", defaultRounding(p.code)))
  assert.deepEqual(result.items, [{product: rows[1], price:10}])
  assert.equal(result.zero, 1)
  assert.equal(result.unchanged, 0)
  assert.equal(result.warnings, 1)
  assert(needsPriceCheck(27900, 0)) // 표에서 0원을 직접 입력하면 확인이 필요하다.
})

test("끝수 때문에 변동이 없는 경우와 할인율을 입력하지 않은 경우를 구분한다", () => {
  const rows = [{price:10000}, {price:20000}]
  assert.deepEqual(adjustmentPlan(rows, p => adjustPrice(p.price, 1, "raise", "down")),
    {items:[], zero:0, unchanged:2, warnings:0})
  assert.deepEqual(adjustmentPlan(rows, () => null), {items:[], zero:0, unchanged:0, warnings:0})
  assert.deepEqual(adjustmentPlan(rows, () => 0), {items:[], zero:2, unchanged:0, warnings:0})
})

test("일괄 조정에서 실제 전송할 가격만 50% 기준으로 센다", () => {
  const rows = [0,10000,5001,5000,14999,15000].map(next => ({price:10000, next}))
  const plan = adjustmentPlan(rows, p => p.next)
  assert.equal(plan.warnings, 2)
  assert.deepEqual(plan.items.map(i => i.price), [5001,5000,14999,15000])
  assert.equal(plan.zero + plan.unchanged + plan.items.length, rows.length)
})

test("검색 결과에 없는 저장 대상은 마스터가 아닌 쇼핑몰 상품별로 세고 제외한 가격은 빼 둔다", () => {
  const rows = [12000, 9000, 0, 10000].map((next, index) => ({ product: 1, id: String(index), price: 10000, next }))
  const { items } = adjustmentPlan(rows, p => p.next)
  assert.equal(outsideAdjustments(items, []), 2)
  assert.equal(outsideAdjustments(items, [{ id: "1" }]), 1)
  assert.equal(outsideAdjustments(items, [rows[0], rows[1]]), 0)
  assert.equal(outsideAdjustments([], rows), 0)
})
