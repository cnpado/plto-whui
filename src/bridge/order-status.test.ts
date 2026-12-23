import assert from "node:assert/strict"
import { test } from "node:test"
import { orderTone } from "./order-status"

test("손이 가야 하는 주문상태만 노랑", () => {
  for (const s of ["주문보류", "출고보류", "배송지연", "취소요청", "반품요청", "교환요청", "맞교환요청", "주문재확인", "주문 재확인"])
    assert.equal(orderTone(s), "warning", s)
})

test("끝난 배송은 초록, 진행 중이거나 정리된 상태는 회색", () => {
  for (const s of ["배송완료", "구매결정", "판매완료"]) assert.equal(orderTone(s), "success", s)
  for (const s of ["결제완료", "신규주문", "출고대기", "운송장출력", "출고완료", "배송중", "취소완료", "반품완료", "상태 조회 중"])
    assert.equal(orderTone(s), "muted", s)
})
