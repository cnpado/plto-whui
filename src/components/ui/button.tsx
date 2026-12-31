import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "@/components/icons"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

/*
 * 버튼 (docs/design-tokens.md 「컴포넌트 모양」)
 * - default: 주 버튼(검은 면). 한 구역에 하나.
 * - outline: 보조 버튼(옅은 면, 선 없음).
 * - ghost: 낮은 버튼(글자·아이콘만). aria-pressed="true"면 눌린 면.
 * 포커스: 2px ring 선. 채운 버튼은 면과 붙어 보이지 않게 1px 띄운다.
 * 크기: default 32px, sm 28px, xs 24px(셀 안).
 */
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive-hover focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        outline: "bg-field text-foreground hover:bg-field-hover aria-expanded:bg-field-hover",
        secondary: "bg-secondary text-secondary-foreground hover:bg-field-hover",
        ghost: "text-foreground hover:bg-accent aria-expanded:bg-accent aria-pressed:bg-accent",
        link: "text-info-fg underline underline-offset-4",
      },
      size: {
        default: "h-8 px-3 text-body has-[>svg]:px-3",
        sm: "h-7 px-3 text-table has-[>svg]:px-2",
        xs: "h-6 gap-1 px-2 text-label has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3",
        icon: "size-8",
        "icon-sm": "size-7",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-4",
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
  loading,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /** 글자 버튼에 대기 전부터 boolean을 넘기면 처리 중에도 이름과 너비가 같다. */
    loading?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"
  const progress = !asChild && loading !== undefined

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      type={asChild ? undefined : (props.type ?? "button")}
      className={cn(buttonVariants({ variant, size }), progress && "relative px-6", className)}
      {...props}
      {...(progress && loading ? { disabled: true, "aria-busy": true } : {})}
    >
      {/* svg가 버튼의 직접 자식이면 아이콘 버튼의 안쪽 여백으로 바뀐다. */}
      {progress && loading ? <>
        <span aria-hidden className="pointer-events-none absolute left-1 inline-flex size-4">
          <Loader2 className="size-4 motion-safe:animate-spin" />
        </span>
        {props.children}
      </> : props.children}
    </Comp>
  )
}

export { Button, buttonVariants }
