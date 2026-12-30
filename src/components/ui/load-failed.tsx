import type { ReactNode } from "react"
import { CircleAlert, RefreshCw } from "@/components/icons"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** 목록이나 내용을 불러오지 못했을 때 그 자리에 보인다. 「없습니다」와 함께 쓰지 않는다. */
export function LoadFailed({ children, reload, reading, action, className }: {
  children: ReactNode
  /** 비우면 버튼이 없다. 저절로 다시 불러오거나 다시 불러와도 같을 때만 비운다. */
  reload?: () => void
  reading?: boolean
  /** 다시 불러오기 대신 할 수 있는 일 */
  action?: ReactNode
  className?: string
}) {
  return <div role="alert" className={cn("flex flex-col items-center gap-3 text-center text-table text-foreground", className)}>
    <p className="break-keep"><CircleAlert aria-hidden className="mr-2 inline size-4 align-[-3px] text-danger-fg" />{children}</p>
    {reload && <Button type="button" variant="outline" size="sm" onClick={reload} disabled={reading} aria-busy={reading}><RefreshCw className={reading ? "motion-safe:animate-spin" : undefined} />다시 불러오기</Button>}
    {action}
  </div>
}

/** 직전 목록을 남긴 채 갱신 실패를 안내한다. 목록과 같은 흰 작업 면에 둔다. */
export function ReloadWarning({ children, reload, reading }: { children: ReactNode; reload: () => void; reading: boolean }) {
  return <Alert variant="warning" className="shrink-0">
    <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
      <span className="min-w-0 flex-1 basis-60">{children}</span>
      <Button size="sm" variant="link" loading={reading} onClick={reload}>다시 불러오기</Button>
    </AlertDescription>
  </Alert>
}
