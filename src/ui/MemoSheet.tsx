import type { ComponentProps, ReactNode } from "react"
import { cn } from "@/lib/utils"

/** 공동 메모와 전화 상담은 같은 자리에 겹쳐 열리므로 외곽과 제목, 작성 영역을 맞춘다. */
export function MemoSheet({ className, ...props }: ComponentProps<"aside">) {
  return <aside {...props} className={cn(
    "enter-right fixed top-13 right-3 z-(--z-sheet) flex h-[640px] max-h-[calc(100vh-64px)] w-96 max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-lg bg-background text-body text-foreground shadow-elev-3",
    className,
  )} />
}

export function MemoHeader({ children }: { children: ReactNode }) {
  return <header className="flex h-11 shrink-0 items-center gap-2 pr-3 pl-4">{children}</header>
}

export function MemoFooter({ children }: { children: ReactNode }) {
  return <footer className="face-panel max-h-[60vh] shrink-0 space-y-2 overflow-y-auto overscroll-contain bg-background px-4 py-3">{children}</footer>
}
