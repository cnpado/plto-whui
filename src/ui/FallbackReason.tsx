import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioItem } from "@/components/ui/radio-item"
import { ConfirmDialog } from "./ConfirmDialog"
import { logFallback, markAsked, needsReason, type FallbackKind, type FallbackReason } from "@/lib/fallback-log"
import { DialogFrame } from "./DialogFrame"
import { DialogTitle } from "./DialogTitle"
import { DialogFooter } from "./DialogFooter"

const REASONS: { id: Exclude<FallbackReason, "skip">; label: string }[] = [
  { id: "missing", label: "필요한 기능이 없어요" },
  { id: "hard", label: "찾기 어려워요" },
  { id: "error", label: "오류가 났어요" },
  { id: "habit", label: "원래 화면이 편해요" },
]

/**
 * 원래 화면으로 바꾸기 전에 이유를 묻는다. 전환한 화면에서는 하루에 한 번만 묻는다. 닫거나 Esc를 누르면 전환하지 않는다.
 * ask(종류, 바꾸는 함수)로 부르고, 돌려준 창을 화면에 함께 그린다.
 */
export function useFallbackPrompt() {
  const [pending, setPending] = useState<{ kind: Exclude<FallbackKind, "edit">; go: () => void } | null>(null)
  const ask = (kind: Exclude<FallbackKind, "edit">, go: () => void) => {
    if (!needsReason()) {
      logFallback(kind)
      go()
      return
    }
    setPending({ kind, go })
  }
  const finish = (reason: FallbackReason, note = "") => {
    if (!pending) return
    logFallback(pending.kind, reason, note)
    markAsked()
    setPending(null)
    pending.go()
  }
  const node = pending ? <ReasonDialog table={pending.kind === "table"} onDone={finish} onCancel={() => setPending(null)} /> : null
  return [node, ask] as const
}

function ReasonDialog({ table, onDone, onCancel }: {
  table: boolean
  onDone: (reason: FallbackReason, note?: string) => void
  onCancel: () => void
}) {
  const [reason, choose] = useState<Exclude<FallbackReason, "skip">>()
  const [note, setNote] = useState("")
  const [leaving, setLeaving] = useState(false)
  const help = useId()
  const title = table ? "원래 표로 전환" : "원래 플토 화면으로 전환"
  const close = () => note.trim() ? setLeaving(true) : onCancel()
  return (
    <DialogFrame label={title} onClose={leaving ? undefined : close} className="w-[480px]">
      <div className="flex max-h-[calc(100dvh-32px)] flex-col" data-whui-area="화면 전환">
        <DialogTitle title={title} onClose={close}>
          <p className="text-label text-muted-foreground">전환 이유를 알려 주시면 새 화면을 개선하는 데 참고합니다.</p>
        </DialogTitle>
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 pt-1 pb-5">
          <RadioGroup aria-label="전환 이유" className="flex flex-col gap-1">
            {REASONS.map(r => (
              <RadioItem key={r.id} checked={reason === r.id} onSelect={() => choose(r.id)}>{r.label}</RadioItem>
            ))}
          </RadioGroup>
          <label className="block text-table">
            추가 의견 <span className="text-label text-muted-foreground">(선택)</span>
            <Input aria-describedby={help} className="mt-2" maxLength={100} value={note} onChange={e => setNote(e.target.value)} />
          </label>
          <p id={help} className="-mt-2 flex flex-wrap justify-between gap-1 text-label text-muted-foreground">
            <span>고객 정보는 적지 마세요.</span><span className="tabular-nums">{note.length} / 100자</span>
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onDone("skip")}>의견 없이 전환</Button>
          <Button disabled={!reason} onClick={() => reason && onDone(reason, note)}>의견 남기고 전환</Button>
        </DialogFooter>
      </div>
      {leaving && <ConfirmDialog title="작성한 의견을 지울까요?" body="의견을 보내지 않고 현재 화면에 남습니다."
        action="지우고 닫기" cancel="계속 수정" destructive onAnswer={discard => discard ? onCancel() : setLeaving(false)} />}
    </DialogFrame>
  )
}
