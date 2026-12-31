import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { PortalContainerContext } from "@/lib/portal"
import { cn } from "@/lib/utils"
import { dialogSurface, dialogWidth, type DialogSize } from "./DialogFrame"

/**
 * 플토 편집기(CKEditor)를 담는 작업 창. 모양은 DialogFrame과 같다.
 * 편집기의 글꼴 목록과 링크 창은 플토 문서에 직접 그려진다. 브라우저 대화창 위에는 올라오지 못하므로, 겹침 순서만 높은 층(LAYER.editor)에 그린다.
 * 뒤 화면은 inert로 막고, 나중에 생기는 편집기의 목록과 창은 막지 않는다.
 */
export function LayerFrame({ label, onClose, size, keepInteractive, children }: {
  label: string
  /** Esc. 처리 중이라 닫을 수 없으면 비워 둔다. */
  onClose?: () => void
  size: DialogSize
  /** 별도 문서 층에서 열리는 도구는 가리지 않는다. */
  keepInteractive?: (element: Element) => boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [portal, setPortal] = useState<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    const host = (node.getRootNode() as ShadowRoot).host
    let before = document.activeElement
    while (before?.shadowRoot?.activeElement) before = before.shadowRoot.activeElement
    const behind = [...document.body.children].filter((el) => el !== host && !el.hasAttribute("inert") && !el.matches("script, style, link") && !keepInteractive?.(el))
    for (const el of behind) el.setAttribute("inert", "")
    // 창 안의 키 입력이 플토로 가면 Esc가 뒤의 상품 창까지 닫는다.
    const stop = (event: Event) => event.stopPropagation()
    host.addEventListener("keydown", stop)
    node.focus()
    return () => {
      for (const el of behind) el.removeAttribute("inert")
      host.removeEventListener("keydown", stop)
      if (before instanceof HTMLElement && before.isConnected) before.focus()
    }
  }, [keepInteractive])
  return <div className="fixed inset-0 grid place-items-center bg-overlay">
    <div ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
      onKeyDown={(event) => {
        // 열린 목록을 닫는 Esc와 한글 입력을 끝내는 Esc는 창을 닫지 않는다.
        if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing) return
        event.preventDefault()
        onClose?.()
      }}
      className={cn(dialogSurface, dialogWidth[size], "outline-none")}>
      <PortalContainerContext.Provider value={portal}>{children}</PortalContainerContext.Provider>
    </div>
    <div ref={setPortal} />
  </div>
}
