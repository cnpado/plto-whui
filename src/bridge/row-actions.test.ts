import { test } from "node:test"
import assert from "node:assert/strict"
import { rowActionNeed } from "./row-actions"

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
