import { useEffect, useRef, useState } from "react"
import { CircleCheck, X } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { unreadChanges } from "@/lib/changelog"

export function UpdateDialog() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [notice, setNotice] = useState<{ version: string; seen?: string } | null>(null)
  useEffect(() => {
    function receive(event: Event) {
      const data = (event as CustomEvent).detail
      if (typeof data?.version !== "string" || !unreadChanges(data.seen).length) return
      setNotice(data)
    }
    function request() {
      if (document.visibilityState !== "visible") return
      document.removeEventListener("visibilitychange", request)
      window.dispatchEvent(new Event("whui:request-changelog"))
    }
    window.addEventListener("whui:changelog", receive)
    document.addEventListener("visibilitychange", request)
    request()
    return () => {
      document.removeEventListener("visibilitychange", request)
      window.removeEventListener("whui:changelog", receive)
    }
  }, [])
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    node.showModal()
    return () => node.close()
  }, [notice])
  if (!notice) return null
  const close = () => setNotice(null)
  return (
    <dialog ref={dialog} aria-labelledby="update-title" onCancel={close} onKeyDown={e => e.stopPropagation()}
      className="visible pointer-events-auto fixed inset-0 m-auto w-[480px] max-w-[94vw] rounded-lg bg-background p-0 text-body text-foreground shadow-elev-3 enter-dialog backdrop:bg-overlay">
      <div className="flex max-h-[88vh] flex-col">
        <header className="flex items-center gap-2 py-3 pr-3 pl-5">
          <CircleCheck className="size-5 shrink-0 text-success" aria-hidden />
          <h2 id="update-title" className="text-title font-semibold">PLTO 업데이트 완료</h2>
          <span className="text-label tabular-nums text-muted-foreground">v{notice.version}</span>
          <Button variant="ghost" size="icon" className="ml-auto" aria-label="닫기" onClick={close}><X /></Button>
        </header>
        <ul className="space-y-4 overflow-y-auto overscroll-contain break-keep px-5 pb-4">
          {unreadChanges(notice.seen).map(change => (
            <li key={change.id}>
              <h3 className="font-semibold">{change.title}</h3>
              <p className="mt-1 leading-relaxed text-muted-foreground">{change.body}</p>
            </li>
          ))}
        </ul>
        <footer className="face-panel flex shrink-0 justify-end rounded-b-lg bg-background px-5 py-3">
          <Button className="min-w-20" onClick={close}>닫기</Button>
        </footer>
      </div>
    </dialog>
  )
}
