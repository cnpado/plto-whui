import type { ReactNode } from "react"
import { CircleAlert, RefreshCw } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** 목록이나 내용을 불러오지 못했을 때 그 자리에 보인다. 「없습니다」와 함께 쓰지 않는다. 다시 불러올 수 없으면 reload를 비운다. */
export function LoadFailed({ children, reload, className }: { children: ReactNode; reload?: () => void; className?: string }) {
  return <div role="alert" className={cn("flex flex-col items-center gap-3 text-center text-table text-foreground", className)}>
    <p className="flex items-center gap-2 break-keep"><CircleAlert aria-hidden className="size-4 shrink-0 text-danger-fg" />{children}</p>
    {reload && <Button variant="outline" size="sm" onClick={reload}><RefreshCw />다시 불러오기</Button>}
  </div>
}
