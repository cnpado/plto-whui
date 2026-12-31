import assert from "node:assert/strict"
import { test } from "node:test"
import { orderStatusChip, needsWork, orderStatus, orderTone } from "./order-status"

const groups = {
  warning: ["결제완료", "신규주문", "출고대기", "취소요청", "반품요청", "교환요청", "맞교환요청",
    "반품회수완료", "교환회수완료", "주문재확인", "주문 재확인"],
  success: ["운송장출력", "출고완료", "배송중"],
  info: ["반품접수", "반품진행", "교환접수", "교환진행"],
  danger: ["주문보류", "출고보류", "취소보류", "반품보류", "교환보류", "배송지연", "취소지연", "반품지연", "교환지연"],
  muted: ["배송완료", "구매결정", "판매완료", "취소완료", "반품완료", "교환완료", "맞교환완료", "삭제"],
}

test("주문상태는 시멘틱 컬러를 따른다", () => {
  for (const [tone, list] of Object.entries(groups)) for (const s of list) {
    assert.equal(orderTone(s), tone, s)
    assert.equal(orderStatus(s) === null, false, s)
  }
})

test("대기·주의와 보류·지연 상태만 건수를 강조한다", () => {
  for (const [tone, list] of Object.entries(groups)) for (const s of list)
    assert.equal(needsWork(orderStatus(s)), ["danger", "warning"].includes(tone), s)
})

test("묶은 이름과 조회 중 문구는 색이 없고, 새로 생긴 상태는 이름으로 알아본다", () => {
  for (const s of ["전체", "클레임", "클레임주문", "상태 조회 중", "상태 확인 불가", "constructor"]) {
    assert.equal(orderStatus(s), null, s)
    assert.equal(orderTone(s), "muted", s)
  }
  assert.equal(orderTone("환불지연"), "danger")
  assert.equal(orderTone("환불보류"), "danger")
})

test("일반 주문·출고에 공통인 상태의 건수와 설명", () => {
  for (const label of ["신규주문", "출고대기", "주문보류", "출고보류", "운송장출력", "출고완료"]) {
    const chip = orderStatusChip(label)
    assert.equal(chip.urgent, ["신규주문", "출고대기", "주문보류", "출고보류"].includes(label))
    assert.equal(chip.tone, orderTone(label))
    assert.equal(chip.hint, orderStatus(label)?.meaning)
  }
  assert.deepEqual(orderStatusChip("전체"), { tone: undefined, hint: undefined, urgent: false })
})
