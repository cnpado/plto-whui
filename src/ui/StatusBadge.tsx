import type { ReactNode } from "react"
import type { StatusValue } from "@/lib/display"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

/**
 * 상태 배지. 노랑·빨강은 손이 가야 하는 상태, 초록은 지금 정상으로 진행 중인 상태다. 끝났거나 결과를 기다리는 상태는 회색이다. 폭은 이름 길이를 따른다.
 * 강조한 검색어처럼 서식이 필요한 경우에는 글자 자리를 직접 채운다.
 */
type Props = { className?: string } & (StatusValue | { tone: StatusValue["tone"]; children: ReactNode })

export function StatusBadge(props: Props) {
  const { tone, className } = props
  return <Badge tone={tone === "danger" || tone === "warning" || tone === "success" ? tone : "muted"} className={cn("max-w-full align-middle type-status", className)}>
    <span className="truncate">{"text" in props ? props.text : props.children}</span>
  </Badge>
}
