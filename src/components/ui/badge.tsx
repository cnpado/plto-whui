import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"
import { toneBadge, type ToneKey } from "@/ui/tone"

/** 누를 수 없는 표시. 색 면으로만 구분하고 색조가 없으면 회색이다. 누르는 것은 FilterChip, 표의 상태는 StatusBadge를 쓴다. */
export function Badge({ tone = "muted", className, ...props }: ComponentProps<"span"> & { tone?: ToneKey }) {
  return <span data-slot="badge" className={cn(
    "inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded px-2 text-caption font-medium whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3",
    toneBadge[tone], className)} {...props} />
}
