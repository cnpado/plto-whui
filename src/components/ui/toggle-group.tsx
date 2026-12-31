import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/*
 * 하나를 고르는 묶음. 뜻이 다르므로 variant를 반드시 적는다(docs/design-tokens.md 「탭과 고르기」).
 * segmented: 값을 정하는 입력(기간, 인상/인하). field 면 위에 고른 칸만 흰 면. 화면을 바꾸거나 목록을 거르는 데 쓰지 않는다.
 * line: 아래 내용을 바꾸는 탭(유형 탭, 창의 탭). 고른 탭만 진한 글자 + 밑줄이고, 고를 때 폭이 바뀌지 않게 굵기는 같다. 좁으면 줄을 바꾸지 않고 옆으로 민다.
 */
const groupVariants = cva("inline-flex shrink-0 items-center", {
  variants: {
    variant: {
      segmented: "h-8 gap-1 rounded-md bg-field p-1",
      line: "flex h-9 w-full overflow-x-auto [scrollbar-width:none]",
    },
  },
})

// 선택 테두리(ring)와 겹치지 않고, 좁은 패널 안에서도 잘리지 않게 안쪽에 표시한다.
export const tabFocus = "outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"

const itemVariants = cva(
  [tabFocus, "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50"],
  {
    variants: {
      variant: {
        segmented:
          "h-6 rounded-sm px-3 text-table font-medium text-muted-foreground hover:text-foreground data-[state=on]:bg-background data-[state=on]:font-semibold data-[state=on]:text-foreground",
        line:
          "h-full border-b-2 border-transparent px-3 text-body font-semibold text-muted-foreground hover:text-foreground data-[state=on]:border-foreground data-[state=on]:text-foreground",
      },
    },
  },
)

type Variant = NonNullable<VariantProps<typeof groupVariants>["variant"]>

const VariantContext = React.createContext<Variant>("segmented")

function ToggleGroup({
  className,
  variant,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & { variant: Variant }) {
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
