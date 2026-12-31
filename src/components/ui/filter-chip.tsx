import * as React from "react"
import { Toggle as TogglePrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { tabFocus } from "./toggle-group"

/*
 * 목록을 거르는 상태 칩(28px). 기간 프리셋(ToggleGroup)과 달리 하나씩 떨어진 알약 모양의 옅은 면이고, 고르면 진한 면(primary).
 * 색은 손이 가야 하는 상태의 점과 건수에만 쓴다.
 * 하나만 고르는 상태와 여럿을 고르는 상태가 같은 모양을 쓴다. 고를 때 폭이 바뀌지 않게 체크 표시나 굵기 변화를 넣지 않는다.
 */
function FilterChip({ className, ...props }: React.ComponentProps<typeof TogglePrimitive.Root>) {
  return (
    <TogglePrimitive.Root
      data-slot="filter-chip"
      className={cn(
        tabFocus,
        "group/chip inline-flex h-compact shrink-0 cursor-pointer items-center gap-1 rounded-full bg-field px-3 text-table font-medium whitespace-nowrap text-foreground transition-colors",
        "hover:bg-field-hover disabled:pointer-events-none disabled:opacity-50",
        "data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary-hover data-[state=on]:focus-visible:outline-primary-foreground",
        className,
      )}
      {...props}
    />
  )
}

export { FilterChip }
