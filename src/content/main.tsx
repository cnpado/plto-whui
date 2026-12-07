/*
 * 진입점 (MAIN world content script).
 *
 * 신규 주문 화면(#!/order/shipment/order_list)의 국내 주문 그리드가 보이고 구조 검사를 통과할 때만
 * 그 자리에 새 표(Shadow DOM)를 띄우고, ERP 표는 화면 밖으로 옮겨 숨긴다(살아 있음).
 * 조건이 깨지면 새 표를 내리고 ERP 표를 원래대로 보인다.
 *
 * 페이지에 남기는 것: <html data-pa-ux, data-pa-ux-status>, <style id="pa-ux-global">, 새 표 호스트 <div id="pa-ux-order-table">.
 */
import { StrictMode, useState } from "react"
import { createRoot, type Root } from "react-dom/client"

import appCss from "virtual:app-css"
import propertyCss from "virtual:property-css"
import { ErpGrid } from "@/bridge/erp-grid"
import { OrderTable } from "@/ui/OrderTable"
import { Button } from "@/components/ui/button"

const ROUTE = "#!/order/shipment/order_list"
const WRAPPER_ID = "order_shipment_grid"
const HOST_ID = "pa-ux-order-table"
const PREF_KEY = "pa-ux:show-original"
const html = document.documentElement

interface Mounted {
  wrapper: HTMLElement
  host: HTMLElement
  root: Root
  grid: ErpGrid
  ro: ResizeObserver
}

let mounted: Mounted | null = null
let showOriginal = localStorage.getItem(PREF_KEY) === "1"

function ensureGlobalStyle() {
  if (document.getElementById("pa-ux-global")) return
  const style = document.createElement("style")
  style.id = "pa-ux-global"
  // 1) Tailwind의 @property 등록은 Shadow DOM 안에서 무시되므로 문서에 한 번 등록한다(--tw-* 변수만).
  // 2) 새 표가 켜졌을 때 ERP 표를 화면 밖으로 옮긴다. 크기를 유지해 ERP 동작(렌더·선택·페이지)은 그대로 돈다.
  style.textContent = `${propertyCss}
html[data-pa-ux="on"] #${WRAPPER_ID} {
  position: absolute !important; left: -100000px !important; top: 0 !important;
  width: 1200px !important; visibility: hidden !important; pointer-events: none !important;
}`
  document.head.appendChild(style)
}

function setStatus(s: string) {
  html.setAttribute("data-pa-ux-status", s)
}

function App({ grid }: { grid: ErpGrid }) {
  const [original, setOriginal] = useState(showOriginal)
  const toggle = (next: boolean) => {
    showOriginal = next
    localStorage.setItem(PREF_KEY, next ? "1" : "0")
    setOriginal(next)
    evaluate()
  }
  if (original) {
    return (
      <div className="flex h-9 items-center gap-2 rounded-md border bg-neutral-50 px-3 text-muted-foreground">
        원래 ERP 표를 보고 있습니다.
        <Button variant="outline" size="xs" className="ml-auto h-7 px-2.5" onClick={() => toggle(false)}>
          새 표로 보기
        </Button>
      </div>
    )
  }
  return <OrderTable grid={grid} onShowOriginal={() => toggle(true)} />
}

function mount(wrapper: HTMLElement, grid: ErpGrid) {
  ensureGlobalStyle()
  const host = document.createElement("div")
  host.id = HOST_ID
  wrapper.parentElement!.insertBefore(host, wrapper)
  const shadow = host.attachShadow({ mode: "open" })
  const style = document.createElement("style")
  style.textContent = appCss
  const container = document.createElement("div")
  container.style.height = "100%"
  shadow.append(style, container)

  const root = createRoot(container)
  root.render(
    <StrictMode>
      <App grid={grid} />
    </StrictMode>,
  )
  // ERP는 창 크기에 맞춰 .ui-grid 높이를 다시 계산한다. 새 표 높이를 그 값에 맞춘다.
  const ro = new ResizeObserver(() => syncHeight())
  ro.observe(grid.gridEl)
  mounted = { wrapper, host, root, grid, ro }
}

function unmount(status: string) {
  setStatus(status)
  html.removeAttribute("data-pa-ux")
  if (!mounted) return
  mounted.ro.disconnect()
  mounted.root.unmount()
  mounted.grid.detach()
  mounted.host.remove()
  mounted = null
}

function syncHeight() {
  if (!mounted) return
  const { host, grid } = mounted
  const h = grid.gridEl.offsetHeight || parseInt(grid.gridEl.style.height, 10) || 600
  host.style.height = showOriginal ? "" : `${h}px`
  host.style.marginBottom = showOriginal ? "8px" : ""
}

function evaluate() {
  if (location.hash.split("?")[0] !== ROUTE) return unmount("off:route")
  const wrappers = document.querySelectorAll<HTMLElement>(`[id="${WRAPPER_ID}"]`)
  if (wrappers.length !== 1) return unmount(`off:wrapper-count-${wrappers.length}`)
  const wrapper = wrappers[0]
  if (mounted && (mounted.wrapper !== wrapper || !mounted.host.isConnected)) unmount("off:replaced")

  if (!mounted) {
    if (!wrapper.parentElement) return
    const r = ErpGrid.attach(wrapper)
    if (!r.ok) return unmount(`off:${r.reason}`)
    mount(wrapper, r.grid)
  }

  // 국내/해외 전환(ng-show)이나 ERP 탭 전환으로 래퍼가 숨으면 새 표도 숨긴다.
  const visible = !wrapper.closest(".ng-hide, [hidden]")
  mounted!.host.hidden = !visible
  if (visible && !showOriginal) html.setAttribute("data-pa-ux", "on")
  else html.removeAttribute("data-pa-ux")
  setStatus(visible ? (showOriginal ? "on:original" : "on") : "off:hidden")
  syncHeight()
}

let timer = 0
function scheduleEvaluate() {
  if (timer) return
  timer = window.setTimeout(() => {
    timer = 0
    try {
      evaluate()
    } catch (e) {
      // 어떤 오류든 ERP 표를 되살리고 멈춘다.
      unmount("off:error")
      console.warn("[pa-ux] 새 표를 내리고 ERP 표로 되돌렸습니다.", e)
    }
  }, 150)
}

if (window.top === window && !(window as unknown as { __paUx?: boolean }).__paUx) {
  ;(window as unknown as { __paUx?: boolean }).__paUx = true
  new MutationObserver((records) => {
    // 새 표 안쪽 변화는 무시한다.
    if (records.every((r) => mounted?.host.contains(r.target))) return
    scheduleEvaluate()
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] })
  window.addEventListener("hashchange", scheduleEvaluate)
  scheduleEvaluate()
}
