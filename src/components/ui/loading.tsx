import { Loader2 } from "@/components/icons"
import { cn } from "@/lib/utils"

/** 내용을 기다리는 자리. 「상품을 불러오는 중…」처럼 무엇을 기다리는지 적는다. 모양을 아는 표와 머리말은 Skeletons를 쓴다. */
export function Loading({ children, className }: { children: string; className?: string }) {
  return <p role="status" className={cn("flex items-center justify-center gap-2 text-table text-muted-foreground", className)}>
    <Loader2 aria-hidden className="size-4 shrink-0 motion-safe:animate-spin" />{children}
  </p>
}
