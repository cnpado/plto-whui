import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/*
 * 하나를 고르는 묶음.
 * - segmented: field 면 위에 고른 칸만 흰 면 + 선 (기간 프리셋, 국내/해외). 입력 계열.
 * - tabs: 고른 칸이 검은 면 (상태 탭).
 */
const groupVariants = cva("inline-flex shrink-0 items-center", {
  variants: {
    variant: {
      segmented: "h-8 gap-0.5 rounded-md bg-field p-0.5",
      tabs: "gap-1",
    },
  },
  defaultVariants: { variant: "segmented" },
})

const itemVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        segmented:
          "h-7 rounded-[5px] px-2.5 text-table font-medium text-muted-foreground hover:text-foreground data-[state=on]:bg-background data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:ring-1 data-[state=on]:ring-border",
        tabs: "h-8 rounded-md px-3 text-body font-semibold text-muted-foreground hover:bg-accent data-[state=on]:bg-primary data-[state=on]:text-primary-foreground",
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
