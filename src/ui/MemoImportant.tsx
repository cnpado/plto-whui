import { useState, type ReactElement } from "react"
import { Check, Flag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import type { Mark } from "./memo-flags"

const date = (at: number) => new Date(at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })

/** 중요 메모 표시. 메모 창, 주문 상세, 주문 표, 상품 메모에서 같은 모양을 쓴다. */
export function ImportantMark({ mark, className }: { mark?: Mark; className?: string }) {
  const label = "중요" + (mark ? " · " + (mark.author || mark.by) + " · " + date(mark.at) : "") + " · 완료 전까지 고정"
  return <Flag role="img" aria-label={label} className={cn("size-4 shrink-0 fill-destructive text-destructive", className)}>
    <title>{label}</title>
  </Flag>
}

export function ImportantToggle({ important, disabled, onToggle }: { important: boolean; disabled?: boolean; onToggle: () => void }) {
  return <Button variant="outline" size="xs" disabled={disabled} onClick={onToggle}
    title={important ? "상단 고정을 해제합니다." : "완료 처리 전까지 모든 직원의 메모 목록 맨 위에 고정합니다."}>
    <Flag className={cn(important && "fill-destructive text-destructive")}/>{important ? "중요 해제" : "중요 표시"}
  </Button>
}

/** 중요 메모를 완료할 때만 모든 직원에게 반영된다는 확인을 거친다. */
export function ConfirmComplete({ important, busy, onConfirm, children }: {
  important: boolean; busy?: boolean; onConfirm: () => void; children: ReactElement<{ onClick?: () => void }>
}) {
  const [open, setOpen] = useState(false)
  if (!important) return <span className="contents" onClickCapture={e => { e.stopPropagation(); onConfirm() }}>{children}</span>
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>{children}</PopoverTrigger>
    <PopoverContent align="end" className="w-72 space-y-3 text-body" onKeyDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
      <div className="space-y-1">
        <strong className="block">중요 메모를 완료할까요?</strong>
        <p className="text-muted-foreground">작업을 모두 마친 경우에만 누르세요. 완료하면 모든 직원에게 완료로 표시되고 상단 고정이 해제됩니다.</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>취소</Button>
        <Button size="sm" disabled={busy} onClick={() => { setOpen(false); onConfirm() }}><Check/>작업 완료</Button>
      </div>
    </PopoverContent>
  </Popover>
}
