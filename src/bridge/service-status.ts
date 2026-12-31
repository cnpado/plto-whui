/**
 * 문의·작업·SKU 상품 상태의 뜻과 색조. 주문상태(order-status.ts)와 같은 시멘틱 컬러를 쓴다.
 * 이름은 2026-12-28 플토 코드에서 확인했다. 문서: docs/design-tokens.md 「문의·작업·SKU 상태의 의미와 색」.
 */
import type { Tone } from "@/lib/display"

export type ServiceStatus = { tone: Exclude<Tone, null>; meaning: string }

export const INQUIRY_STATUS: Record<string, ServiceStatus> = {
  신규문의: { tone: "warning", meaning: "답변을 기다리는 문의. 내용을 확인하고 답변 작성." },
  답변작성완료: { tone: "warning", meaning: "답변을 적었지만 아직 보내지 않음. 답변 전송." },
  답변전송완료: { tone: "success", meaning: "쇼핑몰에 답변을 보냄." },
  답변전송실패: { tone: "danger", meaning: "쇼핑몰에 답변을 보내지 못함. 확인하고 다시 전송." },
  확인완료: { tone: "muted", meaning: "답변 없이 확인 처리한 문의." },
}

export const WORK_STATUS: Record<string, ServiceStatus> = {
  대기: { tone: "warning", meaning: "작업이 시작되기를 기다림." },
  진행중: { tone: "info", meaning: "작업을 처리하는 중." },
  완료: { tone: "success", meaning: "작업이 모두 끝남." },
  부분실패: { tone: "warning", meaning: "일부만 처리됨. 실패한 항목을 확인." },
  실패: { tone: "danger", meaning: "작업이 실패함. 결과를 확인하고 다시 실행." },
  오류: { tone: "danger", meaning: "오류로 작업이 멈춤. 결과를 확인하고 다시 실행." },
}

export const STOCK_STATUS: Record<string, ServiceStatus> = {
  정상: { tone: "success", meaning: "재고가 충분함." },
  재고부족: { tone: "warning", meaning: "안전재고보다 적음. 재고를 확인." },
  품절: { tone: "danger", meaning: "재고가 없음." },
  판매불가: { tone: "danger", meaning: "재고가 없어 팔 수 없음." },
  사용불가: { tone: "muted", meaning: "쓰지 않는 상품." },
}

/** 표의 열 이름별 상태 목록 */
const COLUMNS: Record<string, Record<string, ServiceStatus>> = {
  inq_status: INQUIRY_STATUS,
  state_name: WORK_STATUS,
  stock_status: STOCK_STATUS,
  set_status: STOCK_STATUS,
}

/** 열 이름과 상태 글자(띄어쓰기 무시)의 뜻. 다른 열이나 모르는 상태는 null. */
export function serviceStatus(column: string, label: string): ServiceStatus | null {
  const text = label.replace(/\s+/g, "")
  if (!Object.hasOwn(COLUMNS, column) || !Object.hasOwn(COLUMNS[column], text)) return null
  return COLUMNS[column][text]
}
