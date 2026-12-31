/**
 * 쇼핑몰 상품 판매 상태의 실무 의미와 색조. 표의 상품상태 배지와 머리말의 판매 상태 줄(StatusRow)이 같이 쓴다.
 * 문서: docs/design-tokens.md 「판매 상태의 의미와 색」. 의미를 바꾸면 문서도 같이 고친다.
 *
 * 중요도는 「이 상품에 지금 손이 가야 하는가」다.
 * 색의 뜻은 주문상태(order-status.ts)와 같다.
 * - 낮음(muted, 회색): 아직 팔기 시작하지 않았거나 판매를 정리한 상태. 눈에 띄지 않게 둔다.
 * - 대기(warning): 상품전송을 해야 쇼핑몰에 반영되는 상태. 급하지 않아 상태 줄 건수는 강조하지 않는다.
 * - 진행 중(info, 회색): 쇼핑몰이 심사하는 상태. 아직 팔리지 않으므로 초록에 두지 않는다.
 * - 정상(success): 지금 팔리는 중. 할 일은 없지만 바로 알아보게 한다.
 * - 주의(warning): 곧 판매가 멈추는 상태. 기간을 확인한다.
 * - 경고(danger): 판매가 이미 멈췄거나(품절) 쇼핑몰이 거절해 고쳐서 다시 보내야 하는 상태.
 */
import type { Tone } from "@/lib/display"

export type SaleStatusLevel = "low" | "pending" | "progress" | "normal" | "caution" | "alert"

export type SaleStatusMeaning = {
  level: SaleStatusLevel
  tone: Exclude<Tone, null>
  /** 실무에서 이 상태가 뜻하는 것과 할 일 */
  meaning: string
}

const LEVEL_TONE: Record<SaleStatusLevel, Exclude<Tone, null>> = {
  low: "muted",
  pending: "warning",
  progress: "info",
  normal: "success",
  caution: "warning",
  alert: "danger",
}

const define = (level: SaleStatusLevel, meaning: string): SaleStatusMeaning => ({ level, tone: LEVEL_TONE[level], meaning })

export const SALE_STATUS: Record<string, SaleStatusMeaning> = {
  판매대기: define("low", "등록했지만 아직 쇼핑몰에 보내지 않은 상품. 보낼 준비가 되면 상품전송."),
  판매중: define("normal", "쇼핑몰에서 정상 판매 중. 할 일은 없지만 팔리는 상품임을 바로 알아보게 표기."),
  수정대기: define("pending", "고친 내용이 아직 쇼핑몰에 반영되지 않음. 상품전송(부분수정)으로 반영."),
  승인대기: define("progress", "쇼핑몰 승인 심사 중. 기다리면 되고, 오래 머물 때만 쇼핑몰에서 확인."),
  종료대기: define("caution", "판매 기간이 끝나 곧 판매가 멈춤. 계속 팔 상품이면 판매기간변경."),
  일시품절: define("alert", "재고가 없어 판매가 멈춤. 재고를 채우면 재판매."),
  반려: define("alert", "쇼핑몰이 등록·수정을 거절함. 사유를 확인해 고친 뒤 다시 전송."),
  판매중지: define("low", "판매를 멈추고 정리한 상품. 다시 팔 때만 재판매."),
}

/** 판매 상태 글자(띄어쓰기 무시)의 의미. 모르는 상태나 「전체」는 null. */
export function saleStatus(label: string): SaleStatusMeaning | null {
  return SALE_STATUS[label.replace(/\s+/g, "")] ?? null
}

export function saleStatusValue(text: string) {
  return { text: text || "-", tone: saleStatus(text)?.tone ?? null }
}
