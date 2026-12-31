import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { unreadChanges } from "@/lib/changelog"
import { WorkDialog } from "./DialogFrame"
import { DialogFooter } from "./DialogFooter"
import { confirmFocus } from "./confirm-focus"

export function UpdateDialog() {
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
  if (!notice) return null
  const close = () => setNotice(null)
  return (
    <WorkDialog title="플토 업데이트 완료" onClose={close} size="short"
      tools={<span className="mr-auto text-label tabular-nums text-muted-foreground">v{notice.version}</span>}>
      <ul className="space-y-group overflow-y-auto overscroll-contain break-keep px-window pb-window text-body">
        {unreadChanges(notice.seen).map(change => (
          <li key={change.id}>
            <h3 className="type-section">{change.title}</h3>
            <p className="mt-1 text-body text-muted-foreground">{change.body}</p>
          </li>
        ))}
      </ul>
      <DialogFooter>
        <Button {...confirmFocus} onClick={close}>닫기</Button>
      </DialogFooter>
    </WorkDialog>
  )
}
