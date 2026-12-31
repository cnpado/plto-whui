import { useLayoutEffect, useState, useSyncExternalStore } from "react"
import { createPortal, flushSync } from "react-dom"
import { createRoot } from "react-dom/client"
import { X } from "@/components/icons"
import { topDialog, watchOutside } from "./dialog-dismiss"
import { trackEdits } from "./dialog-edits"
import { detailImages, EDITED } from "./detail-images"
import { markForm } from "./form-marks"
import { productControls } from "./product-controls"
import { describeChanges, ProductDialog, type Change } from "./product-dialog"
import { Button } from "@/components/ui/button"
import { LeaveDialog } from "@/ui/LeaveDialog"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { rebuiltSource } from "@/bridge/product-add"
import { productForm, setProductForm } from "@/bridge/product-form"
import { currentDetail, modalTarget, type DetailTarget } from "@/bridge/detail-target"
import { PortalContainerContext } from "@/lib/portal"
import { activitySource } from "@/bridge/grid-activity"
import { Memos } from "@/ui/ActivityPanel"
import { MemoIcon } from "@/ui/MemoImportant"
import { MEMO_LEVEL_LABEL } from "@/lib/activity"
import { useMemoFlags } from "@/bridge/memo-flags"
import { rowMemoLevel } from "@/bridge/grid-memo"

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
export function useReplacement(el: HTMLElement, replace = true) {
  useLayoutEffect(() => {
    if (!replace) return
    el.setAttribute("data-whui-replaced", "")
    return () => el.removeAttribute("data-whui-replaced")
  }, [el, replace])
}

/** 업무 탭에 바로 그려진 등록 양식. 창과 같은 틀을 쓴다. */
const PAGE = "[data-whui-page]"
const onTop = (root: HTMLElement) => root.matches(PAGE)
  ? ![...document.querySelectorAll(".modal")].some((el) => el.getClientRects().length > 0)
  : topDialog(root)

function runOriginal(button: HTMLButtonElement) {
  const root = button.closest<HTMLElement>(`.modal, ${PAGE}`)
  if (button.isConnected && root && onTop(root) && available(button) && !disabled(button)) button.click()
}

/** 이미지를 올리는 동안 저장하면 그 이미지가 빠지므로 끝날 때까지 버튼을 막는다. */
const PRIMARY = ".btn-primary,.btn-info,.btn-success"

function Actions({ footer, uploading, primaryLast, later }: Pick<Parts, "footer"> & { uploading: boolean; primaryLast: boolean; later?: HTMLElement }) {
  const buttons = [...footer.querySelectorAll<HTMLButtonElement>(":scope > button.btn")].filter(available)
  const simple = buttons.length > 0 && [...footer.children].every(el =>
    el.matches("button.btn,.ng-hide,.hide,[hidden],[data-whui-actions]")) &&
    buttons.every(b => b.textContent?.trim() && !b.querySelector("input,select,.dropdown-menu"))
  // 상품 수정 창은 다른 작업 창처럼 주 버튼을 오른쪽 끝에 둔다. 플토는 「수정」 다음에 「취소」를 놓는다.
  if (primaryLast) buttons.sort((a, b) => Number(a.matches(PRIMARY)) - Number(b.matches(PRIMARY)))
  useReplacement(footer, simple)
  if (!simple) return null
  const show = (list: HTMLButtonElement[]) => <div className="flex flex-wrap justify-end gap-2">
    {list.map((button, i) => <Button key={i} disabled={uploading || disabled(button)} title={uploading ? "이미지를 모두 올린 뒤 누를 수 있습니다." : button.title || undefined}
      variant={button.matches(".btn-danger") ? "destructive" : button.matches(PRIMARY) ? "default" : "outline"}
      onClick={event => {
        event.stopPropagation()
        runOriginal(button)
      }}>
      {button.textContent?.trim()}
    </Button>)}
  </div>
  // 지금 끝내지 않는 동작(임시저장)은 왼쪽 끝에 둔다.
  const kept = later ? buttons.filter(b => b.hasAttribute("data-whui-later")) : []
  return <>
    {show(buttons.filter(b => !kept.includes(b)))}
    {later && kept.length > 0 && createPortal(show(kept), later)}
  </>
}

export function Activity({ target, log }: { target: DetailTarget; log: boolean }) {
  const { grid, row, code } = target
  if (!currentDetail(target)) return <p role="status" className="py-4 text-muted-foreground">
    목록이 변경되었습니다. 상세 창을 닫고 해당 행을 다시 여세요.
  </p>
  // 창의 최대 높이에서 머리말·하단(200px)과 본문 여백·탭(96px)을 뺀 만큼 채운다.
  return <div className="h-[calc(100vh-296px)] min-h-80 overflow-hidden rounded-lg border"
    onKeyDown={event => { if (event.key !== "Escape") event.stopPropagation() }}>
    <Memos source={activitySource(grid, row, code)} log={log}/>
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
  const level = target && rowMemoLevel(flags, target.row, target.code, target.id)
  useReplacement(nav, supported)
  useReplacement(panel, shared)
  if (!supported) return null
  return <>
    <ToggleGroup type="single" variant="line" aria-label="상세 보기"
      value={shared ? activity : tabs.find(t => t.selected)?.label}
      onValueChange={label => {
        const tab = tabs.find(t => t.label === label)
        if (!tab || tab.blocked || !tab.a.isConnected) return
        // 긴 양식에서 다른 탭으로 이동하면 그 탭의 첫 항목부터 보여 준다.
        const body = nav.closest<HTMLElement>(".modal-body")
        if (body) body.scrollTop = 0
        if (target && (label === "메모" || label === "로그")) {
          setActivity(label)
          setVisited(true)
        } else {
          setActivity(null)
          if (!tab.selected) tab.a.click()
        }
      }}>
      {tabs.map(({ label, blocked }) => <ToggleGroupItem key={label} value={label} disabled={blocked}>
        {label}
        {label === "메모" && level && <MemoIcon level={level} label={"메모 · " + MEMO_LEVEL_LABEL[level]}/>}
      </ToggleGroupItem>)}
    </ToggleGroup>
    {target && visited && <div className={shared ? "mt-4" : "hidden"}>
      <Activity target={target} log={activity === "로그"}/>
    </div>}
  </>
}

function Close({ close, onClose }: Pick<Parts, "close"> & { onClose?: () => void }) {
  const visible = available(close)
  useReplacement(close, visible)
  return visible && <Button variant="ghost" size="icon" aria-label="닫기" disabled={disabled(close)}
    onClick={event => {
      event.stopPropagation()
      if (onClose) onClose()
      else runOriginal(close)
    }}><X/></Button>
}

const edits = new WeakMap<Element, ReturnType<typeof trackEdits>>()
/** 상품 수정 창에서 달라진 항목. unsure: 버튼으로 바꾼 것이 있어 모두 알 수 없음 */
export function modalChanges(modal?: Element): { changes: Change[]; unsure: boolean } {
  const tracked = modal && edits.get(modal)
  return tracked ? { changes: describeChanges(tracked.changed()), unsure: tracked.acted() } : { changes: [], unsure: true }
}
/** 열려 있는 목록·달력. 이때 바깥을 누르면 그것만 닫는다. */
const POPUP = "[data-radix-popper-content-wrapper], [role=listbox], [role=menu]"
const NATIVE_POPUP = ".select2-container--open, .bootstrap-select.open, .dropdown.open, .btn-group.open, .daterangepicker, .ui-datepicker, .datepicker-dropdown, .cke_dialog, .cke_panel"
const popupOpen = (roots: (ShadowRoot | null)[]) => roots.some(root => root?.querySelector(POPUP)) ||
  [...document.querySelectorAll<HTMLElement>(NATIVE_POPUP)].some(el => el.getClientRects().length > 0)

function mount(modal: HTMLElement, parts: Parts, target: DetailTarget | undefined, shadowParts: ShadowParts) {
  const { nav, panel, footer, close } = parts
  const tabsHost = document.createElement("div")
  const actionsHost = document.createElement("div")
  const closeHost = document.createElement("div")
  actionsHost.setAttribute("data-whui-actions", "")
  closeHost.style.order = "1"
  // 구역으로 묶은 상품 양식(bridge/product-form.ts)은 탭 대신 구역 목록을 둔다.
  const form = productForm(modal)
  const page = modal.matches(PAGE)
  const headerHost = document.createElement("div")
  const activityHost = document.createElement("div")
  const summaryHost = document.createElement("div")
  const laterHost = document.createElement("div")
  const asideHost = document.createElement("div")
  const skuHost = document.createElement("div")
  tabsHost.setAttribute(form?.steps ? "data-whui-product-steps" : form ? "data-whui-product-nav" : "data-whui-detail-tabs", "")
  // 단계 탭은 제목 바로 아래에 두어 본문과 함께 스크롤되지 않게 한다.
  if (form?.steps) nav.parentElement!.before(tabsHost)
  else nav.before(tabsHost)
  if (form?.reference) {
    asideHost.setAttribute("data-whui-product-aside", "")
    footer.before(asideHost)
  }
  if (form) {
    if (form.skus) panel.querySelector('[data-whui-section="option"] > h2')?.after(skuHost)
    headerHost.style.cssText = "flex: 1; min-width: 0"
    close.before(headerHost)
    activityHost.setAttribute("data-whui-product-activity", "")
    activityHost.hidden = true
    panel.after(activityHost)
    summaryHost.setAttribute("data-whui-actions", "")
    summaryHost.style.cssText = "flex: 1; min-width: 0"
    laterHost.setAttribute("data-whui-actions", "")
    footer.prepend(laterHost, summaryHost)
  }
  footer.append(actionsHost)
  close.after(closeHost)
  const { container, portal } = shadowParts(tabsHost)
  const actions = shadowParts(actionsHost)
  const dismiss = shadowParts(closeHost)
  const frame = form && { form, header: shadowParts(headerHost).container, activity: shadowParts(activityHost), summary: shadowParts(summaryHost).container,
    skuGaps: form.skus && shadowParts(skuHost).container, aside: form.reference && shadowParts(asideHost) }
  // 참고 상품은 창 높이 안에서 따로 스크롤한다. 높이를 정하지 않으면 아래 버튼까지 넘친다.
  if (frame?.aside) frame.aside.container.style.height = "100%"
  const later = form && shadowParts(laterHost).container
  const root = createRoot(container)
  const product = panel.querySelector(".prodform_add") ? productControls(panel, container, () => update()) : undefined
  const images = product && detailImages(panel, form ?? undefined, shadowParts, () => update())
  // 드롭다운 목록과 도움말은 본문 스크롤과 하단 버튼에 가리지 않도록 창 바로 아래에 띄운다.
  const popupHost = document.createElement("div")
  const popups = product && shadowParts(popupHost).portal
  if (product) modal.append(popupHost)
  let asking = false
  const ask = (value: boolean) => { asking = value; update() }
  const leave = () => {
    ask(false)
    runOriginal(close)
  }
  if (!edits.has(modal)) edits.set(modal, trackEdits(modal, panel))
  // 작성 중인 메모는 창과 함께 사라지므로 수정한 내용으로 본다.
  const edited = () => edits.get(modal)!() || !!images?.busy() || !!form?.reference?.filled() ||
    [tabsHost, activityHost].some(host => [...host.shadowRoot?.querySelectorAll("textarea") ?? []].some(el => el.value.trim()))
  const tryLeave = () => { if (edited()) ask(true); else leave() }
  const unwatchOutside = page ? () => {} : watchOutside(modal,
    () => asking || popupOpen([tabsHost, activityHost, popupHost].map(host => host.shadowRoot)), tryLeave)
  let changes: Change[] = []
  let timer = 0
  const countEdits = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      const next = describeChanges(edits.get(modal)!.changed())
      if (JSON.stringify(next) === JSON.stringify(changes)) return
      changes = next
      update()
    }, 300)
  }
  const EDIT_EVENTS = ["input", "change", "click", "drop", "focusout", EDITED]
  if (frame) for (const type of EDIT_EVENTS) panel.addEventListener(type, countEdits)
  const update = () => {
    if (product) markForm(panel)
    root.render(<PortalContainerContext.Provider value={portal}>
      {product && <PortalContainerContext.Provider value={popups ?? null}>{product.render()}</PortalContainerContext.Provider>}
      {images?.render()}
      {frame ? <ProductDialog {...frame} modal={modal} nav={nav} panel={panel} target={target} changes={changes}/>
        : <DetailTabs nav={nav} panel={panel} target={target}/>}
      {asking && <LeaveDialog onStay={() => ask(false)} onLeave={leave}/>}
      {createPortal(<Actions footer={footer} uploading={!!images?.busy()} primaryLast={!!form} later={later ?? undefined}/>, actions.container)}
      {createPortal(<Close close={close} onClose={page ? tryLeave : undefined}/>, dismiss.container)}
    </PortalContainerContext.Provider>)
  }
  // 버튼 활성화와 탭 선택이 바뀌면 다음 전역 화면 갱신을 기다리지 않는다.
  const observer = new MutationObserver(records => {
    // 플토가 나중에 채우는 옵션 표 등도 원래 버튼이 보이기 전에 바꾼다. 우리가 붙인 요소는 해당하지 않는다.
    const filled = records.some(r => [...r.addedNodes].some(n => n instanceof Element && !n.shadowRoot))
    if (filled) flushSync(update)
    else update()
  })
  for (const el of [nav, footer, close]) {
    observer.observe(el, { attributes: true, attributeFilter: ["class", "disabled", "aria-disabled", "hidden", "style"],
      childList: true, subtree: true, characterData: true })
  }
  // 첫 화면은 브라우저가 플토의 원래 창을 그리기 전에 끝낸다.
  flushSync(update)
  if (product) observer.observe(panel, {
    subtree: true, childList: true, characterData: true,
    attributeFilter: ["class", "disabled", "aria-disabled", "hidden", "aria-hidden", "title", "uib-tooltip", "style", "width"],
  })
  return {
    connected: () => [tabsHost, actionsHost, closeHost, nav, panel, footer, close].every(el => el.isConnected),
    dispose() {
      observer.disconnect()
      window.clearTimeout(timer)
      for (const type of EDIT_EVENTS) panel.removeEventListener(type, countEdits)
      unwatchOutside()
      root.unmount()
      product?.dispose()
      images?.dispose()
      for (const host of [tabsHost, actionsHost, closeHost, popupHost, headerHost, activityHost, summaryHost, laterHost, asideHost, skuHost]) host.remove()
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
  const connect = (root: HTMLElement, content: Element | null) => {
    const body = content?.querySelector(":scope > .modal-body")
    const nav = body?.querySelector<HTMLElement>(":scope > .nav-tabs-lg")
    const panel = body?.querySelector<HTMLElement>(":scope > .box-content-tabon")
    const footer = content?.querySelector<HTMLElement>(":scope > .modal-footer")
    const close = content?.querySelector<HTMLButtonElement>(":scope > .modal-header button.close")
    if (!nav || !panel || !footer || !close) return
    const order = !!panel.querySelector(".shipment-payment-form")
    if (!order && !panel.querySelector(".prodform_add")) return
    mounted.set(root, mount(root, { nav, panel, footer, close }, modalTarget(root, order), shadowParts))
  }
  for (const modal of document.querySelectorAll<HTMLElement>(".modal:not(.notice-modal-window)")) {
    if (mounted.has(modal)) continue
    const content = modal.querySelector(":scope > .modal-full > .modal-content > form > .modal-content.style_b")
    if (content?.parentElement!.matches("[data-whui-rebuilt]")) continue
    if (content && !content.hasAttribute("data-whui-form") && content.querySelector(".shipment-payment-form, .prodform_add")) content.setAttribute("data-whui-form", "")
    connect(modal, content)
  }
  // 받을 때 구역으로 묶은 양식(bridge/product-add.ts). 같은 양식이 창에도, 업무 탭에도 그려진다.
  for (const form of document.querySelectorAll<HTMLElement>("form[data-whui-rebuilt]")) {
    const modal = form.closest<HTMLElement>(".modal")
    const root = modal ?? form
    if (mounted.has(root)) continue
    const source = productForm(root) ?? rebuiltSource(form)
    if (!source) continue
    if (!modal) form.setAttribute("data-whui-page", "")
    setProductForm(root, source)
    connect(root, form.querySelector(":scope > [data-whui-form]"))
  }
}
