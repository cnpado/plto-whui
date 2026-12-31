/**
 * 주문상태의 실무 의미와 색조. 화면과 ERP 색 클래스에 상관없이 같은 상태는 늘 같은 색이다.
 * 문서: docs/design-tokens.md 「주문상태의 의미와 색」. 의미를 바꾸면 문서도 같이 고친다.
 *
 * 색은 널리 통용되는 시멘틱 컬러를 따른다. 새로운 뜻을 만들지 않는다.
 * - 대기·주의(warning, 노랑): 처리를 기다린다. 새 주문, 클레임 요청.
 * - 정상 진행(success, 초록): 주문이 구매자에게 가는 중. 끝난 상태에는 쓰지 않는다.
 * - 클레임 진행(info, 회색): 반품·교환이 움직이는 중. 정상 주문으로 보이지 않게 초록에 두지 않는다.
 * - 중단·지연(danger, 빨강): 보류로 멈췄거나 늦어진 상태. 새 주문과 헷갈리지 않게 보류는 노랑에 두지 않는다.
 * - 종료(muted, 회색): 배송이나 클레임이 끝나 더 할 일이 없다.
 */
import type { Tone } from "@/lib/display"

export type OrderStatusLevel = "danger" | "pending" | "moving" | "progress" | "done" | "closed"

export type OrderStatusMeaning = {
  level: OrderStatusLevel
  tone: Exclude<Tone, null>
  /** 이 상태가 뜻하는 것과 할 일 */
  meaning: string
}

const LEVEL_TONE: Record<OrderStatusLevel, Exclude<Tone, null>> = {
  danger: "danger",
  pending: "warning",
  moving: "success",
  progress: "info",
  done: "muted",
  closed: "muted",
}

const define = (level: OrderStatusLevel, meaning: string): OrderStatusMeaning => ({ level, tone: LEVEL_TONE[level], meaning })

/** 플토가 쓰는 주문·클레임 상태 전부(2026-12-28 플토 코드에서 확인) */
export const ORDER_STATUS: Record<string, OrderStatusMeaning> = {
  결제완료: define("pending", "결제된 새 주문. 주문확인을 하면 신규주문이 됨."),
  신규주문: define("pending", "처리를 시작할 주문. 내용을 확인하고 출고지시."),
  출고대기: define("pending", "출고지시한 주문. 송장을 등록하거나 출력."),
  운송장출력: define("moving", "송장이 준비된 주문. 포장해 보내고 출고완료."),
  주문보류: define("danger", "출고지시 전에 멈춰 둔 주문. 사유가 풀리면 보류 해제."),
  출고보류: define("danger", "출고 전에 멈춰 둔 주문. 사유가 풀리면 보류 해제."),
  배송지연: define("danger", "발송이 늦어진 주문. 먼저 처리."),
  출고완료: define("moving", "상품을 내보낸 주문. 택배사의 배송이 시작되기를 기다림."),
  배송중: define("moving", "택배사가 배송하는 중."),
  배송완료: define("done", "구매자가 상품을 받음."),
  구매결정: define("done", "구매자가 구매를 확정함."),
  판매완료: define("done", "판매가 문제없이 끝남."),

  취소요청: define("pending", "구매자가 취소를 요청함. 출고하기 전에 확인."),
  취소지연: define("danger", "취소 처리가 늦어짐. 먼저 처리."),
  취소보류: define("danger", "취소 처리를 멈춰 둠."),
  취소완료: define("closed", "취소가 끝남."),
  반품요청: define("pending", "구매자가 반품을 요청함. 확인하고 접수."),
  반품지연: define("danger", "반품 처리가 늦어짐. 먼저 처리."),
  반품보류: define("danger", "반품 처리를 멈춰 둠."),
  반품접수: define("progress", "반품을 접수함. 상품 회수를 기다림."),
  반품진행: define("progress", "반품을 진행하는 중."),
  반품회수완료: define("pending", "반품 상품이 돌아옴. 상품을 확인하고 반품완료."),
  반품완료: define("closed", "반품이 끝남."),
  교환요청: define("pending", "구매자가 교환을 요청함. 확인하고 접수."),
  교환지연: define("danger", "교환 처리가 늦어짐. 먼저 처리."),
  교환보류: define("danger", "교환 처리를 멈춰 둠."),
  교환접수: define("progress", "교환을 접수함. 상품 회수를 기다림."),
  교환진행: define("progress", "교환을 진행하는 중."),
  교환회수완료: define("pending", "교환할 상품이 돌아옴. 상품을 확인하고 다시 보냄."),
  교환완료: define("closed", "교환이 끝남."),
  맞교환요청: define("pending", "구매자가 맞교환을 요청함. 확인하고 처리."),
  맞교환완료: define("closed", "맞교환이 끝남."),
  주문재확인: define("pending", "주문 내용을 다시 확인해야 함."),
  삭제: define("closed", "삭제한 주문."),
}

/** 주문상태 글자(띄어쓰기 무시)의 의미. 「전체」·「클레임」처럼 여러 상태를 묶은 이름이나 모르는 상태는 null. */
export function orderStatus(label: string): OrderStatusMeaning | null {
  const text = label.replace(/\s+/g, "")
  if (Object.hasOwn(ORDER_STATUS, text)) return ORDER_STATUS[text]
  // 플토가 새 상태를 더해도 손이 가야 하는 것은 놓치지 않는다.
  if (/지연/.test(text)) return define("danger", "처리가 늦어진 상태.")
  if (/보류/.test(text)) return define("danger", "처리를 멈춰 둔 상태.")
  if (/요청|재확인/.test(text)) return define("pending", "확인이 필요한 상태.")
  return null
}

/** 건이 있으면 건수까지 색으로 강조할 상태(대기·주의와 중단·지연) */
export const needsWork = (status: OrderStatusMeaning | null) =>
  status?.level === "pending" || status?.level === "danger"

export const orderTone = (status: string): Exclude<Tone, null> => orderStatus(status)?.tone ?? "muted"

/** 일반 주문과 통합 출고는 같은 상태일 때 같은 설명·강조를 쓴다. 건수가 있을 때만 색을 넣는 일은 StatusRow가 맡는다. */
export function orderStatusChip(label: string) {
  const status = orderStatus(label)
  return { tone: status?.tone, hint: status?.meaning, urgent: needsWork(status) }
}

export function orderStatusValue(text: string) {
  return { text, tone: orderTone(text) }
}
