import { useState, type ReactElement, type ReactNode } from "react"
import { AtSign, Check, Pin, PinOff, StickyNote, type LucideIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { confirmFocus } from "./confirm-focus"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { MEMO_LEVEL_LABEL, type Mark, type MemoLevel } from "./memo-flags"

const date = (at: number) => new Date(at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })

const DOT: Record<MemoLevel, string> = { pinned: "bg-danger", mention: "", open: "bg-memo-open", done: "bg-subtle-foreground" }
const BADGE: Record<MemoLevel, string> = {
  pinned: "bg-danger-fill text-danger-fg", mention: "bg-danger-fill text-danger-fg",
  open: "bg-memo-open-fill text-memo-open-fg", done: "bg-muted text-muted-foreground",
}

/**
 * 메모 알림 점. 메모 창과 상세의 탭, 업무 탭 줄의 메모 버튼처럼 「메모」라는 이름 옆에서만 쓴다.
 * 주문·상품 상태 점과 함께 놓이는 표와 메모 목록에는 MemoIcon을 쓴다.
 * 고정은 빨강, 진행 중은 주황, 태그는 속이 빈 빨간 고리(점과 같은 크기), 완료·확인함은 회색이다.
 */
export function MemoDot({ level, label, className }: { level: MemoLevel | "pinnedMention"; label?: string; className?: string }) {
  const text = label ?? (level === "pinnedMention" ? "고정 메모와 미확인 멘션 있음" : MEMO_LEVEL_LABEL[level])
  return <span role="img" aria-label={text} title={text}
    className={cn("size-2 shrink-0 rounded-full",
      level === "pinnedMention" || level === "mention" ? "border-2 border-danger" : DOT[level], className)}/>
}

const ICON: Record<MemoLevel, [LucideIcon, string]> = {
  pinned: [Pin, "text-danger"], mention: [AtSign, "text-danger"],
  open: [StickyNote, "text-memo-open"], done: [StickyNote, "text-subtle-foreground"],
}

/** 메모 상태 아이콘. 상태 점과 나란히 놓이는 표와 메모 목록에서 모양만으로 메모임을 알아보게 한다. */
export function MemoIcon({ level, label, className }: { level: MemoLevel; label?: string; className?: string }) {
  const [Icon, tone] = ICON[level]
  const text = label ?? MEMO_LEVEL_LABEL[level]
  return <Icon role="img" aria-label={text} className={cn("size-4 shrink-0", tone, className)}><title>{text}</title></Icon>
}

/** 상태 글자 배지. 색은 점과 같은 단계를 따른다. 본문의 @이름(tag)은 다른 직원에게 보낸 것도 있어 주황을 쓴다. */
export function MemoBadge({ level, children, className, tag=false }: { level: MemoLevel; children: ReactNode; className?: string; tag?:boolean }) {
  return <Badge variant="secondary" className={cn("h-5 gap-1 rounded px-2 text-caption font-medium", BADGE[tag && level === "mention" ? "open" : level], className)}>
    {(tag || level === "mention") && <AtSign className="size-3"/>}{children}
  </Badge>
}

/** 중요(고정) 메모 표시. 빨간 점이며 누가 언제 고정했는지 알려 준다. */
export function ImportantMark({ mark, className }: { mark?: Mark; className?: string }) {
  const label = "중요" + (mark ? " · " + (mark.author || mark.by) + " · " + date(mark.at) : "") + " · 완료 전까지 고정"
  return <MemoDot level="pinned" label={label} className={className}/>
}

export function ImportantToggle({ important, disabled, onToggle }: { important: boolean; disabled?: boolean; onToggle: () => void }) {
  return <Button variant="outline" size="xs" disabled={disabled} onClick={onToggle}
    title={important ? "상단 고정을 해제합니다." : "완료 처리 전까지 모든 직원의 메모 목록 맨 위에 고정합니다."}>
    {important ? <PinOff/> : <Pin/>}{important ? "중요 해제" : "중요 표시"}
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
    <PopoverContent align="end" className="w-72 space-y-3 text-body" onOpenAutoFocus={e => e.preventDefault()}
      onKeyDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
      <div className="space-y-1">
        <strong className="block">중요 메모를 완료할까요?</strong>
        <p className="text-muted-foreground">작업을 모두 마친 경우에만 누르세요. 완료하면 모든 직원에게 완료로 표시되고 상단 고정이 해제됩니다.</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>취소</Button>
        <Button {...confirmFocus} size="sm" disabled={busy} onClick={() => { setOpen(false); onConfirm() }}><Check/>작업 완료</Button>
      </div>
    </PopoverContent>
  </Popover>
}
