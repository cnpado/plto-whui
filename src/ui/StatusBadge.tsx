import type { ReactNode } from "react"
import type { StatusValue } from "@/lib/display"
import { toneDot } from "./tone"
import { cn } from "@/lib/utils"

/** 상태의 색은 점에만 둔다. 강조한 검색어처럼 서식이 필요한 경우에는 글자 자리를 직접 채운다. */
type Props = { className?: string } & (StatusValue | { tone: StatusValue["tone"]; children: ReactNode })

export function StatusBadge(props: Props) {
  const { tone, className } = props
  return <span className={cn("inline-flex items-center gap-related align-middle whitespace-nowrap", className)}>
    <span aria-hidden className={cn("size-2 shrink-0 rounded-full", tone && tone !== "muted" ? toneDot[tone] : "bg-subtle-foreground")}/>
    <span>{"text" in props ? props.text : props.children}</span>
  </span>
}
