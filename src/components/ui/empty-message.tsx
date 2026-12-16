import { cn } from "@/lib/utils"

/** 검색 목록과 작은 설정 창에서 쓰는 한 줄 안내. */
export function EmptyMessage({ children, className }: { children: string; className?: string }) {
  return <p role="status" className={cn("px-2 py-3 text-center text-muted-foreground", className)}>{children}</p>
}
