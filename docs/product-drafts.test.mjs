import test from "node:test"
import assert from "node:assert/strict"
import { edit, review, saveDemo, validateField } from "./product-drafts.mjs"

function products() {
  return ["마스터", "스마트스토어", "쿠팡"].map((account, i) => ({
    isSelected: i === 2,
    entity: { account, ol_shop_no: 100 + i, sale_no: 1, shop_sale_name: "키보드", sale_price: "40,000",
      cost_price: "25,000", supply_price: "30,000", street_price: "50,000", sale_status: i ? "판매중" : "" },
  }))
}

test("같은 상품 그룹과 체크박스 선택에 관계없이 편집한 행만 저장한다", () => {
  const rows = products()
  let drafts = edit(new Map(), rows[0], "shop_sale_name", "마스터 키보드")
  drafts = edit(drafts, rows[1], "sale_price", "42500")
  drafts = edit(drafts, rows[1], "cost_price", "24,500")
  assert.equal(rows[1].entity.sale_price, "40,000")
  assert.equal(saveDemo(rows, drafts), 2)
  assert.deepEqual(rows.map(r => r.entity.shop_sale_name), ["마스터 키보드", "키보드", "키보드"])
  assert.deepEqual(rows.map(r => r.entity.sale_price), ["40,000", "42,500", "40,000"])
  assert.deepEqual(rows.map(r => r.entity.sale_status), ["", "수정대기", "판매중"])
  assert.equal(rows[1].entity.cost_price, "24,500")
  assert.equal(rows[2].isSelected, true)
})

test("허용 열과 입력값 제한, 원래 값 복원, 급격한 판매가 변경 경고", () => {
  const rows = products()
  for (const text of ["", "a#b", "a|b", "🎁", "가".repeat(101)]) assert.ok(validateField("shop_sale_name", text))
  assert.equal(validateField("shop_sale_name", "가".repeat(100)), null)
  for (const text of ["", "-1", "100.5", "34,50", "1e9"]) assert.ok(validateField("street_price", text))
  assert.ok(validateField("c_sale_cd", "수정"))
  for (const value of ["0", "20000", "60000"]) {
    const drafts = edit(new Map(), rows[1], "sale_price", value)
    assert.equal(review(rows, drafts)[0].changes[0].warning, true)
    assert.equal(edit(drafts, rows[1], "sale_price", "40000").size, 0)
  }
})

test("검토 후 원본이 바뀌면 다른 행도 저장하지 않는다", () => {
  const rows = products()
  let drafts = edit(new Map(), rows[0], "supply_price", "31000")
  drafts = edit(drafts, rows[1], "street_price", "49000")
  rows[1].entity.street_price = "55,000"
  assert.throws(() => saveDemo(rows, drafts), /갱신/)
  assert.equal(rows[0].entity.supply_price, "30,000")
})
