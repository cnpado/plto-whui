/** 색조(Tone)별 글자·배지·점 클래스. 표 칸(Cell)과 머리말 상태 칸이 같이 쓴다. */
import type { Tone } from "@/lib/display"

export type ToneKey = NonNullable<Tone>

export const toneText: Record<ToneKey, string> = {
  success: "text-success-fg",
  danger: "text-danger-fg",
  warning: "text-warning-fg",
  info: "text-info-fg",
  violet: "text-violet-fg",
  muted: "text-muted-foreground",
}

/** 배지는 면으로만 구분한다(테두리 없음). 누르는 셀 버튼(toneButton)은 선을 둔다. */
export const toneBadge: Record<ToneKey, string> = {
  success: "bg-success-fill text-success-fg",
  danger: "bg-danger-fill text-danger-fg",
  warning: "bg-warning-fill text-warning-fill-fg",
  info: "bg-info-fill text-info-fg",
  violet: "bg-violet-fill text-violet-fg",
  muted: "bg-neutral-fill text-neutral-fg",
}

export const toneDot: Record<ToneKey, string> = {
  success: "bg-success",
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  violet: "bg-violet",
  muted: "bg-neutral",
}
