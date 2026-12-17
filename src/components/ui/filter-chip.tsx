import * as React from "react"
import { Check } from "lucide-react"
import { Toggle as TogglePrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { tabFocus } from "./toggle-group"

/*
 * 여럿을 켜고 끄는 검색 조건(필터 칩). 하나만 고르는 탭(ToggleGroup)과 모양을 다르게 둔다:
 * 칩마다 떨어진 테두리 상자, 켜지면 체크 표시 + 옅은 info 면. 묶음은 FilterChips(role=group)로 감싼다.
 */
function FilterChips({ className, label, children, ...props }: React.ComponentProps<"div"> & { label: string }) {
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap items-center gap-1.5", className)} {...props}>
      {children}
    </div>
  )
}

function FilterChip({ className, children, ...props }: React.ComponentProps<typeof TogglePrimitive.Root>) {
  return (
    <TogglePrimitive.Root
      data-slot="filter-chip"
      className={cn(
        tabFocus,
        "group/chip inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-table font-medium whitespace-nowrap text-foreground transition-colors",
        "hover:bg-accent disabled:pointer-events-none disabled:opacity-50",
        "data-[state=on]:border-info-line data-[state=on]:bg-info-bg data-[state=on]:text-info-fg data-[state=on]:hover:bg-info-bg-hover",
        className,
      )}
      {...props}
    >
      <Check className="-ml-0.5 hidden size-3.5 shrink-0 group-data-[state=on]/chip:block" aria-hidden />
      {children}
    </TogglePrimitive.Root>
  )
}

/** 칩 안의 건수 */
function FilterChipCount({ className, ...props }: React.ComponentProps<"span">) {
  return <span className={cn("font-normal text-muted-foreground tabular-nums group-data-[state=on]/chip:text-info-fg", className)} {...props} />
}

export { FilterChips, FilterChip, FilterChipCount }
