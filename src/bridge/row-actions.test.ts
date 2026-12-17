import { test } from "node:test"
import assert from "node:assert/strict"
import { actionInfo, actionResult, rowActionNeed } from "./row-actions"

test("처리 버튼의 행 선택 필요 여부", () => {
  assert.equal(rowActionNeed("주문보류"), "required")
  assert.equal(rowActionNeed("주문보류 해제"), "required")
  assert.equal(rowActionNeed("SKU 전송"), "required")
  assert.equal(rowActionNeed("출고지시"), "optional")
  assert.equal(rowActionNeed("주문확인"), "optional")
  assert.equal(rowActionNeed(" 발주서  발송 "), "optional")
  assert.equal(rowActionNeed("중복의심 주문"), "none")
  assert.equal(rowActionNeed("처음 보는 버튼"), "none")
})

test("작업의 결", () => {
  assert.deepEqual(actionInfo("부분수정"), { kind: "edit", need: "required" })
  assert.deepEqual(actionInfo("주문분할"), { kind: "edit", need: "required" })
  assert.deepEqual(actionInfo("SMS 발송"), { kind: "contact", need: "optional" })
  assert.deepEqual(actionInfo("발주서 발송"), { kind: "purchase", need: "optional" })
  assert.deepEqual(actionInfo("판매중지"), { kind: "send", need: "required" })
  assert.deepEqual(actionInfo("운송장재출력"), { kind: "print", need: "required" })
  assert.deepEqual(actionInfo("판매금액 관리"), { kind: "manage", need: "optional" })
  assert.deepEqual(actionInfo("쇼핑몰상품(일반) 옵션 다운로드"), { kind: "file", need: "optional" })
  assert.deepEqual(actionInfo("쇼핑몰 상품(단일) 추가"), { kind: "edit", need: "required" })
  assert.equal(actionInfo("처음 보는 버튼"), null)
})

test("작업을 마치면 바뀔 상태와 색", () => {
  assert.deepEqual(actionResult("상품전송"), { status: "판매중", tone: "success" })
  assert.deepEqual(actionResult("일시품절"), { status: "일시품절", tone: "danger" })
  assert.deepEqual(actionResult("주문보류"), { status: "주문보류", tone: "warning" })
  assert.equal(actionResult("상품동기화"), null)
  assert.equal(actionResult("부분수정"), null)
})
