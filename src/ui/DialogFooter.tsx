import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** 작업 창의 버튼 줄(docs/design-tokens.md 「창」). 오른쪽 끝에 주 버튼을 두고, 왼쪽에 둘 글과 버튼에는 mr-auto를 준다. */
export function DialogFooter({ panels, notice, children }: {
  /** 창 안에 회색 패널이 있으면 흰 바탕과 선으로, 없으면 회색 면으로 나눈다. */
  panels?: boolean
  /** 누르기 전에 읽을 경고와 실패 이유. 버튼 바로 위 흰 바탕에 놓는다(색 면을 회색 면에 올리지 않는다). */
  notice?: ReactNode
  children: ReactNode
}) {
  return <footer className={cn("shrink-0 text-table", panels && "border-t border-table-line")}>
    {notice && <div className={cn("flex flex-col gap-3 px-window pt-3 empty:hidden", !panels && "border-t border-table-line pb-3")}>{notice}</div>}
    <div className={cn("flex flex-wrap items-center justify-end gap-related px-window py-3", !panels && "face-panel rounded-b-lg bg-background")}>{children}</div>
  </footer>
}
