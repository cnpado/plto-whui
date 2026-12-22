import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { createRoot } from "react-dom/client"
import { X } from "lucide-react"
import { trackEdits } from "./dialog-edits"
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
  // 창의 최대 높이에서 머리말·하단(200px)과 본문 여백·탭(96px)을 뺀 만큼 채운다.
  return <div className="h-[calc(100vh-296px)] min-h-80 overflow-hidden rounded-lg border"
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

/** 저장하지 않은 내용이 있을 때 창 바깥을 누르면 묻는다. */
function LeaveDialog({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  // Esc가 뒤의 상세 창까지 닫지 않도록 키 입력을 여기서 멈춘다.
  return <dialog ref={dialog} role="alertdialog" aria-labelledby="leave-title" aria-describedby="leave-body"
    onCancel={event => { event.preventDefault(); onStay() }} onKeyDown={event => event.stopPropagation()}
    className="visible pointer-events-auto fixed inset-0 m-auto w-[480px] max-w-[calc(100vw-48px)] rounded-lg border bg-background p-6 text-body text-foreground shadow-elev-3 backdrop:bg-overlay">
    <h2 id="leave-title" className="text-title font-semibold">저장하지 않고 닫을까요?</h2>
    <p id="leave-body" className="mt-2 text-muted-foreground">수정한 내용이 있습니다. 지금 닫으면 저장되지 않습니다.</p>
    <div className="mt-5 flex justify-end gap-2">
      <Button autoFocus variant="outline" onClick={onStay}>계속 수정</Button>
      <Button variant="destructive" onClick={onLeave}>저장하지 않고 닫기</Button>
    </div>
  </dialog>
}

const edits = new WeakMap<Element, () => boolean>()
/** 열려 있는 목록·달력. 이때 바깥을 누르면 그것만 닫는다. */
const POPUP = "[data-radix-popper-content-wrapper], [role=listbox], [role=menu]"
const NATIVE_POPUP = ".select2-container--open, .bootstrap-select.open, .dropdown.open, .btn-group.open, .daterangepicker, .ui-datepicker, .datepicker-dropdown, .cke_dialog, .cke_panel"
const popupOpen = (roots: (ShadowRoot | null)[]) => roots.some(root => root?.querySelector(POPUP)) ||
  [...document.querySelectorAll<HTMLElement>(NATIVE_POPUP)].some(el => el.getClientRects().length > 0)

/** 창 바깥에서 누르고 바깥에서 뗀 경우만 알린다. 글자를 끌어 고르다 밖에서 놓으면 닫지 않는다. */
function watchOutside(modal: HTMLElement, blocked: () => boolean, leave: () => void) {
  let armed = false
  const down = (event: PointerEvent) => {
    armed = event.target === modal && event.button === 0 && event.offsetX < modal.clientWidth && !blocked()
  }
  const click = (event: MouseEvent) => {
    const outside = armed && event.target === modal
    armed = false
    if (outside) leave()
  }
  // 열린 목록은 같은 누름에서 먼저 닫히므로 그 전에(capture) 확인한다.
  window.addEventListener("pointerdown", down, true)
  modal.addEventListener("click", click)
  return () => {
    window.removeEventListener("pointerdown", down, true)
    modal.removeEventListener("click", click)
  }
}

function mount(modal: HTMLElement, parts: Parts, target: DetailTarget | undefined, shadowParts: ShadowParts) {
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
  let asking = false
  const ask = (value: boolean) => { asking = value; update() }
  const leave = () => {
    ask(false)
    if (close.isConnected && !disabled(close)) close.click()
  }
  if (!edits.has(modal)) edits.set(modal, trackEdits(modal, panel))
  // 작성 중인 메모는 창과 함께 사라지므로 수정한 내용으로 본다.
  const edited = () => edits.get(modal)!() ||
    [...tabsHost.shadowRoot!.querySelectorAll("textarea")].some(el => el.value.trim())
  const unwatchOutside = watchOutside(modal,
    () => popupOpen([tabsHost.shadowRoot, popupHost.shadowRoot]),
    () => { if (edited()) ask(true); else leave() })
  const update = () => {
    root.render(<PortalContainerContext.Provider value={portal}>
      {product && <PortalContainerContext.Provider value={popups ?? null}>{product.render()}</PortalContainerContext.Provider>}
      <DetailTabs nav={nav} panel={panel} target={target}/>
      {asking && <LeaveDialog onStay={() => ask(false)} onLeave={leave}/>}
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
      unwatchOutside()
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
  for (const modal of document.querySelectorAll<HTMLElement>(".modal:not(.notice-modal-window)")) {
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
    mounted.set(modal, mount(modal, { nav, panel, footer, close }, modalTarget(modal, order), shadowParts))
  }
}
