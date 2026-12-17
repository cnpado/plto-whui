/**
 * 머리말 처리 버튼(ERP button.pui-order-btn)이 행 선택을 필요로 하는지. 근거: docs/row-actions-2026-12-17.md
 * (각 버튼의 ERP 함수 본문을 읽어 구분했다. 버튼 이름이 같으면 화면이 달라도 같은 함수다.)
 * - required: 선택이 없으면 「선택된 … 없습니다」로 멈춘다. 머리말에서 빼고 선택 처리 메뉴(도구 줄·우클릭)에만 둔다.
 * - optional: 선택이 없으면 조건에 맞는 전체에 동작한다. 머리말과 선택 처리 메뉴 양쪽에 둔다.
 * - none: 선택과 상관없다(목록·설정 창). 머리말에만 둔다. 모르는 버튼도 여기로 둔다.
 */
export type RowActionNeed = "required" | "optional" | "none"

const REQUIRED = [
  "SKU상품매칭", "배송지연전송", "주문보류", "주문보류 해제", "배송일 변경",
  "주문서인쇄", "운송장출력", "운송장재출력", "출고보류", "출고보류 해제", "운송장 전송",
  "상품전송", "부분수정", "판매중지", "일시품절", "재판매", "판매기간변경", "상품동기화",
  "SKU 전송",
]
const OPTIONAL = ["주문확인", "출고지시", "발주서 발송", "출고완료"]

const key = (label: string) => label.replace(/\s+/g, "")
const NEED = new Map<string, RowActionNeed>([
  ...REQUIRED.map((l) => [key(l), "required"] as const),
  ...OPTIONAL.map((l) => [key(l), "optional"] as const),
])

export function rowActionNeed(label: string): RowActionNeed {
  return NEED.get(key(label)) ?? "none"
}
