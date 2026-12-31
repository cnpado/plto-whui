import { useState, useSyncExternalStore, type ReactElement, type ReactNode } from "react"
import { timeText } from "@/lib/date"
import { AtSign, Check, Megaphone, Pin, StickyNote, type Icon } from "@/components/icons"
import { Badge } from "@/components/ui/badge"
import { CellIconButton } from "@/components/ui/cell-button"
import { Button } from "@/components/ui/button"
import { confirmFocus } from "./confirm-focus"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { MEMO_LEVEL_LABEL, type Mark, type MemoLevel, type MemoCellSource } from "@/lib/activity"

/** 표의 메모 칸. 메모가 있으면 상태 아이콘(mark)을, 없으면 마우스를 올렸을 때만 옅은 메모 아이콘을 보인다. */
const noSubscription = () => () => {}
const noLevel = () => undefined

export function MemoCell({ source }: { source: MemoCellSource | null }) {
  const level = useSyncExternalStore(source?.subscribe ?? noSubscription, source?.level ?? noLevel)
  if (!source) return null
  const label = source.label + (level ? " · " + MEMO_LEVEL_LABEL[level] : " 열기")
  return <CellIconButton className="group/memo mx-auto flex" disabled={source.disabled}
    title={label} aria-label={label} onKeyDown={e => e.stopPropagation()} onClick={source.open}>
    {level ? <MemoIcon level={level} label={label} /> :
      <StickyNote className="size-4 opacity-0 group-hover/memo:opacity-100 group-focus-visible/memo:opacity-100" />}
  </CellIconButton>
}

const date = timeText

const DOT: Record<MemoLevel, string> = { notice: "bg-danger", pinned: "bg-danger", mention: "", open: "bg-memo-open", done: "bg-subtle-foreground" }
const BADGE: Record<MemoLevel, string> = {
  notice: "bg-danger-fill text-danger-fg", pinned: "bg-danger-fill text-danger-fg", mention: "bg-danger-fill text-danger-fg",
  open: "bg-memo-open-fill text-memo-open-fg", done: "bg-muted text-muted-foreground",
}

/**
 * 메모 알림 점. 메모 창과 상세의 탭, 업무 탭 줄의 메모 버튼처럼 「메모」라는 이름 옆에서만 쓴다.
 * 주문·상품 상태 점과 함께 놓이는 표와 메모 목록에는 MemoIcon을 쓴다.
 * 고정은 빨강, 미완료는 주황, 태그는 속이 빈 빨간 고리(점과 같은 크기), 완료·확인함은 회색이다.
 */
export function MemoDot({ level, label, className }: { level: MemoLevel | "pinnedMention"; label?: string; className?: string }) {
  const text = label ?? (level === "pinnedMention" ? "고정 메모와 미확인 멘션 있음" : MEMO_LEVEL_LABEL[level])
  return <span role="img" aria-label={text} title={text}
    className={cn("size-2 shrink-0 rounded-full",
      level === "pinnedMention" || level === "mention" ? "border-2 border-danger" : DOT[level], className)}/>
}

const ICON: Record<MemoLevel, [Icon, string]> = {
  notice: [Megaphone, "text-danger-fg"], pinned: [Pin, "text-danger-fg"], mention: [AtSign, "text-danger-fg"],
  open: [StickyNote, "text-memo-open-fg"], done: [StickyNote, "text-neutral-fg"],
}

/** 메모 상태 아이콘. 상태 점과 나란히 놓이는 표와 메모 목록에서 모양만으로 메모임을 알아보게 한다. */
export function MemoIcon({ level, label, className }: { level: MemoLevel; label?: string; className?: string }) {
  const [Icon, tone] = ICON[level]
  const text = label ?? MEMO_LEVEL_LABEL[level]
  return <Icon role="img" aria-label={text} className={cn("size-4 shrink-0", tone, className)}><title>{text}</title></Icon>
}

/** 상태 글자 배지. 색은 점과 같은 단계를 따른다. 본문의 @이름(tag)은 다른 직원에게 보낸 것도 있어 주황을 쓴다. */
export function MemoBadge({ level, children, className, tag=false }: { level: MemoLevel; children: ReactNode; className?: string; tag?:boolean }) {
  return <Badge className={cn(BADGE[tag && level === "mention" ? "open" : level], className)}>
    {(tag || level === "mention") && <AtSign className="size-3"/>}{children}
  </Badge>
}

/** 고정한 메모의 아이콘(공지는 확성기, 진행 중은 핀). 누가 언제 고정했는지 알려 준다. */
export function PinnedMark({ mark, notice, className }: { mark?: Mark; notice?: boolean; className?: string }) {
  const label = (notice ? "공지" : "진행 중") + (mark ? " · " + (mark.author || mark.by) + " · " + date(mark.at) : "") + (notice ? " · 확인할 때까지 강조" : " · 완료 전까지 고정")
  return <MemoIcon level={notice ? "notice" : "pinned"} label={label} className={className}/>
}

/** 고정 종류. 빈 값은 고정하지 않음 */
export type PinKind = "" | "progress" | "notice"

/** 고정을 켜고 끄는 핀 단추. 플레이오토 주문·상품 메모는 진행 중으로만 고정하므로 이것만 쓴다. */
export function PinButton({ on, disabled, onToggle }: { on: boolean; disabled?: boolean; onToggle: () => void }) {
  return <Button variant="ghost" size="sm" className="aria-pressed:bg-field-hover" aria-pressed={on} disabled={disabled}
    title={on ? "누르면 모든 직원의 고정에서 내립니다" : "모든 직원의 메모 창 위에 고정합니다"} onClick={onToggle}>
    <Pin className={on ? "fill-current" : undefined}/>고정
  </Button>
}

/** 고정을 켜면 「진행 중」과 「공지」 중 하나를 고른다. 둘은 함께 쓸 수 없고, 켤 때는 진행 중으로 시작한다. */
export function PinControl({ kind, disabled, noNotice, onChange }: {
  kind: PinKind; disabled?: boolean; /** 공지를 고를 수 없는 이유 */ noNotice?: string; onChange: (kind: PinKind) => void
}) {
  return <div className="flex items-center gap-1">
    <PinButton on={!!kind} disabled={disabled} onToggle={() => onChange(kind ? "" : "progress")}/>
    {kind && <ToggleGroup type="single" variant="segmented" aria-label="고정 종류" value={kind} disabled={disabled} title={noNotice}
      onValueChange={next => { if (next) onChange(next as PinKind) }}>
      <ToggleGroupItem value="progress" title="완료할 때까지 모든 직원에게 강조합니다">진행 중</ToggleGroupItem>
      <ToggleGroupItem value="notice" disabled={disabled || !!noNotice} title="직원마다 확인했습니다를 누를 때까지 강조합니다">공지</ToggleGroupItem>
    </ToggleGroup>}
  </div>
}

/** 고정한 메모를 완료할 때만 모든 직원에게 반영된다는 확인을 거친다. */
export function ConfirmComplete({ important, notice, busy, onConfirm, children }: {
  important: boolean; /** 공지를 내릴 때 */ notice?: boolean; busy?: boolean; onConfirm: () => void; children: ReactElement<{ onClick?: () => void }>
}) {
  const [open, setOpen] = useState(false)
  if (!important && !notice) return <span className="contents" onClickCapture={e => { e.stopPropagation(); onConfirm() }}>{children}</span>
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>{children}</PopoverTrigger>
    <PopoverContent align="end" className="w-72 space-y-3 text-body" onOpenAutoFocus={e => e.preventDefault()}
      onKeyDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
      <div className="space-y-1">
        <strong className="block">{notice ? "공지를 종료할까요?" : "진행 중인 메모를 완료할까요?"}</strong>
        <p className="text-muted-foreground">{notice ? "모든 직원의 공지에서 내려가고 완료된 메모로 옮겨집니다." : "작업을 모두 마친 경우에만 누르세요. 완료하면 모든 직원에게 완료로 표시되고 상단 고정이 해제됩니다."}</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>취소</Button>
        <Button {...confirmFocus} size="sm" disabled={busy} onClick={() => { setOpen(false); onConfirm() }}><Check/>{notice ? "공지 종료" : "작업 완료"}</Button>
      </div>
    </PopoverContent>
  </Popover>
}
