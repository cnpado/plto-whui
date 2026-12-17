import { test } from "node:test"
import assert from "node:assert/strict"
import { saleStatus } from "./sale-status"

test("판매 상태는 중요도별 색조로 나뉜다", () => {
  assert.equal(saleStatus("판매대기")?.tone, "muted")
  assert.equal(saleStatus("판매중지")?.tone, "muted")
  assert.equal(saleStatus("판매중")?.tone, "success")
  assert.equal(saleStatus("수정대기")?.tone, "warning")
  assert.equal(saleStatus("승인대기")?.tone, "muted")
  assert.equal(saleStatus("종료대기")?.tone, "warning")
  assert.equal(saleStatus("일시품절")?.tone, "warning")
  assert.equal(saleStatus("반려")?.tone, "danger")
})

test("띄어쓰기는 무시하고, 전체·모르는 상태는 의미가 없다", () => {
  assert.equal(saleStatus(" 일시 품절 ")?.level, "caution")
  assert.equal(saleStatus("전체"), null)
  assert.equal(saleStatus("신규주문"), null)
})
