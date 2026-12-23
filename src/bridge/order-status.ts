/**
 * 주문상태 점의 색조. 화면과 ERP 색 클래스에 상관없이 같은 상태는 늘 같은 색이다.
 * 문서: docs/design-tokens.md 「주문상태의 의미와 색」. 의미를 바꾸면 문서도 같이 고친다.
 */
import type { Tone } from "./template"

/** 손이 가야 하는 상태(보류·지연·클레임 요청·재확인). 머리말 상태 줄과 유형 탭의 건수 강조도 같은 기준이다. */
export const needsHand = (label: string) => /보류|지연|요청|재확인/.test(label)

export function orderTone(status: string): Exclude<Tone, null> {
  const text = status.replace(/\s+/g, "")
  if (needsHand(text)) return "warning"
  return /^(배송완료|구매결정|판매완료)$/.test(text) ? "success" : "muted"
}
