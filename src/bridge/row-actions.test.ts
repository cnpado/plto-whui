import { test } from "node:test"
import assert from "node:assert/strict"
import { actionInfo, changesStatus, rowActionNeed } from "./row-actions"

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
  assert.deepEqual(actionInfo("쇼핑몰 상품(단일) 추가"), { kind: "create", need: "required" })
  assert.equal(actionInfo("처음 보는 버튼"), null)
})

test("상태를 바꾸는 작업", () => {
  assert.equal(changesStatus("상품전송"), true)
  assert.equal(changesStatus("주문보류"), true)
  assert.equal(changesStatus("상품동기화"), false)
  assert.equal(changesStatus("부분수정"), false)
})

test("재고·원장·작업 화면의 버튼은 선택 처리에 두고, 재고 일괄 수정은 선택 없이 엑셀에 둔다", () => {
  for (const label of ["입고", "출고", "판매불가", "재고이동"]) assert.deepEqual(actionInfo(label), { kind: "stock", need: "required" })
  for (const label of ["세트 삭제", "배송처복사", "매입처 삭제", "템플릿 복사", "작업 삭제", "매칭수정", "사유 수정"]) assert.equal(actionInfo(label)?.kind, "edit")
  assert.deepEqual(actionInfo("재고 일괄 수정"), { kind: "file", need: "none" })
})
