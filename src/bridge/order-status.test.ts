import assert from "node:assert/strict"
import { test } from "node:test"
import { needsWork, orderStatus, orderTone } from "./order-status"

const groups = {
  info: ["결제완료", "신규주문", "출고대기", "운송장출력", "반품회수완료", "교환회수완료"],
  danger: ["배송지연", "취소요청", "반품요청", "교환요청", "맞교환요청", "취소지연", "반품지연", "교환지연", "주문재확인", "주문 재확인"],
  warning: ["주문보류", "출고보류", "취소보류", "반품보류", "교환보류"],
  violet: ["출고완료", "배송중", "반품접수", "반품진행", "교환접수", "교환진행"],
  success: ["배송완료", "구매결정", "판매완료"],
  muted: ["취소완료", "반품완료", "교환완료", "맞교환완료", "삭제"],
}

test("주문상태는 할 일에 따라 색이 나뉜다", () => {
  for (const [tone, list] of Object.entries(groups)) for (const s of list) {
    assert.equal(orderTone(s), tone, s)
    assert.equal(orderStatus(s) === null, false, s)
  }
})

test("처리할 일·보류·급한 상태만 건수를 강조한다", () => {
  for (const [tone, list] of Object.entries(groups)) for (const s of list)
    assert.equal(needsWork(orderStatus(s)), ["info", "danger", "warning"].includes(tone), s)
})

test("묶은 이름과 조회 중 문구는 색이 없고, 새로 생긴 상태는 이름으로 알아본다", () => {
  for (const s of ["전체", "클레임", "클레임주문", "상태 조회 중", "상태 확인 불가", "constructor"]) {
    assert.equal(orderStatus(s), null, s)
    assert.equal(orderTone(s), "muted", s)
  }
  assert.equal(orderTone("환불요청"), "danger")
  assert.equal(orderTone("환불보류"), "warning")
})
