import { useLayoutEffect } from "react"
import { createPortal } from "react-dom"
import { HelpCircle, Image, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"

const selector = ".prodform_add button.btn[type=button][ng-click]"
const disabled = (el: HTMLButtonElement) => el.matches(":disabled,.disabled,[aria-disabled=true]")

// 에디터, 업로드, 토글, 진행 표시와 드롭다운은 원본이 자체 상태를 관리한다.
function describe(button: HTMLButtonElement) {
  if (!button.matches(selector) || button.closest(".cke,.note-editor,.imgbox,.dropdown,.btn-group,[contenteditable=true]") ||
      button.matches(".ng-hide,.hide,[hidden],[aria-hidden=true],[data-toggle],[ngf-select],[uib-popover],.btn-link") ||
      button.style.display === "none") return
  const text = button.textContent?.trim()
  const icon = button.firstElementChild
  if (button.children.length > 1 || (icon && !icon.matches("i.fa-search,i.fa-remove,i.ico-image-hosting"))) return
  const Icon = icon?.matches(".fa-search") ? Search : icon?.matches(".fa-remove") ? X :
    icon?.matches(".ico-image-hosting") ? Image : text === "도움말" ? HelpCircle : undefined
  const label = text || button.getAttribute("aria-label") || button.title ||
    (Icon === Search ? "검색" : Icon === X ? "선택 해제" : "")
  if (!label) return
  return { text, label, Icon }
}

function ProductButton({ button }: { button: HTMLButtonElement }) {
  const description = describe(button)
  const replace = !!description
  useLayoutEffect(() => {
    if (!replace) return
    button.setAttribute("data-whui-replaced", "")
    return () => button.removeAttribute("data-whui-replaced")
  }, [button, replace])
  if (!description) return null
  const { text, label, Icon } = description
  return <Button aria-label={label} title={button.title || (!text ? label : undefined)}
    disabled={disabled(button)}
    variant={button.matches(".btn-primary,.btn-success,.btn-info") ? "default" : button.matches(".btn-danger") ? "destructive" : "outline"}
    size={!text ? "icon" : button.matches(".btn-xs,.btn-sm") ? "sm" : "default"}
    onClick={event => {
      event.stopPropagation()
      if (button.isConnected && !disabled(button) && describe(button)) button.click()
    }}>
    {Icon && <Icon/>}{text}
  </Button>
}

// Angular가 탭의 양식을 다시 만들 때도 원본 버튼 옆에만 붙인다. 같은 창의 스타일 시트를 공유한다.
export function productButtons(panel: HTMLElement, container: HTMLElement) {
  const hosts = new Map<HTMLButtonElement, { host: HTMLElement; key: string }>()
  const css = (container.getRootNode() as ShadowRoot).querySelector("style")
  let sheet: CSSStyleSheet | undefined
  if (css && typeof CSSStyleSheet !== "undefined" && "replaceSync" in CSSStyleSheet.prototype) {
    sheet = new CSSStyleSheet()
    sheet.replaceSync(css.textContent ?? "")
  }
  let seq = 0
  return {
    render() {
      for (const [button, { host }] of hosts) {
        if (panel.contains(button) && host.previousElementSibling === button && describe(button)) continue
        host.remove()
        hosts.delete(button)
      }
      for (const button of panel.querySelectorAll<HTMLButtonElement>(selector)) {
        if (hosts.has(button) || !describe(button)) continue
        const host = document.createElement("span")
        host.style.display = "inline-flex"
        host.style.verticalAlign = "middle"
        if (button.matches(".ml-10,.ml-5")) host.style.marginLeft = button.matches(".ml-10") ? "8px" : "4px"
        if (button.matches(".mb-5")) host.style.marginBottom = "4px"
        const root = host.attachShadow({ mode: "open" })
        if (sheet) root.adoptedStyleSheets = [sheet]
        else if (css) root.append(css.cloneNode(true))
        button.after(host)
        hosts.set(button, { host, key: String(++seq) })
      }
      return Array.from(hosts, ([button, { host, key }]) =>
        createPortal(<ProductButton button={button}/>, host.shadowRoot!, key))
    },
    dispose() {
      for (const { host } of hosts.values()) host.remove()
      hosts.clear()
    },
  }
}
