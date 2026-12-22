import { useLayoutEffect } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, ChevronUp, HelpCircle, Image, Loader2, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"

const selector = ".prodform_add button.btn[type=button][ng-click]"
const disabled = (el: HTMLButtonElement) => el.matches(":disabled,.disabled,[aria-disabled=true]")

// 원본에 표시된 아이콘 상태를 읽는다. 에디터·업로드 등 자체 동작이 있는 컨트롤은 건드리지 않는다.
const visible = (el: Element) => !el.matches(".ng-hide,.hide,[hidden],[aria-hidden=true]") &&
  (!(el instanceof HTMLElement) || el.style.display !== "none")

function describe(button: HTMLButtonElement) {
  if (!button.matches(selector) || !visible(button) ||
      button.closest(".cke,.note-editor,.imgbox,.dropdown,.btn-group,[contenteditable=true]") ||
      button.matches("[data-toggle],[ngf-select],[uib-popover]")) return
  if (button.matches(".btn-link")) {
    const arrows = [...button.children].filter(visible)
    if (arrows.length !== 1 || !arrows[0].matches("i.icon-arrow-up32,i.icon-arrow-down32")) return
    const expanded = arrows[0].matches(".icon-arrow-up32")
    const section = button.closest("tr")?.querySelector(":scope > th")?.textContent?.trim() || "옵션"
    return { Icon: expanded ? ChevronUp : ChevronDown, expanded, label: section + (expanded ? " 접기" : " 펼치기") }
  }
  const text = button.textContent?.trim()
  const icon = button.firstElementChild
  if (button.children.length > 1 || (icon && !icon.matches("i.fa-search,i.fa-remove,i.ico-image-hosting,i.fa-spinner,strong:only-child"))) return
  const busy = !!icon?.matches(".fa-spinner") && visible(icon)
  const Icon = busy ? Loader2 : icon?.matches(".fa-search") ? Search : icon?.matches(".fa-remove") ? X :
    icon?.matches(".ico-image-hosting") ? Image : text === "도움말" ? HelpCircle : undefined
  const label = text || button.getAttribute("aria-label") || button.title ||
    (Icon === Search ? "검색" : Icon === X ? "선택 해제" : "")
  if (!label) return
  return { text, label, Icon, busy }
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
  const { text, label, Icon, expanded, busy } = description
  const tooltip = button.getAttribute("uib-tooltip")
  const title = button.title || (tooltip && !tooltip.includes("{{") ? tooltip : !text ? label : undefined)
  return <Button aria-label={label} title={title} aria-expanded={expanded} aria-busy={busy || undefined}
    disabled={disabled(button) || busy}
    variant={button.matches(".btn-primary,.btn-success,.btn-info") ? "default" : button.matches(".btn-danger") ? "destructive" : "outline"}
    className={button.closest(".input-group-btn,.form-valid-check-input-group") && !button.closest(".table-gmp") && text ? "h-9" : undefined}
    size={expanded !== undefined ? "icon-sm" : !text ? "icon" : button.matches(".btn-xs,.btn-sm") ? "sm" : "default"}
    onClick={event => {
      event.stopPropagation()
      const current = describe(button)
      if (button.isConnected && !disabled(button) && current && !current.busy) button.click()
    }}>
    {Icon && <Icon className={busy ? "animate-spin" : undefined}/>}{text}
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
