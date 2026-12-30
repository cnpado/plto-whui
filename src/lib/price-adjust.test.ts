import { test } from "node:test"
import assert from "node:assert/strict"
import { priceDraftChanged, adjustPrice, defaultRounding, parseRate } from "./price-adjust"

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
