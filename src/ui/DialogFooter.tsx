import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** 작업 창의 버튼 줄(docs/design-tokens.md 「창」). 오른쪽 끝에 주 버튼을 두고, 왼쪽에 둘 글과 버튼에는 mr-auto를 준다. */
export function DialogFooter({ panels, notice, children }: {
  /** 창 안에 회색 패널이 있으면 흰 바탕과 선으로, 없으면 회색 면으로 나눈다. */
  panels?: boolean
  /** 누르기 전에 읽을 경고와 실패 이유. 버튼 바로 위에 놓는다. */
  notice?: ReactNode
  children: ReactNode
}) {
  return <footer className={cn("flex shrink-0 flex-col gap-3 px-5 py-3 text-table", panels ? "border-t border-table-line" : "face-panel rounded-b-lg bg-background")}>
    {notice}
    <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>
  </footer>
}
