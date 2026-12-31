import type { ComponentProps, ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * 업무 탭 줄의 할 일 숫자(메모·클레임 공용, 2026-12-29 사용자 요청).
 * 색은 급한 정도(평소 글자색, 급하면 빨강. 주황은 빨강과 비슷해 뺐다), 채운 원은 새로 들어온 것이 있음을 뜻한다. 숫자는 처리해야 할 전체 건수다.
 * 채워도 크기와 자리가 같아 옆 글자가 움직이지 않는다.
 */
export function WorkCount({ count, urgent, fresh }: { count: number; urgent: boolean; fresh: boolean }) {
  if (!count) return null
  return <span aria-hidden className={cn("h-5 min-w-5 rounded-full text-center text-label leading-5 font-semibold tabular-nums", count > 9 ? "px-2" : "px-1",
    fresh ? cn("text-primary-foreground", urgent ? "bg-danger-fg" : "bg-primary") : urgent ? "text-danger-fg" : "text-foreground")}>
    {count > 99 ? "99+" : count}
  </span>
}

/** 업무 탭 옆 바로가기. 항목마다 다른 덧붙임은 건수 뒤에 둔다. */
export function WorkButton({ label, icon, count, urgent, fresh, children, ...props }: ComponentProps<"button"> & {
  label: string; icon: ReactNode; count: number; urgent: boolean; fresh: boolean
}) {
  return <Button variant="ghost" size="sm" {...props}
    className="face-bar h-full rounded-none px-4 text-inherit aria-expanded:rounded-t-lg hover:bg-field-hover hover:text-foreground focus-visible:ring-inset aria-expanded:bg-background aria-expanded:text-foreground has-[>svg]:px-4">
    {icon}{label}<WorkCount {...{count, urgent, fresh}} />{children}
  </Button>
}

/** 목록에서 새로 들어온 줄 */
export function FreshMark({ urgent }: { urgent: boolean }) {
  return <span className={cn("shrink-0 text-label font-semibold", urgent ? "text-danger-fg" : "text-foreground")}>새</span>
}

export const workLabel = (name: string, { count, urgent, fresh }: { count: number; urgent: boolean; fresh: boolean }) =>
  [name, count ? `처리할 ${count}건` : "처리할 것 없음", count && urgent && "급한 건 있음", count && fresh && "새로 들어옴"].filter(Boolean).join(", ")
