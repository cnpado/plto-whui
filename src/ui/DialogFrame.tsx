import { useLayoutEffect, useRef, type ReactNode, type SyntheticEvent } from "react"
import { cn } from "@/lib/utils"

const stop = (event: SyntheticEvent) => event.stopPropagation()

/**
 * 새 화면의 작업 창. 브라우저 대화창이라 뒤 화면은 눌리지 않는다.
 * 키 입력은 여기서 멈춘다. ERP 창 위에 떠 있을 때 Esc가 뒤 창까지 닫지 않게 한다.
 */
export function DialogFrame({ label, onClose, className, children }: {
  label: string
  /** Esc. 처리 중이라 닫을 수 없으면 비워 둔다. */
  onClose?: () => void
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onClose?.()
      }}
      onClick={stop}
      onDoubleClick={stop}
      onKeyDown={(event) => {
        event.stopPropagation()
        // Esc를 거듭 누르면 브라우저가 취소를 막아도 닫는다. 처리 중에는 키부터 막는다.
        if (event.key === "Escape" && !onClose) event.preventDefault()
      }}
      className={cn(
        "visible pointer-events-auto fixed inset-0 m-auto max-w-[calc(100vw-32px)] overflow-hidden rounded-lg bg-background p-0 text-table text-foreground shadow-elev-3 backdrop:bg-overlay",
        className,
      )}
    >
      {children}
    </dialog>
  )
}
