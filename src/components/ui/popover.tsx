import * as React from "react"
import { Popover as PopoverPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { usePortalContainer } from "@/lib/portal"

function Popover(props: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger(props: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

function PopoverContent({ className, align = "start", sideOffset = 4, ...props }: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  const container = usePortalContainer()
  return (
    <PopoverPrimitive.Portal container={container}>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        className={cn("z-(--z-popover) enter-pop origin-(--radix-popover-content-transform-origin) rounded-lg bg-popover p-3 shadow-elev-2 text-popover-foreground outline-hidden", className)}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
}

/** 여백이 없는 팝오버의 하단 동작. 본문을 스크롤해도 같은 자리에 남긴다. */
function PopoverFooter({ className, ...props }: React.ComponentProps<"footer">) {
  return <footer {...props} className={cn("face-panel flex shrink-0 items-center gap-2 rounded-b-lg bg-background p-2", className)} />
}

export { Popover, PopoverContent, PopoverFooter, PopoverTrigger }
