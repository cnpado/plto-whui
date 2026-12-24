import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"
import { addressSource } from "@/bridge/address-search"
import { diag } from "@/lib/diag"
import { PortalContainerContext } from "@/lib/portal"
import { AddressSearch } from "@/ui/AddressSearch"

/*
 * ERP 우편번호 검색 창의 안쪽을 새 화면으로 바꾼다. ERP 화면이 직접 연 창에만 쓰인다(표의 주소 수정은 이 창을 띄우지 않는다).
 * 창과 원본 컨트롤러는 그대로 두므로, 고른 주소는 창을 연 화면이 원래 방식대로 받는다.
 */
type ShadowParts = (host: HTMLElement) => { container: HTMLElement; portal: HTMLElement }
interface View { connected: () => boolean; dispose: () => void }

const views = new Map<HTMLElement, View>()
/** 새 화면을 그리지 못한 창. 원본을 그대로 쓴다. */
const refused = new WeakSet<HTMLElement>()

function mount(content: HTMLElement, modal: HTMLElement, shadowParts: ShadowParts): View | null {
  const source = addressSource(content)
  if (!source) return null
  const host = document.createElement("div")
  content.before(host)
  const { container, portal } = shadowParts(host)
  const root = createRoot(container, {
    onUncaughtError: (e) => {
      diag(`주소 검색 화면 오류 ${String(e)}`)
      refused.add(content)
      setTimeout(() => {
        views.get(content)?.dispose()
        views.delete(content)
      })
    },
  })
  // 창이 열리는 동안에는 입력칸에 포커스를 줄 수 없을 때가 있다. ERP가 창에 준 포커스를 넘겨받는다.
  const focus = () => container.querySelector("input")?.focus()
  modal.addEventListener("focus", focus)
  content.setAttribute("data-whui-replaced", "")
  // 첫 그림을 바로 끝내 원본이나 빈 창이 먼저 보이지 않게 한다.
  flushSync(() => root.render(
    <PortalContainerContext.Provider value={portal}><AddressSearch source={source} /></PortalContainerContext.Provider>,
  ))
  return {
    connected: () => content.isConnected && host.isConnected,
    dispose() {
      modal.removeEventListener("focus", focus)
      root.unmount()
      host.remove()
      content.removeAttribute("data-whui-replaced")
    },
  }
}

export function syncAddressDialog(enabled: boolean, shadowParts: ShadowParts) {
  for (const [content, view] of views) {
    if (enabled && view.connected()) continue
    view.dispose()
    views.delete(content)
  }
  if (!enabled) return
  for (const body of document.querySelectorAll<HTMLElement>(".modal .modal-body.addressSearch")) {
    const content = body.parentElement
    const modal = body.closest<HTMLElement>(".modal")
    if (!content?.matches(".modal-content") || !modal || views.has(content) || refused.has(content)) continue
    const view = mount(content, modal, shadowParts)
    if (view) views.set(content, view)
  }
}
