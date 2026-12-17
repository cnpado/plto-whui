import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

/*
 * 버튼 (docs/design-tokens.md 「컴포넌트 모양」)
 * - default: 주 버튼(검은 면). 한 구역에 하나.
 * - outline: 보조 버튼(흰 면 + 선).
 * - ghost: 낮은 버튼(글자·아이콘만). aria-pressed="true"면 눌린 면.
 * 크기: default 32px, sm 28px, xs 24px(셀 안).
 */
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "rounded-full bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-border bg-background text-foreground hover:bg-accent aria-expanded:bg-accent",
        secondary: "bg-secondary text-secondary-foreground hover:bg-field-hover",
        ghost: "text-foreground hover:bg-accent aria-expanded:bg-accent aria-pressed:bg-accent",
        link: "text-info-fg underline-offset-4 hover:underline",
      },
      size: {
        default: "h-8 px-3 text-body has-[>svg]:px-2.5",
        sm: "h-7 px-2.5 text-table has-[>svg]:px-2",
        xs: "h-6 gap-1 px-2 text-label has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        icon: "size-8",
        "icon-sm": "size-7",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      type={asChild ? undefined : (props.type ?? "button")}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
