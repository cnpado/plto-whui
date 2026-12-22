import { useLayoutEffect, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { createRoot } from "react-dom/client"
import { X } from "lucide-react"
import { productControls } from "./product-controls"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { currentDetail, modalTarget, type DetailTarget } from "@/bridge/detail-target"
import { PortalContainerContext } from "@/lib/portal"
import { Memos } from "@/ui/DetailPanel"
import { MemoDot } from "@/ui/MemoImportant"
import { MEMO_LEVEL_LABEL, targetLevel, useMemoFlags } from "@/ui/memo-flags"

type ShadowParts = (host: HTMLElement) => { container: HTMLElement; portal: HTMLElement }
type Parts = {
  nav: HTMLElement
  panel: HTMLElement
  footer: HTMLElement
  close: HTMLButtonElement
}
const available = (el: HTMLElement) =>
  !el.matches(".ng-hide,.hide,[hidden],[aria-hidden=true]") && el.style.display !== "none"
const disabled = (el: HTMLElement) => el.matches(":disabled,.disabled,[aria-disabled=true]")

// React가 그려진 동안만 대체한 원본을 가린다. 기존 Angular 이벤트와 유효성 검사는 원본에서 실행한다.
function useReplacement(el: HTMLElement, replace = true) {
  useLayoutEffect(() => {
    if (!replace) return
    el.setAttribute("data-whui-replaced", "")
    return () => el.removeAttribute("data-whui-replaced")
  }, [el, replace])
}

function Actions({ footer }: Pick<Parts, "footer">) {
  const buttons = [...footer.querySelectorAll<HTMLButtonElement>(":scope > button.btn")].filter(available)
  const simple = buttons.length > 0 && [...footer.children].every(el =>
    el.matches("button.btn,.ng-hide,.hide,[hidden],[data-whui-actions]")) &&
    buttons.every(b => b.textContent?.trim() && !b.querySelector("input,select,.dropdown-menu"))
  useReplacement(footer, simple)
  if (!simple) return null
  return <div className="flex flex-wrap justify-end gap-2">
    {buttons.map((button, i) => <Button key={i} disabled={disabled(button)} title={button.title || undefined}
      variant={button.matches(".btn-danger") ? "destructive" : button.matches(".btn-primary,.btn-info,.btn-success") ? "default" : "outline"}
      onClick={() => { if (button.isConnected && available(button) && !disabled(button)) button.click() }}>
      {button.textContent?.trim()}
    </Button>)}
  </div>
}

function Activity({ target, log }: { target: DetailTarget; log: boolean }) {
  const { grid, row, code } = target
  if (!currentDetail(target)) return <p role="status" className="py-4 text-muted-foreground">
    목록이 변경되었습니다. 상세 창을 닫고 해당 행을 다시 열어 주세요.
  </p>
  return <div className="mx-auto h-[min(560px,60vh)] max-w-3xl overflow-hidden rounded-lg border"
    onKeyDown={event => { if (event.key !== "Escape") event.stopPropagation() }}>
    <Memos grid={grid} row={row} code={code} log={log}/>
  </div>
}

const noSubscription = () => () => {}
const zero = () => 0

function DetailTabs({ nav, panel, target }: Pick<Parts, "nav" | "panel"> & { target?: DetailTarget }) {
  const flags = useMemoFlags()
  useSyncExternalStore(target?.grid.subscribe ?? noSubscription, target?.grid.getVersion ?? zero)
  const [activity, setActivity] = useState<"메모" | "로그" | null>(null)
  const [visited, setVisited] = useState(false)
  const tabs = [...nav.querySelectorAll<HTMLAnchorElement>(":scope > li > a")]
    .filter(a => available(a) && available(a.parentElement!))
    .map(a => ({ a, label: a.textContent!.trim(), selected: a.parentElement!.classList.contains("active"),
      blocked: disabled(a) || disabled(a.parentElement!) }))
  const supported = tabs.some(t => t.selected) && tabs.every(t => t.label && !t.a.matches(".dropdown-toggle")) &&
    new Set(tabs.map(t => t.label)).size === tabs.length
  const shared = !!target && supported && activity !== null && tabs.some(t => !t.blocked && t.label === activity)
  const level = target && targetLevel(flags, target.code, target.id, Number(target.row.entity.memo_yn) > 0,
    Number(target.row.entity.memo_complete_yn) > 0)
  useReplacement(nav, supported)
  useReplacement(panel, shared)
  if (!supported) return null
  return <>
    <ToggleGroup type="single" aria-label="상세 보기" className="h-auto w-full flex-wrap justify-start"
      value={shared ? activity : tabs.find(t => t.selected)?.label}
      onValueChange={label => {
        const tab = tabs.find(t => t.label === label)
        if (!tab || tab.blocked || !tab.a.isConnected) return
        // 긴 기본정보 양식에서 다른 탭으로 이동하면 그 탭의 첫 항목부터 보여 준다.
        const body = nav.closest<HTMLElement>(".modal-body")
        if (body && panel.querySelector(".prodform_add")) body.scrollTop = 0
        if (target && (label === "메모" || label === "로그")) {
          setActivity(label)
          setVisited(true)
        } else {
          setActivity(null)
          if (!tab.selected) tab.a.click()
        }
      }}>
      {tabs.map(({ label, blocked }) => <ToggleGroupItem key={label} value={label} disabled={blocked} className="h-8">
        {label}
        {label === "메모" && level && <MemoDot level={level} label={"메모 · " + MEMO_LEVEL_LABEL[level]}/>}
      </ToggleGroupItem>)}
    </ToggleGroup>
    {target && visited && <div className={shared ? "mt-4" : "hidden"}>
      <Activity target={target} log={activity === "로그"}/>
    </div>}
  </>
}

function Close({ close }: Pick<Parts, "close">) {
  const visible = available(close)
  useReplacement(close, visible)
  return visible && <Button variant="ghost" size="icon" aria-label="닫기" disabled={disabled(close)}
    onClick={() => { if (close.isConnected && !disabled(close)) close.click() }}><X/></Button>
}

function mount(parts: Parts, target: DetailTarget | undefined, shadowParts: ShadowParts) {
  const { nav, panel, footer, close } = parts
  const tabsHost = document.createElement("div")
  const actionsHost = document.createElement("div")
  const closeHost = document.createElement("div")
  actionsHost.setAttribute("data-whui-actions", "")
  closeHost.style.order = "1"
  tabsHost.setAttribute("data-whui-detail-tabs", "")
  nav.before(tabsHost)
  footer.append(actionsHost)
  close.after(closeHost)
  const { container, portal } = shadowParts(tabsHost)
  const actions = shadowParts(actionsHost)
  const dismiss = shadowParts(closeHost)
  const root = createRoot(container)
  const product = panel.querySelector(".prodform_add") ? productControls(panel, container, () => update()) : undefined
  // 드롭다운 목록과 도움말은 본문 스크롤과 하단 버튼에 가리지 않도록 창 바로 아래에 띄운다.
  const popupHost = document.createElement("div")
  const popups = product && shadowParts(popupHost).portal
  if (product) nav.closest(".modal")?.append(popupHost)
  const update = () => {
    root.render(<PortalContainerContext.Provider value={portal}>
      {product && <PortalContainerContext.Provider value={popups ?? null}>{product.render()}</PortalContainerContext.Provider>}
      <DetailTabs nav={nav} panel={panel} target={target}/>
      {createPortal(<Actions footer={footer}/>, actions.container)}
      {createPortal(<Close close={close}/>, dismiss.container)}
    </PortalContainerContext.Provider>)
  }
  // 버튼 활성화와 탭 선택이 바뀌면 다음 전역 화면 갱신을 기다리지 않는다.
  const observer = new MutationObserver(update)
  for (const el of [nav, footer, close]) {
    observer.observe(el, { attributes: true, attributeFilter: ["class", "disabled", "aria-disabled", "hidden", "style"],
      childList: true, subtree: true, characterData: true })
  }
  if (product) observer.observe(panel, {
    subtree: true, childList: true, characterData: true,
    attributeFilter: ["class", "disabled", "aria-disabled", "hidden", "aria-hidden", "title", "uib-tooltip", "style"],
  })
  update()
  return {
    connected: () => [tabsHost, actionsHost, closeHost, nav, panel, footer, close].every(el => el.isConnected),
    dispose() {
      observer.disconnect()
      root.unmount()
      product?.dispose()
      for (const host of [tabsHost, actionsHost, closeHost, popupHost]) host.remove()
    },
  }
}

const mounted = new Map<Element, ReturnType<typeof mount>>()
export function syncDetailDialogs(enabled: boolean, shadowParts: ShadowParts) {
  for (const [modal, view] of mounted) {
    if (enabled && view.connected()) continue
    view.dispose()
    mounted.delete(modal)
  }
  if (!enabled) return
  for (const modal of document.querySelectorAll(".modal:not(.notice-modal-window)")) {
    if (mounted.has(modal)) continue
    const content = modal.querySelector(":scope > .modal-full > .modal-content > form > .modal-content.style_b")
    const body = content?.querySelector(":scope > .modal-body")
    const nav = body?.querySelector<HTMLElement>(":scope > .nav-tabs-lg")
    const panel = body?.querySelector<HTMLElement>(":scope > .box-content-tabon")
    const footer = content?.querySelector<HTMLElement>(":scope > .modal-footer")
    const close = content?.querySelector<HTMLButtonElement>(":scope > .modal-header button.close")
    if (!nav || !panel || !footer || !close) continue
    const order = !!panel.querySelector(".shipment-payment-form")
    if (!order && !panel.querySelector(".prodform_add")) continue
    mounted.set(modal, mount({ nav, panel, footer, close }, modalTarget(modal, order), shadowParts))
  }
}
