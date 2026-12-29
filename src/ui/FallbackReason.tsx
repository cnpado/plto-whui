import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { logFallback, markAsked, needsReason, type FallbackKind, type FallbackReason } from "@/lib/fallback-log"

const REASONS: { id: Exclude<FallbackReason, "skip">; label: string }[] = [
  { id: "missing", label: "필요한 기능이 없어요" },
  { id: "hard", label: "찾기 어려워요" },
  { id: "error", label: "오류가 났어요" },
  { id: "habit", label: "원래 화면이 편해요" },
]

/**
 * 원래 화면으로 바꾸기 전에 이유를 묻는다. 같은 화면에서는 하루 한 번만 묻고, 무엇을 고르든(건너뛰기·Esc 포함) 바로 바꾼다.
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
  const node = pending ? <ReasonDialog onDone={finish} /> : null
  return [node, ask] as const
}

function ReasonDialog({ onDone }: { onDone: (reason: FallbackReason, note?: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [note, setNote] = useState("")
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog ref={dialog} aria-label="원래 화면으로 바꾸는 이유"
      onCancel={(e) => { e.preventDefault(); onDone("skip", note) }}
      onKeyDown={(e) => e.stopPropagation()}
      className="visible pointer-events-auto fixed inset-0 m-auto w-[480px] max-w-[94vw] rounded-lg bg-background p-0 text-body text-foreground shadow-elev-3 enter-dialog backdrop:bg-overlay">
      <div className="space-y-4 p-5">
        <div className="space-y-1">
          <strong className="block text-title font-semibold">원래 화면으로 바꾸는 이유가 있나요?</strong>
          <p className="text-label text-muted-foreground">새 화면을 고치는 데 씁니다. 이 화면에서는 오늘 한 번만 묻습니다.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {REASONS.map((r) => (
            <Button key={r.id} variant="outline" onClick={() => onDone(r.id, note)}>{r.label}</Button>
          ))}
        </div>
        <label className="block text-label text-muted-foreground">
          무엇이 필요했나요? (선택, 고객 정보는 적지 마세요)
          <Input className="mt-2" maxLength={100} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="flex justify-end">
          <Button variant="ghost" onClick={() => onDone("skip", note)}>건너뛰기</Button>
        </div>
      </div>
    </dialog>
  )
}
