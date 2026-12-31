import type { ComponentProps, ReactNode } from "react"
import { cn } from "@/lib/utils"

/** 알림(클레임·메모)과 전화 상담은 같은 자리에 겹쳐 열리므로 외곽과 제목, 작성 영역을 맞춘다. 높이는 화면 아래까지다(2026-12-31 사용자 요청). */
export function MemoSheet({ className, still, ...props }: ComponentProps<"aside"> & { /** 열린 채 내용만 바뀔 때는 다시 미끄러져 들어오지 않는다 */ still?: boolean }) {
  return <aside {...props} className={cn(
    "fixed top-13 right-3 bottom-3 z-(--z-sheet) flex w-96 max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-lg bg-background text-body text-foreground shadow-elev-3",
    !still && "enter-right",
    className,
  )} />
}

export function MemoHeader({ children }: { children: ReactNode }) {
  return <header className="flex h-11 shrink-0 items-center gap-2 pr-3 pl-4">{children}</header>
}

export function MemoFooter({ children }: { children: ReactNode }) {
  return <footer className="face-panel max-h-[60vh] shrink-0 space-y-2 overflow-y-auto overscroll-contain bg-background px-4 py-3">{children}</footer>
}
