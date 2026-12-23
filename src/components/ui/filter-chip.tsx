import * as React from "react"
import { Toggle as TogglePrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { tabFocus } from "./toggle-group"

/*
 * 목록을 거르는 상태 칩(28px). 기간 프리셋(ToggleGroup)과 달리 하나씩 떨어진 테두리 상자이고, 고르면 field 면 + 진한 선.
 * 색은 손이 가야 하는 상태의 점과 건수에만 쓴다.
 * 하나만 고르는 상태와 여럿을 고르는 상태가 같은 모양을 쓴다. 고를 때 폭이 바뀌지 않게 체크 표시나 굵기 변화를 넣지 않는다.
 */
function FilterChip({ className, ...props }: React.ComponentProps<typeof TogglePrimitive.Root>) {
  return (
    <TogglePrimitive.Root
      data-slot="filter-chip"
      className={cn(
        tabFocus,
        "group/chip inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 text-table font-medium whitespace-nowrap text-foreground transition-colors",
        "hover:bg-accent disabled:pointer-events-none disabled:opacity-50",
        "data-[state=on]:border-foreground data-[state=on]:bg-field data-[state=on]:hover:bg-field-hover",
        className,
      )}
      {...props}
    />
  )
}

export { FilterChip }
