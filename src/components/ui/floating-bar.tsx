import { useLayoutEffect, useRef, type ReactNode } from "react"

import { cn } from "@/lib/utils"

export type BarPosition = { bottom: number; onSpace: (px: number) => void }

/**
 * 표 아래쪽 가운데에 겹쳐 뜨는 줄(저장 안내 줄). 표를 밀지 않는다.
 * 자기 높이에 띄운 거리를 더한 값을 onSpace로 알려, 표가 그만큼 빈자리를 두게 한다.
 */
export function FloatingBar({ bottom, onSpace, className, children, role = "status", label }: BarPosition & {
  className: string
  children: ReactNode
  role?: string
  label?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const report = () => onSpace(el.offsetHeight + bottom + 8)
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    return () => {
      ro.disconnect()
      onSpace(0)
    }
  }, [bottom, onSpace])
  return (
    <div className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-3" style={{ bottom }}>
      <div ref={ref} role={role} aria-label={label} className={cn("enter-up pointer-events-auto flex min-h-10 max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border py-1 pr-2 pl-3", className)}>
        {children}
      </div>
    </div>
  )
}
