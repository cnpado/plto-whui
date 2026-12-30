import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { unreadChanges } from "@/lib/changelog"
import { DialogFrame } from "./DialogFrame"
import { DialogTitle } from "./DialogTitle"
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
    <DialogFrame label="플토 업데이트 완료" onClose={close} className="w-[480px] text-body">
      <div className="flex max-h-[88vh] flex-col">
        <DialogTitle title="플토 업데이트 완료" onClose={close} tools={<span className="mr-auto text-label tabular-nums text-muted-foreground">v{notice.version}</span>} />
        <ul className="space-y-4 overflow-y-auto overscroll-contain break-keep px-5 pb-4">
          {unreadChanges(notice.seen).map(change => (
            <li key={change.id}>
              <h3 className="font-semibold">{change.title}</h3>
              <p className="mt-1 leading-relaxed text-muted-foreground">{change.body}</p>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button {...confirmFocus} onClick={close}>닫기</Button>
        </DialogFooter>
      </div>
    </DialogFrame>
  )
}
