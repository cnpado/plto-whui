import { test } from "node:test"
import assert from "node:assert/strict"
import { dispatchQuestion, overlapQuestion, revertQuestion } from "./confirmation-questions"

test("보류 해제는 어느 단계로 돌아가는지, 어떤 보류를 해제하는지 구분한다", () => {
  const order = dispatchQuestion("주문보류 해제", 1234)
  const shipping = dispatchQuestion("출고보류 해제", 2)
  assert.equal(order.action, "주문보류 해제")
  assert(/1,234건의 주문보류/.test(order.title))
  assert(/신규주문/.test(order.body ?? ""))
  assert.equal(shipping.action, "출고보류 해제")
  assert(/2건의 출고보류/.test(shipping.title))
  assert(/운송장출력.*출고대기/.test(shipping.body ?? ""))
})

test("겹치는 주문 수와 작업 대상 합계를 구별하고 출고완료와 전송을 따로 묻는다", () => {
  const overlap = overlapQuestion("출고완료", 2450, 31)
  assert(/31건/.test(overlap.title))
  assert(/2,450건/.test(overlap.body ?? ""))
  assert.equal(overlap.action, "출고완료 계속")
  assert(/별도/.test(dispatchQuestion("출고완료", 1).body ?? ""))
  assert(/수정 전송할 수 없/.test(dispatchQuestion("운송장 전송", 7).body ?? ""))
})

test("되돌릴 칸과 대상을 함께 알리고 미확인 주문과 다른 탭 상품은 구분한다", () => {
  const orders = revertQuestion("주문", 3, 2, 1)
  assert.equal(orders.destructive, true)
  assert(/3칸/.test(orders.title))
  assert(/주문 2건.*저장 미확인 1건은 그대로/.test(orders.body ?? ""))
  const products = revertQuestion("상품", 5, 3)
  assert(/지금 탭의 상품 3개/.test(products.body ?? ""))
  assert(!/미확인/.test(products.body ?? ""))
})
