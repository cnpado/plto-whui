import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/*
 * 하나를 고르는 묶음.
 * segmented: field 면 위에 고른 칸만 흰 면 + 선(기간 프리셋). 입력 계열.
 * line: 표 바로 위 라인 탭(유형 탭). 고른 탭만 진한 글자 + 밑줄이고, 고를 때 폭이 바뀌지 않게 굵기는 같다. 좁으면 줄을 바꾸지 않고 옆으로 민다.
 */
const groupVariants = cva("inline-flex shrink-0 items-center", {
  variants: {
    variant: {
      segmented: "h-8 gap-1 rounded-md bg-field p-1",
      line: "h-9 max-w-full min-w-0 shrink overflow-x-auto [scrollbar-width:none]",
    },
  },
  defaultVariants: { variant: "segmented" },
})

// 선택 테두리(ring)와 겹치지 않고, 좁은 패널 안에서도 잘리지 않게 안쪽에 표시한다.
export const tabFocus = "outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"

const itemVariants = cva(
  [tabFocus, "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50"],
  {
    variants: {
      variant: {
        segmented:
          "h-6 rounded-[5px] px-3 text-table font-medium text-muted-foreground hover:text-foreground data-[state=on]:bg-background data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:ring-1 data-[state=on]:ring-border",
        line:
          "h-full border-b-2 border-transparent px-3 text-body font-semibold text-muted-foreground hover:text-foreground data-[state=on]:border-foreground data-[state=on]:text-foreground",
      },
    },
    defaultVariants: { variant: "segmented" },
  },
)

const VariantContext = React.createContext<VariantProps<typeof groupVariants>["variant"]>("segmented")

function ToggleGroup({
  className,
  variant,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & VariantProps<typeof groupVariants>) {
  return (
    <ToggleGroupPrimitive.Root data-slot="toggle-group" className={cn(groupVariants({ variant }), className)} {...props}>
      <VariantContext.Provider value={variant}>{children}</VariantContext.Provider>
    </ToggleGroupPrimitive.Root>
  )
}

function ToggleGroupItem({ className, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  const variant = React.useContext(VariantContext)
  return <ToggleGroupPrimitive.Item data-slot="toggle-group-item" className={cn(itemVariants({ variant }), className)} {...props} />
}

export { ToggleGroup, ToggleGroupItem }
