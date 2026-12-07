/*
 * 진입점 (MAIN world content script).
 *
 * 신규 주문 화면(#!/order/shipment/order_list)의 국내 주문 그리드가 보이고 구조 검사를 통과할 때만
 * 그 자리에 새 표(Shadow DOM)를 띄우고, ERP 표는 화면 밖으로 옮겨 숨긴다(살아 있음).
 * 조건이 깨지면 새 표를 내리고 ERP 표를 원래대로 보인다.
 *
 * 오른쪽에는 상세 패널을 고정하고, ERP 본문 영역에 패널 폭만큼 오른쪽 여백을 줘서 화면을 옆으로 민다.
 *
 * 페이지에 남기는 것: <html data-pa-ux, data-pa-ux-status, data-pa-ux-panel, style --pa-ux-panel-w>,
 * <style id="pa-ux-global">, 새 표 호스트 <div id="pa-ux-order-table">, 패널 호스트 <div id="pa-ux-detail-panel">.
 */
import { StrictMode, useEffect, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { createRoot, type Root } from "react-dom/client"

import appCss from "virtual:app-css"
import propertyCss from "virtual:property-css"
import { ErpGrid, type ErpRow } from "@/bridge/erp-grid"
import { OrderTable } from "@/ui/OrderTable"
import { DetailPanel } from "@/ui/DetailPanel"
import { Button } from "@/components/ui/button"
import { PortalContainerContext } from "@/lib/portal"
import { EditStore } from "@/bridge/order-edit"

const ROUTE = "#!/order/shipment/order_list"
const WRAPPER_ID = "order_shipment_grid"
const HOST_ID = "pa-ux-order-table"
const PANEL_HOST_ID = "pa-ux-detail-panel"
const PREF_KEY = "pa-ux:show-original"
const html = document.documentElement

interface Mounted {
  wrapper: HTMLElement
  host: HTMLElement
  panelHost: HTMLElement
  root: Root
  grid: ErpGrid
  ro: ResizeObserver
}

let mounted: Mounted | null = null
// 표에서 고친 값(저장 전). 새 표를 내렸다 다시 띄워도 남도록 모듈에 하나 둔다(같은 탭 sessionStorage에도 보관).
const editStore = new EditStore("pa-ux:order-drafts")
let showOriginal = localStorage.getItem(PREF_KEY) === "1"

function ensureGlobalStyle() {
  if (document.getElementById("pa-ux-global")) return
  const style = document.createElement("style")
  style.id = "pa-ux-global"
  // 1) Tailwind의 @property 등록은 Shadow DOM 안에서 무시되므로 문서에 한 번 등록한다(--tw-* 변수만).
  // 2) 새 표가 켜졌을 때 ERP 표를 화면 밖으로 옮긴다. 크기를 유지해 ERP 동작(렌더·선택·페이지)은 그대로 돈다.
  // 3) 상세 패널이 열려 있으면 ERP 본문을 패널 폭만큼 좁히고(페이지 최소 폭 1399px도 이 화면에서만 푼다),
  //    오른쪽 아래 고정 버튼(AI 채팅·채널톡)을 패널 왼쪽으로 옮긴다. 새 표가 아닐 때(원래 표·수정 모드·다른 탭)는 패널도 숨긴다.
  const on = `html[data-pa-ux="on"][data-pa-ux-panel="open"]`
  style.textContent = `${propertyCss}
html[data-pa-ux="on"] #${WRAPPER_ID} {
  position: absolute !important; left: -100000px !important; top: 0 !important;
  width: 1200px !important; visibility: hidden !important; pointer-events: none !important;
}
${on} body { min-width: 0 !important; }
${on} .content-wrapper.content-wrapper-main { padding-right: var(--pa-ux-panel-w, 380px) !important; }
${on} .fixedBtn, ${on} #ch-plugin-script { transform: translateX(calc(-1 * var(--pa-ux-panel-w, 380px))) !important; }
html:not([data-pa-ux="on"]) #${PANEL_HOST_ID} { display: none !important; }`
  document.head.appendChild(style)
}

function setStatus(s: string) {
  html.setAttribute("data-pa-ux-status", s)
}

/** 지금 원래 ERP 표를 보여야 하는지: 사용자가 골랐거나, ERP가 「주문 정보 수정」 모드일 때. */
function wantsOriginal(grid: ErpGrid) {
  return showOriginal || grid.isEditMode()
}

function App({ grid, panelRoot }: { grid: ErpGrid; panelRoot: HTMLElement }) {
  const [original, setOriginal] = useState(showOriginal)
  // 상세 패널에 보일 주문. 다시 불러오면 행 객체가 바뀌므로 uniq로 찾고, 못 찾으면 마지막 행 객체를 그대로 보인다.
  const [active, setActive] = useState<{ uniq: string; row: ErpRow } | null>(null)
  const editMode = useSyncExternalStore(grid.subscribe, grid.isEditMode)
  // 수정 모드에 들어가고 나올 때 ERP 표 숨김·높이를 다시 맞춘다.
  useEffect(() => {
    evaluate()
  }, [editMode])

  const toggle = (next: boolean) => {
    showOriginal = next
    localStorage.setItem(PREF_KEY, next ? "1" : "0")
    setOriginal(next)
    evaluate()
  }
  if (editMode) {
    // ERP 수정 모드는 셀을 입력칸으로 바꾸고 저장할 때 그 입력칸을 읽는다. 새 표는 아직 입력칸을 그리지 않는다.
    return (
      <div className="flex h-9 items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 text-amber-900">
        주문 정보 수정 중에는 원래 표에서 편집합니다. 수정을 저장하거나 끝내면 새 표로 돌아옵니다.
      </div>
    )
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
  return (
    <>
      <OrderTable
        grid={grid}
        onShowOriginal={() => toggle(true)}
        activeUniq={active?.uniq ?? null}
        onActivate={(row) => setActive({ uniq: String(row.entity.uniq), row })}
        store={editStore}
      />
      {createPortal(<DetailPanel grid={grid} store={editStore} uniq={active?.uniq ?? null} fallback={active?.row ?? null} />, panelRoot)}
    </>
  )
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
  // 메뉴 같은 팝업이 그려질 자리(Shadow DOM 안이라 스타일이 적용된다).
  const portal = document.createElement("div")
  shadow.append(style, container, portal)

  // 상세 패널은 화면에 고정되므로 본문 밖(body 끝)에 따로 둔다. 같은 스타일을 쓴다.
  const panelHost = document.createElement("div")
  panelHost.id = PANEL_HOST_ID
  panelHost.style.cssText = "position:fixed;top:0;right:0;width:0;height:0;z-index:90;"
  document.body.appendChild(panelHost)
  const panelShadow = panelHost.attachShadow({ mode: "open" })
  const panelStyle = document.createElement("style")
  panelStyle.textContent = appCss
  const panelRoot = document.createElement("div")
  panelShadow.append(panelStyle, panelRoot)

  const root = createRoot(container)
  root.render(
    <StrictMode>
      <PortalContainerContext.Provider value={portal}>
        <App grid={grid} panelRoot={panelRoot} />
      </PortalContainerContext.Provider>
    </StrictMode>,
  )
  // ERP는 창 크기에 맞춰 .ui-grid 높이를 다시 계산한다. 새 표 높이를 그 값에 맞춘다.
  const ro = new ResizeObserver(() => syncHeight())
  ro.observe(grid.gridEl)
  mounted = { wrapper, host, panelHost, root, grid, ro }
}

function unmount(status: string) {
  setStatus(status)
  html.removeAttribute("data-pa-ux")
  if (!mounted) return
  mounted.ro.disconnect()
  mounted.root.unmount()
  mounted.grid.detach()
  mounted.host.remove()
  mounted.panelHost.remove()
  mounted = null
}

function syncHeight() {
  if (!mounted) return
  const { host, grid } = mounted
  const original = wantsOriginal(grid)
  const h = grid.gridEl.offsetHeight || parseInt(grid.gridEl.style.height, 10) || 600
  host.style.height = original ? "" : `${h}px`
  host.style.marginBottom = original ? "8px" : ""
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
  const editMode = mounted!.grid.isEditMode()
  mounted!.host.hidden = !visible
  if (visible && !wantsOriginal(mounted!.grid)) html.setAttribute("data-pa-ux", "on")
  else html.removeAttribute("data-pa-ux")
  setStatus(!visible ? "off:hidden" : editMode ? "on:edit-mode" : showOriginal ? "on:original" : "on")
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
    if (records.every((r) => mounted?.host.contains(r.target) || mounted?.panelHost.contains(r.target))) return
    scheduleEvaluate()
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] })
  window.addEventListener("hashchange", scheduleEvaluate)
  // 저장하지 않은 수정이 있으면 새로고침·창 닫기 전에 묻는다. (화면 이동은 막지 않고, 돌아오면 sessionStorage에서 되살린다)
  window.addEventListener("beforeunload", (e) => {
    if (editStore.size) e.preventDefault()
  })
  scheduleEvaluate()
}
