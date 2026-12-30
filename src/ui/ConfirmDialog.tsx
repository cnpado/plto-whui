import { useId, useLayoutEffect, useRef, type ReactNode } from "react"
import { Loader2 } from "@/components/icons"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import type { Question } from "@/lib/ask"
import { confirmFocus } from "./confirm-focus"

/** 한 번 더 묻는 창. 무엇을 하는지 제목으로 묻고 같은 동사를 버튼에 쓴다. */
export function ConfirmDialog({ title, body, action, cancel = "취소", alternative, destructive, busy, error, children, onAnswer }: Question & {
  alternative?: { label: string; run: () => void }
  /** 실행하는 중. 끝날 때까지 닫지 못한다. */
  busy?: boolean
  /** 실행하지 못한 이유. 창을 닫지 않고 버튼 위에 보인다. */
  error?: string
  /** 바뀔 대상을 보일 때 */
  children?: ReactNode
  onAnswer: (yes: boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  // Esc가 뒤의 상세 창까지 닫지 않도록 키 입력을 여기서 멈춘다.
  return <dialog ref={dialog} role="alertdialog" aria-labelledby={id} aria-describedby={body ? id + "-body" : undefined}
    onCancel={event => { event.preventDefault(); if (!busy) onAnswer(false) }}
    // Esc를 거듭 누르면 브라우저가 취소를 막아도 닫는다. 답을 기다리는 쪽이 남지 않게 한다.
    onClose={event => { if (!event.currentTarget.open) onAnswer(false) }} onClick={event => event.stopPropagation()}
    onKeyDown={event => {
      event.stopPropagation()
      if (event.key === "Escape" && busy) event.preventDefault()
    }}
    className="visible pointer-events-auto fixed inset-0 m-auto w-[480px] max-w-[calc(100vw-48px)] rounded-lg bg-background p-5 text-body text-foreground shadow-elev-3 enter-dialog backdrop:bg-overlay">
    <h2 id={id} className="text-title font-semibold break-keep">{title}</h2>
    {body && <p id={id + "-body"} className="mt-2 break-keep text-muted-foreground">{body}</p>}
    {children && <div className="mt-4">{children}</div>}
    {error && <Alert variant="destructive" className="mt-4"><AlertDescription>{error}</AlertDescription></Alert>}
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <Button type="button" variant={alternative ? "ghost" : "outline"} className={alternative ? "mr-auto" : undefined}
        {...(alternative ? confirmFocus : {})} disabled={busy} onClick={() => onAnswer(false)}>{cancel}</Button>
      {alternative && <Button type="button" variant="outline" disabled={busy} onClick={alternative.run}>{alternative.label}</Button>}
      <Button type="button" {...(alternative ? {} : confirmFocus)} variant={destructive ? "destructive" : "default"} disabled={busy} aria-busy={busy || undefined} onClick={() => onAnswer(true)}>{busy && <Loader2 className="motion-safe:animate-spin" />}{action}</Button>
    </div>
  </dialog>
}
