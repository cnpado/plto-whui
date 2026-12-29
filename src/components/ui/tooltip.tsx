import * as React from "react"
import { Tooltip as TooltipPrimitive } from "radix-ui"
import { usePortalContainer } from "@/lib/portal"

/* 짧은 설명. 마우스를 올리거나 포커스하면 메뉴와 같은 면(층 2)으로 띄운다. */
export function Tooltip({ content, side = "top", children }: {
  content: string
  side?: "top" | "right" | "bottom" | "left"
  children: React.ReactElement
}) {
  const container = usePortalContainer()
  return <TooltipPrimitive.Provider delayDuration={200}>
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal container={container}>
        <TooltipPrimitive.Content side={side} sideOffset={4} collisionPadding={8}
          className="z-(--z-popover) enter-fade max-w-80 rounded-lg bg-popover px-3 py-2 text-table break-keep whitespace-pre-line text-popover-foreground shadow-elev-2 [overflow-wrap:anywhere]">
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  </TooltipPrimitive.Provider>
}
