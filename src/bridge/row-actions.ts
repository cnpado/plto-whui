import type { Tone } from "./template"
import { SALE_STATUS } from "./sale-status"

/**
 * ERP 작업(머리말 처리 버튼·표 도구 줄 메뉴 항목)의 결(kind)과 행 선택 필요 여부(need).
 * 근거: docs/row-actions-2026-12-17.md(각 작업의 ERP 함수 본문), 분류와 배치: docs/action-taxonomy-2026-12-17.md.
 * 버튼 이름이 같으면 화면이 달라도 같은 작업으로 본다. 이름은 공백을 빼고 비교한다.
 *
 * need
 * - required: 선택이 없으면 「선택된 … 없습니다」로 멈춘다. 머리말에서 빼고 선택 처리 메뉴(도구 줄·우클릭)에만 둔다.
 * - optional: 선택이 없으면 조건에 맞는 전체에 동작한다. 늘 보이는 자리와 선택 처리 메뉴 양쪽에 둔다.
 * - none: 선택과 상관없다(목록·설정 창). 늘 보이는 자리에만 둔다. 모르는 작업도 여기로 둔다.
 */
export type RowActionNeed = "required" | "optional" | "none"

/**
 * 결. 자리를 정한다.
 * - import 들여오기·맞추기, create 새로 만들기: 머리말 오른쪽 위(ERP가 그 자리에 둔다)
 * - advance 진행시키기, purchase 발주(매입처에 발주서 보내기), send 쇼핑몰로 보내기, print 출력하기, edit 고쳐 쓰기, contact 고객에게 메시지: 선택 처리 메뉴
 * - file 파일 주고받기: 도구 줄 「엑셀 ▾」, manage 규칙·도구 관리: 도구 줄 「관리 ▾」, view 보기: 표 설정 쪽
 */
export type ActionKind = "import" | "create" | "advance" | "purchase" | "send" | "print" | "edit" | "contact" | "file" | "manage" | "view"

export interface ActionInfo {
  kind: ActionKind
  need: RowActionNeed
}

const R = "required", O = "optional", N = "none"

const TABLE: [ActionKind, RowActionNeed, string[]][] = [
  ["advance", O, ["주문확인", "출고지시", "출고완료"]],
  ["advance", R, ["주문보류", "주문보류 해제", "출고보류", "출고보류 해제", "확인 처리(일괄)"]],
  ["send", R, [
    "배송지연전송", "배송일 변경", "운송장 전송", "답변 전송(일괄)",
    "상품전송", "판매중지", "일시품절", "재판매", "판매기간변경", "상품동기화", "연동해제",
    "[스케줄러] 수정반영 예약", "[스케줄러] 판매시작 예약", "SKU 전송",
  ]],
  ["send", O, ["연동수정", "[스케줄러] 예약 취소"]],
  ["print", R, ["주문서인쇄", "운송장출력", "운송장재출력", "바코드 출력"]],
  ["edit", R, [
    "SKU상품매칭", "주문복사", "주문삭제", "주문분할", "주문 선택분할", "주문 상세분할", "합포장", "주문수량분할",
    "판매금액 복구", "주문 정보 수정", "선택 분배", "선택 삭제", "배송처 일괄지정",
    "상품 복사", "상품 삭제", "정보 일괄 수정", "카테고리 템플릿 설정", "템플릿 설정", "추가항목 입력",
    "머리말/꼬리말 적용", "머리말/꼬리말 해제", "마스터상품 임의분류 설정", "마스터상품 임의분류 해제",
    "판매자관리코드 선택 수정", "부분수정", "안전 재고 수정", "답변 작성(일괄)", "삭제",
  ]],
  // 발주서 발송은 고객이 아니라 물건을 발주할 매입처(거래처)에 보낸다.
  ["purchase", O, ["발주서 발송"]],
  ["contact", O, ["SMS 발송", "알림톡 발송"]],
  ["contact", R, ["알림톡 그룹 회원 추가"]],
  ["file", O, ["통합 엑셀 다운"]],
  ["file", R, ["선택엑셀 다운로드"]],
  ["file", N, ["배송정보 업로드", "전체엑셀 다운로드"]],
  ["manage", O, ["판매금액 관리", "상품명 관리"]],
  ["manage", N, ["사용자태그 관리", "전체 분배", "중복의심 주문", "바코드출고매니저"]],
  ["view", N, ["데이터 정렬", "노출항목설정"]],
]

const key = (label: string) => label.replace(/\s+/g, "")
const INFO = new Map<string, ActionInfo>(TABLE.flatMap(([kind, need, labels]) => labels.map((l) => [key(l), { kind, need }] as const)))

export function actionInfo(label: string): ActionInfo | null {
  const k = key(label)
  const hit = INFO.get(k)
  if (hit) return hit
  // 쇼핑몰상품(일반·단일…) 다운로드·옵션 다운로드: 선택이 있으면 선택, 없으면 전체
  if (/^쇼핑몰상품\(.+\)(옵션)?다운로드$/.test(k)) return { kind: "file", need: O }
  // 쇼핑몰 상품(일반·단일…) 추가: 고른 마스터상품에서 만든다
  if (/^쇼핑몰상품\(.+\)추가$/.test(k)) return { kind: "edit", need: R }
  return null
}

export function rowActionNeed(label: string): RowActionNeed {
  return actionInfo(label)?.need ?? "none"
}

/** 선택 처리 메뉴에 들어가는 결과 그 순서 */
export const SELECTION_KINDS = ["advance", "purchase", "send", "print", "edit", "contact"] as const
export type SelectionKind = (typeof SELECTION_KINDS)[number]

/**
 * 메뉴에 보이는 결 이름. 무엇을 하는지 동사로 말한다.
 * edit는 화면의 대상(주문·상품·문의)을 앞에 붙여 「주문 편집」처럼 쓴다(editLabel).
 */
export const KIND_LABEL: Record<ActionKind, string> = {
  import: "가져오기",
  create: "등록",
  advance: "상태 변경",
  purchase: "발주",
  send: "쇼핑몰 전송",
  print: "인쇄",
  edit: "편집",
  contact: "메시지 발송",
  file: "엑셀",
  manage: "규칙 관리",
  view: "보기",
}

export const editLabel = (noun: string) => `${noun} ${KIND_LABEL.edit}`

/**
 * 작업을 마치면 바뀌는 상태와 그 색. 메뉴 항목 툴팁(「누르면 판매중 상태가 됩니다」)과
 * 쇼핑몰 전송 하위 메뉴의 묶음 나누기(상태를 바꾸는 것을 위로)에 쓴다. 메뉴에 배지로 달지는 않는다.
 * 상품은 판매 상태 색(sale-status.ts)과 같게, 주문은 보류만 노랑(표의 주문상태 배지와 같게)이고 나머지 단계는 파랑, 끝난 단계는 초록.
 * 상태를 바꾸지 않는 작업(배송지연전송·상품동기화·판매기간변경…)은 없다.
 */
export interface ActionResult {
  status: string
  tone: Exclude<Tone, null>
}

const RESULT: Record<string, ActionResult> = {
  // 주문
  주문확인: { status: "신규주문", tone: "info" },
  출고지시: { status: "출고대기", tone: "info" },
  출고완료: { status: "출고완료", tone: "success" },
  운송장전송: { status: "배송중", tone: "success" },
  주문보류: { status: "주문보류", tone: "warning" },
  출고보류: { status: "출고보류", tone: "warning" },
  // 상품
  상품전송: { status: "판매중", tone: SALE_STATUS.판매중.tone },
  재판매: { status: "판매중", tone: SALE_STATUS.판매중.tone },
  일시품절: { status: "일시품절", tone: SALE_STATUS.일시품절.tone },
  판매중지: { status: "판매중지", tone: SALE_STATUS.판매중지.tone },
}

/**
 * 이름만으로 무엇을 하는지 알기 어려운 작업의 설명(메뉴 항목 툴팁).
 * 부분수정: ERP prodEdit. 수정대기 상품에만 열리고, 창에서 상품명·가격·옵션·상세·이미지 중 바꾼 항목을 골라 쇼핑몰에 반영한다.
 * 판매 상태를 바꾸는 작업이 아니라 고친 내용을 반영하는 작업이라 쇼핑몰 전송이 아닌 상품 편집에 둔다.
 */
const NOTE: Record<string, string> = {
  부분수정: "수정대기 상품만. 창에서 바꾼 항목(상품명·가격·옵션·상세·이미지)을 골라 쇼핑몰에 반영합니다.",
}

export function actionNote(label: string): string | null {
  return NOTE[key(label)] ?? null
}

export function actionResult(label: string): ActionResult | null {
  return RESULT[key(label)] ?? null
}
