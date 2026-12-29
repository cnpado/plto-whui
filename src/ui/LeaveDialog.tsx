import { useLayoutEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { confirmFocus } from "./confirm-focus"

/** 저장하지 않은 내용이 있을 때 창 바깥을 누르면 묻는다. */
export function LeaveDialog({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  // Esc가 뒤의 상세 창까지 닫지 않도록 키 입력을 여기서 멈춘다.
  return <dialog ref={dialog} role="alertdialog" aria-labelledby="leave-title" aria-describedby="leave-body"
    onCancel={event => { event.preventDefault(); onStay() }} onClick={event => event.stopPropagation()}
    onKeyDown={event => event.stopPropagation()}
    className="visible pointer-events-auto fixed inset-0 m-auto w-[480px] max-w-[calc(100vw-48px)] rounded-lg bg-background p-6 text-body text-foreground shadow-elev-3 enter-dialog backdrop:bg-overlay">
    <h2 id="leave-title" className="text-title font-semibold">저장하지 않고 닫을까요?</h2>
    <p id="leave-body" className="mt-2 text-muted-foreground">수정한 내용이 있습니다. 지금 닫으면 저장되지 않습니다.</p>
    <div className="mt-5 flex justify-end gap-2">
      <Button variant="outline" onClick={onStay}>계속 수정</Button>
      <Button {...confirmFocus} variant="destructive" onClick={onLeave}>저장하지 않고 닫기</Button>
    </div>
  </dialog>
}
