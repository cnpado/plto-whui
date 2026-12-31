import type { ComponentProps } from "react"
import { ContextMenu as Primitive } from "radix-ui"
import { cn } from "@/lib/utils"
import { usePortalContainer } from "@/lib/portal"
import { menuParts, menuSurface } from "./menu-parts"

export function ContextMenu(props: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root data-slot="context-menu" {...props} />
}

export function ContextMenuTrigger(props: ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Trigger data-slot="context-menu-trigger" {...props} />
}

const parts = menuParts(Primitive, "context-menu")
export const ContextMenuItem = parts.Item
export const ContextMenuLabel = parts.Label
export const ContextMenuSeparator = parts.Separator
export const ContextMenuSub = parts.Sub
export const ContextMenuSubTrigger = parts.SubTrigger

const placement = "origin-(--radix-context-menu-content-transform-origin) max-h-(--radix-context-menu-content-available-height)"

export function ContextMenuContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  const container = usePortalContainer()
  return <Primitive.Portal container={container}>
    <Primitive.Content data-slot="context-menu-content"
      className={cn(menuSurface, placement, "z-(--z-context-menu)", className)} {...props} />
  </Primitive.Portal>
}

export function ContextMenuSubContent({ className, ...props }: ComponentProps<typeof Primitive.SubContent>) {
  // 우클릭한 행의 이벤트 범위를 지키기 위해 기존 메뉴 안에 둔다.
  return <Primitive.SubContent data-slot="context-menu-sub-content"
    className={cn(menuSurface, placement, "z-(--z-submenu)", className)} {...props} />
}

export function ContextMenuShortcut({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="context-menu-shortcut" className={cn("type-help ml-auto", className)} {...props} />
}
