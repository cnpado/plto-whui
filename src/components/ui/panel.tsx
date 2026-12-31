import { useState, type ComponentProps, type HTMLAttributes, type ReactNode } from "react"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, usePanelRef } from "./resizable"
import { cn } from "@/lib/utils"

// 정보와 조건은 같은 면과 여백을 쓴다. 목록은 각 줄이, 창 끝에 닿는 도구는 자체 머리와 본문이 여백을 맡는다.
const layouts = {
  inset: "rounded-lg p-panel",
  list: "rounded-lg",
  edge: "",
  info: "p-panel",
}

export function SupportPanel({ as: Tag = "aside", layout = "inset", className, ...props }: HTMLAttributes<HTMLElement> & {
  as?: "aside" | "section" | "nav" | "dl" | "ul" | "div"
  layout?: keyof typeof layouts
}) {
  return <Tag {...props} className={cn("face-panel bg-background", layouts[layout], className)} />
}

/** 왼쪽 정보·조건·목록과 오른쪽 주 작업. 좁아지면 원래 순서로 쌓는다. */
export function TaskColumns({ layout = "content", children }: {
  layout?: "content" | "window" | "split"
  children: ReactNode
}) {
  return <div className={layout === "split"
    ? "flex max-h-[calc(100dvh-32px)] flex-col overflow-y-auto sm:h-[520px] sm:flex-row sm:overflow-hidden"
    : cn("flex min-h-0 flex-1 gap-group max-md:flex-col", layout === "window" && "px-window")}>
    {children}
  </div>
}

type Sizing = Pick<ComponentProps<typeof ResizablePanelGroup>, "id" | "defaultLayout" | "onLayoutChanged">

/** 목록 옆 상세. 접기·다시 열기·폭 제한은 한 곳에서 처리하고 저장하던 레이아웃 키는 그대로 받는다. */
export function DetailLayout({ layout, embedded, initialWidth = 380, minimum = 480, list, detail }: {
  layout?: Sizing
  embedded?: boolean
  initialWidth?: number
  minimum?: number | string
  list: (actions: { detailCollapsed: boolean; onOpenDetail: () => void }) => ReactNode
  /** 상세가 필요할 때만 손잡이와 패널을 붙여도 표와 편집 상태는 유지한다. */
  detail?: (collapse: () => void) => ReactNode
}) {
  const panel = usePanelRef()
  const [collapsed, setCollapsed] = useState(false)
  return <ResizablePanelGroup {...layout} orientation="horizontal"
    className={cn("bg-background", embedded && "overflow-hidden rounded-md")}>
    <ResizablePanel id={layout?.id && "table"} minSize={minimum}>
      {list({ detailCollapsed: !!detail && collapsed, onOpenDetail: () => panel.current?.expand() })}
    </ResizablePanel>
    {detail && <ResizableHandle />}
    {detail && <ResizablePanel id={layout?.id && "detail"} panelRef={panel} groupResizeBehavior="preserve-pixel-size"
      defaultSize={initialWidth} minSize={320} maxSize={720} collapsible collapsedSize={0}
      onResize={size => setCollapsed(size.inPixels < 1)}>
      {detail(() => panel.current?.collapse())}
    </ResizablePanel>}
  </ResizablePanelGroup>
}
