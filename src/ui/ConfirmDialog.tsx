import { useId, useLayoutEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import type { Question } from "@/lib/ask"
import { confirmFocus } from "./confirm-focus"

/** 한 번 더 묻는 창. 무엇을 하는지 제목으로 묻고 같은 동사를 버튼에 쓴다. */
export function ConfirmDialog({ title, body, action, cancel = "취소", destructive, onAnswer }: Question & { onAnswer: (yes: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  // Esc가 뒤의 상세 창까지 닫지 않도록 키 입력을 여기서 멈춘다.
  return <dialog ref={dialog} role="alertdialog" aria-labelledby={id} aria-describedby={body ? id + "-body" : undefined}
    onCancel={event => { event.preventDefault(); onAnswer(false) }}
    // Esc를 거듭 누르면 브라우저가 취소를 막아도 닫는다. 답을 기다리는 쪽이 남지 않게 한다.
    onClose={event => { if (!event.currentTarget.open) onAnswer(false) }} onClick={event => event.stopPropagation()}
    onKeyDown={event => event.stopPropagation()}
    className="visible pointer-events-auto fixed inset-0 m-auto w-[480px] max-w-[calc(100vw-48px)] rounded-lg bg-background p-6 text-body text-foreground shadow-elev-3 enter-dialog backdrop:bg-overlay">
    <h2 id={id} className="text-title font-semibold break-keep">{title}</h2>
    {body && <p id={id + "-body"} className="mt-2 break-keep text-muted-foreground">{body}</p>}
    <div className="mt-5 flex justify-end gap-2">
      <Button variant="outline" onClick={() => onAnswer(false)}>{cancel}</Button>
      <Button {...confirmFocus} variant={destructive ? "destructive" : "default"} onClick={() => onAnswer(true)}>{action}</Button>
    </div>
  </dialog>
}
