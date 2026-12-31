import type { ComponentProps } from "react"
import type { DropdownMenu } from "radix-ui"
import { ChevronRight } from "@/components/icons"
import { cn } from "@/lib/utils"

/** 위치와 열림·닫힘은 Radix가 맡는다. 두 입구에서 같은 작업을 읽는 줄은 한 번만 정의한다. */
type Primitives = Pick<typeof DropdownMenu, "Item" | "Label" | "Separator" | "Sub" | "SubTrigger">
export const menuSurface = "enter-pop min-w-32 overflow-x-hidden overflow-y-auto rounded-lg bg-card p-1 text-foreground shadow-elev-2"
const row = "relative flex h-control cursor-pointer items-center gap-related rounded-md px-2 type-body outline-hidden select-none focus:bg-accent focus:text-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export function menuParts(M: Primitives, slot: string) {
  function Item({ className, ...props }: ComponentProps<typeof M.Item>) {
    return <M.Item data-slot={slot + "-item"} className={cn(row, className)} {...props} />
  }
  function Label({ className, ...props }: ComponentProps<typeof M.Label>) {
    return <M.Label data-slot={slot + "-label"} className={cn("type-label flex h-compact items-center px-2", className)} {...props} />
  }
  function Separator({ className, ...props }: ComponentProps<typeof M.Separator>) {
    return <M.Separator data-slot={slot + "-separator"} className={cn("-mx-1 my-1 h-px bg-table-line", className)} {...props} />
  }
  function Sub(props: ComponentProps<typeof M.Sub>) {
    return <M.Sub data-slot={slot + "-sub"} {...props} />
  }
  function SubTrigger({ className, children, ...props }: ComponentProps<typeof M.SubTrigger>) {
    return <M.SubTrigger data-slot={slot + "-sub-trigger"} className={cn(row, "data-[state=open]:bg-accent", className)} {...props}>
      {children}
      <ChevronRight className="ml-auto size-4 text-muted-foreground" />
    </M.SubTrigger>
  }
  return { Item, Label, Separator, Sub, SubTrigger }
}
