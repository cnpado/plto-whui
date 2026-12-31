import type { ReactNode } from "react"
import { X } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** 작업 창의 제목 줄. 오른쪽 끝에 32px 닫기 버튼을 둔다(docs/design-tokens.md 「창」). */
export function DialogTitle({ title, onClose, disabled, tools, children }: {
  title: string
  onClose: () => void
  /** 처리 중이라 닫을 수 없음 */
  disabled?: boolean
  /** 제목과 닫기 사이에 둘 글, 찾기 칸, 28px 버튼 */
  tools?: ReactNode
  /** 제목 아래 설명 */
  children?: ReactNode
}) {
  return <header className="shrink-0 py-3 pr-3 pl-5">
    <div className="flex items-center justify-between gap-3">
      <h2 className={cn("truncate text-title font-semibold", tools ? "shrink-0" : "min-w-0")}>{title}</h2>
      {tools && <div className="flex min-w-0 flex-1 items-center justify-end gap-3">{tools}</div>}
      <Button type="button" variant="ghost" size="icon" aria-label="닫기" disabled={disabled} onClick={onClose}><X /></Button>
    </div>
    {children && <div className="pr-2">{children}</div>}
  </header>
}
