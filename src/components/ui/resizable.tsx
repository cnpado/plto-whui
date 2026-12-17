/*
 * shadcn/ui Resizable (react-resizable-panels v4).
 * 나뉜 칸 사이 1px 선이 손잡이다. 마우스를 올리거나 끄는 동안·키보드 초점일 때 선이 브랜드 색으로 굵어진다.
 * 크기: 숫자는 px, 단위 없는 문자열은 %.
 */
import * as React from "react"
import * as ResizablePrimitive from "react-resizable-panels"

import { cn } from "@/lib/utils"

// 패널을 접거나 언마운트하지 않고 첫 칸만 보여 상세 폭과 메모 초안을 보존한다.
// Panel의 className은 내부 div에 붙으므로 바깥 flex 항목은 Group에서 지정한다.
function ResizablePanelGroup({ className, firstOnly, ...props }: ResizablePrimitive.GroupProps & { firstOnly?: boolean }) {
  return <ResizablePrimitive.Group data-slot="resizable-panel-group" className={cn(
    "h-full w-full",
    firstOnly && "[&>[data-panel]:first-child]:flex-1! [&>[data-panel]:not(:first-child)]:hidden! [&>[data-slot=resizable-handle]]:hidden!",
    className,
  )} {...props} />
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
        "relative z-10 shrink-0 bg-border outline-none",
        "aria-[orientation=vertical]:w-px aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full",
        // 올리거나 끌 때 보이는 3px 선(끄는 자리 넓이는 라이브러리가 정한다: 마우스 10px)
        "after:absolute after:content-['']",
        "aria-[orientation=vertical]:after:inset-y-0 aria-[orientation=vertical]:after:-left-px aria-[orientation=vertical]:after:w-[3px]",
        "aria-[orientation=horizontal]:after:inset-x-0 aria-[orientation=horizontal]:after:-top-px aria-[orientation=horizontal]:after:h-[3px]",
        "data-[separator=hover]:after:bg-brand/60 data-[separator=active]:after:bg-brand data-[separator=focus]:after:bg-brand",
        className,
      )}
      {...props}
    />
  )
}

export { ResizablePanelGroup, ResizablePanel, ResizableHandle }
export type { PanelImperativeHandle } from "react-resizable-panels"
export { usePanelRef, useDefaultLayout } from "react-resizable-panels"
