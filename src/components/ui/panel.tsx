import type { HTMLAttributes } from "react"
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
  children: React.ReactNode
}) {
  return <div className={layout === "split"
    ? "flex max-h-[calc(100dvh-32px)] flex-col overflow-y-auto sm:h-[520px] sm:flex-row sm:overflow-hidden"
    : cn("flex min-h-0 flex-1 gap-group max-md:flex-col", layout === "window" && "px-window")}>
    {children}
  </div>
}
