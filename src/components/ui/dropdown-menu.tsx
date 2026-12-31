import type { ComponentProps } from "react"
import { DropdownMenu as Primitive } from "radix-ui"
import { cn } from "@/lib/utils"
import { usePortalContainer } from "@/lib/portal"
import { menuParts, menuSurface } from "./menu-parts"

export function DropdownMenu(props: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root data-slot="dropdown-menu" {...props} />
}

export function DropdownMenuTrigger(props: ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
}

const parts = menuParts(Primitive, "dropdown-menu")
export const DropdownMenuItem = parts.Item
export const DropdownMenuLabel = parts.Label
export const DropdownMenuSeparator = parts.Separator
export const DropdownMenuSub = parts.Sub
export const DropdownMenuSubTrigger = parts.SubTrigger

const placement = "origin-(--radix-dropdown-menu-content-transform-origin) max-h-(--radix-dropdown-menu-content-available-height)"

export function DropdownMenuContent({ className, sideOffset = 4, ...props }: ComponentProps<typeof Primitive.Content>) {
  const container = usePortalContainer()
  return <Primitive.Portal container={container}>
    <Primitive.Content data-slot="dropdown-menu-content" sideOffset={sideOffset}
      className={cn(menuSurface, placement, "z-(--z-popover)", className)} {...props} />
  </Primitive.Portal>
}

export function DropdownMenuSubContent({ className, ...props }: ComponentProps<typeof Primitive.SubContent>) {
  const container = usePortalContainer()
  return <Primitive.Portal container={container}>
    <Primitive.SubContent data-slot="dropdown-menu-sub-content"
      className={cn(menuSurface, placement, "z-(--z-submenu)", className)} {...props} />
  </Primitive.Portal>
}
