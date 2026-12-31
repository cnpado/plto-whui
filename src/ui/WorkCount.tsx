import type { ComponentProps, ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * 업무 탭 줄의 할 일 숫자(메모·클레임 공용, 2026-12-29 사용자 요청).
 * 색은 급한 정도(평소 글자색, 급하면 빨강. 주황은 빨강과 비슷해 뺐다), 숫자는 처리해야 할 전체 건수다. 새로 들어온 것은 NewsDot이 알린다.
 */
export function WorkCount({ count, urgent }: { count: number; urgent: boolean }) {
  if (!count) return null
  return <span aria-hidden className={cn("h-5 min-w-5 px-1 text-center text-label leading-5 font-semibold tabular-nums",
    urgent ? "text-danger-fg" : "text-foreground")}>
    {count > 99 ? "99+" : count}
  </span>
}

/** 새 소식 점. 점은 이 뜻으로만 쓴다(2026-12-31 사용자 요청). 급한 정도는 숫자 색이 알리므로 색은 하나다. */
export function NewsDot({ label = "새 소식 있음", className }: { label?: string; className?: string }) {
  return <span role="img" aria-label={label} title={label} className={cn("size-2 shrink-0 rounded-full bg-foreground", className)} />
}

/** 업무 탭 옆 바로가기. 항목마다 다른 덧붙임은 건수 뒤에 둔다. 새 소식 점은 모서리에 띄워 옆 글자가 움직이지 않는다. */
export function WorkButton({ label, icon, count, urgent, fresh, children, ...props }: ComponentProps<"button"> & {
  label: string; icon: ReactNode; count: number; urgent: boolean; fresh: boolean
}) {
  return <Button variant="ghost" size="sm" {...props}
    className="face-bar relative h-9 rounded-lg px-3 text-inherit hover:bg-field-hover hover:text-foreground focus-visible:ring-inset aria-expanded:bg-sidebar-active aria-expanded:text-foreground has-[>svg]:px-3">
    {icon}{label}<WorkCount {...{count, urgent}} />{children}
    {fresh && <NewsDot className="absolute top-1 right-1" />}
  </Button>
}

export const workLabel = (name: string, { count, urgent, fresh }: { count: number; urgent: boolean; fresh: boolean }) =>
  [name, count ? `처리할 ${count}건` : "처리할 것 없음", count && urgent && "급한 건 있음", fresh && "새 소식 있음"].filter(Boolean).join(", ")
