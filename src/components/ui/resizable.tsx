/*
 * shadcn/ui Resizable (react-resizable-panels v4).
 * 나뉜 칸 사이가 손잡이다. 평소에는 보이지 않고, 마우스를 올리거나 끄는 동안·키보드 초점일 때 잡는 자리가 옅은 면으로 드러난다.
 * 크기: 숫자는 px, 단위 없는 문자열은 %.
 */
import * as React from "react"
import * as ResizablePrimitive from "react-resizable-panels"

import { cn } from "@/lib/utils"

function ResizablePanelGroup({ className, ...props }: ResizablePrimitive.GroupProps) {
  return <ResizablePrimitive.Group data-slot="resizable-panel-group" className={cn("h-full w-full", className)} {...props} />
}

function ResizablePanel({ className, ...props }: ResizablePrimitive.PanelProps) {
  return <ResizablePrimitive.Panel data-slot="resizable-panel" className={cn("min-h-0 min-w-0", className)} {...props} />
}

function ResizableHandle({ className, ...props }: ResizablePrimitive.SeparatorProps) {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      className={cn(
        // 가로로 나눈 묶음: 세로선(aria-orientation=vertical) / 세로로 나눈 묶음: 가로선
        "relative z-10 shrink-0 bg-transparent outline-none",
        "aria-[orientation=vertical]:w-2 aria-[orientation=horizontal]:h-2 aria-[orientation=horizontal]:w-full",
        // 올리거나 끌 때 보이는 8px 면(끄는 자리 넓이는 라이브러리가 정한다: 마우스 10px)
        "after:absolute after:rounded-full after:transition-colors after:content-['']",
        "aria-[orientation=vertical]:after:inset-y-0 aria-[orientation=vertical]:after:left-0 aria-[orientation=vertical]:after:w-2",
        "aria-[orientation=horizontal]:after:inset-x-0 aria-[orientation=horizontal]:after:top-0 aria-[orientation=horizontal]:after:h-2",
        "data-[separator=hover]:after:bg-field-hover data-[separator=active]:after:bg-ring-soft focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring data-[separator=focus]:after:ring-2 data-[separator=focus]:after:ring-inset data-[separator=focus]:after:ring-ring",
        className,
      )}
      {...props}
    />
  )
}

export { ResizablePanelGroup, ResizablePanel, ResizableHandle }
export type { PanelImperativeHandle } from "react-resizable-panels"
export { usePanelRef, useDefaultLayout } from "react-resizable-panels"
