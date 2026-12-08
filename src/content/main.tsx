/*
 * 진입점 (MAIN world content script).
 *
 * 신규 주문 화면(#!/order/shipment/order_list)의 국내 주문 그리드가 보이고 구조 검사를 통과할 때만
 * 그 자리에 새 표(Shadow DOM)를 띄우고, ERP 표는 화면 밖으로 옮겨 숨긴다(살아 있음).
 * 조건이 깨지면 새 표를 내리고 ERP 표를 원래대로 보인다.
 *
 * 새 표와 오른쪽 상세 패널은 한 작업 영역(Resizable)에 나란히 두고, 사이 선을 끌어 폭을 바꾸거나 패널을 접는다.
 *
 * 새 화면 틀(모든 화면): 왼쪽 레일·☰ 메뉴(<div id="pa-ux-shell">)를 띄우고 ERP 위쪽 헤더·왼쪽 메뉴·탭 줄을 숨긴다.
 * 공통 검색바가 있는 화면은 그 화면 맨 위에 머리말(제목·버튼·검색 줄·날짜 줄·상태 탭)을 넣고 ERP 검색바를 숨긴다.
 * 사용자가 끄면(pa-ux:shell=off) ERP 원래 틀로 돌아간다.
 *
 * 페이지에 남기는 것: <html data-pa-ux, data-pa-ux-status, data-pa-ux-shell>,
 * <style id="pa-ux-global">, 새 표 호스트 <div id="pa-ux-order-table">,
 * 틀 호스트 <div id="pa-ux-shell">, 화면 머리말 호스트 <div class="pa-ux-page-header">(각 ERP 탭 화면 맨 위),
 * ERP 탭 화면·상자에 data-pa-ux-view, data-pa-ux-detail, data-pa-ux-mirrored.
 */
import { StrictMode, useEffect, useState, useSyncExternalStore } from "react"
import { createRoot, type Root } from "react-dom/client"

import appCss from "virtual:app-css"
import propertyCss from "virtual:property-css"
import { ErpGrid, type ErpRow } from "@/bridge/erp-grid"
import { OrderTable } from "@/ui/OrderTable"
import { DetailPanel } from "@/ui/DetailPanel"
import { Button } from "@/components/ui/button"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, useDefaultLayout, usePanelRef } from "@/components/ui/resizable"
import { cn } from "@/lib/utils"
import { useShellMode } from "@/lib/shell-mode"
import { PortalContainerContext } from "@/lib/portal"
import { EditStore } from "@/bridge/order-edit"
import { ErpSearch } from "@/bridge/erp-search"
import { activeView, readMenu, stateTitle } from "@/bridge/erp-shell"
import { Shell, ShellOffButton } from "@/ui/shell/Shell"
import { PageHeader } from "@/ui/shell/PageHeader"
import { useTableSearch } from "@/ui/HeaderFilter"

const ROUTE = "#!/order/shipment/order_list"
const WRAPPER_ID = "order_shipment_grid"
const HOST_ID = "pa-ux-order-table"
const PREF_KEY = "pa-ux:show-original"
const SHELL_ID = "pa-ux-shell"
const SHELL_PREF = "pa-ux:shell"
const HEADER_CLASS = "pa-ux-page-header"
const html = document.documentElement

interface Mounted {
  wrapper: HTMLElement
  host: HTMLElement
  root: Root
  grid: ErpGrid
  ro: ResizeObserver
  onResize: () => void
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
  //    fixed로 둔다: absolute면 행이 많을 때 ERP 표 높이만큼 문서가 길어져 표 밖에 스크롤이 생긴다.
  style.textContent = `${propertyCss}
html[data-pa-ux="on"] #${WRAPPER_ID} {
  position: fixed !important; left: -100000px !important; top: 0 !important;
  width: 1200px !important; visibility: hidden !important; pointer-events: none !important;
}
${shellCss()}`
  document.head.appendChild(style)
}

/**
 * 새 화면 틀이 켜졌을 때(html[data-pa-ux-shell="on"]):
 * - ERP 위쪽 헤더(50px)·왼쪽 메뉴(60px)·탭 줄(38px)을 숨기고 본문을 레일(64px) 오른쪽 맨 위로 붙인다.
 *   ERP 맨 위 띠 배너(.top-banner-wrap, 45px)도 숨긴다. 배너가 켜지면(.active) ERP가 본문 전체를 45px 내리므로 그 여백도 없앤다.
 * - 머리말을 넣은 탭 화면(data-pa-ux-view)은 ERP 검색바와, 머리말이 대신 보이는 상단 버튼 상자를 숨긴다.
 *   상세검색을 열면(data-pa-ux-detail) ERP 검색바를 상세검색 버튼 아래 오른쪽에 띄운다.
 * - 새 표가 있는 화면: 표 영역(새 표 + 상세 패널)을 카드로 두른다. 카드 위쪽 안 여백(ERP 10px)은 없앤다(양옆 10px은 안쪽 .row의 -10px과 맞물려 남긴다).
 *   ERP 표 위 도구 줄은 숨기고 새 표 도구 줄(TableToolbar)이 대신 그린다(원래 표·수정 모드에서는 다시 보인다).
 */
function shellCss() {
  const sh = `html[data-pa-ux-shell="on"]`
  const view = `${sh} [data-pa-ux-view="on"]`
  const card = `${sh} .a-content-tabs-box:has(#${HOST_ID})`
  return `
${sh} body.navbar-top { padding-top: 0 !important; }
${sh} #navbarHeight, ${sh} .a-sidebar.sidebar-fixed, ${sh} #navbar-main, ${sh} #carouselBanner, ${sh} .top-banner-wrap { display: none !important; }
${sh} .top-banner-wrap.active ~ .main-layout-wrapper { margin-top: 0 !important; height: auto !important; }
${sh} .content-wrapper.content-wrapper-main { padding-left: 64px !important; }
${sh} [ui-view^="main."], ${sh} #lite-home-iframe-host { margin-top: 0 !important; }
${view} left-content { display: none !important; }
${view} [data-pa-ux-mirrored] { display: none !important; }
${view} > .page-container { width: 100% !important; padding: 0 20px 12px !important; }
${view}[data-pa-ux-detail="open"] left-content {
  display: block !important; position: fixed !important; z-index: 1020 !important;
  top: var(--pa-ux-detail-top, 140px) !important; right: 20px !important; width: 300px !important;
  max-height: calc(100vh - var(--pa-ux-detail-top, 140px) - 12px) !important; overflow: auto !important;
  background: #fff !important; border: 1px solid #e4e4e7 !important; border-radius: 10px !important;
  box-shadow: 0 12px 32px -8px rgb(0 0 0 / 0.25) !important;
}
${view}[data-pa-ux-detail="open"] left-content { height: auto !important; min-height: 0 !important; }
${view}[data-pa-ux-detail="open"] left-content > .a-sidebar-secondary,
${view}[data-pa-ux-detail="open"] left-content .sidebar-content,
${view}[data-pa-ux-detail="open"] left-content .a-sidebar-nav-box { width: 100% !important; min-height: 0 !important; }
${view}[data-pa-ux-detail="open"] left-content .sidebar-content.hide { display: block !important; }
${view}[data-pa-ux-detail="open"] left-content .a-sidebar-nav-box { height: auto !important; }
${view}[data-pa-ux-detail="open"] left-content .left-content-toggle,
${view}[data-pa-ux-detail="open"] left-content .sidebar-content > .row.a-row,
${view}[data-pa-ux-detail="open"] left-content .a-sidebar-nav-tabs,
${view}[data-pa-ux-detail="open"] left-content .a-search > .a-row-search:has([ng-model="searchForm.search_word"]),
${view}[data-pa-ux-detail="open"] left-content .a-search > div:has([ng-model="searchForm.sdate"]) { display: none !important; }
${card} { border: 1px solid #e4e4e7 !important; border-radius: 8px !important; background: #fff !important; overflow: hidden !important; padding-top: 0 !important; }
${sh}[data-pa-ux="on"] .a-content-tabs-box:has(#${HOST_ID}) > form > .a-row-content { display: none !important; }
`
}

function setStatus(s: string) {
  html.setAttribute("data-pa-ux-status", s)
}

/** 지금 원래 ERP 표를 보여야 하는지: 사용자가 골랐거나, ERP가 「주문 정보 수정」 모드일 때. */
function wantsOriginal(grid: ErpGrid) {
  return showOriginal || grid.isEditMode()
}

function App({ grid }: { grid: ErpGrid }) {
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
  return <Workspace grid={grid} active={active} setActive={setActive} onShowOriginal={() => toggle(true)} />
}

/**
 * 작업 영역: 왼쪽 새 표 | 오른쪽 상세 패널. 사이 선을 끌어 폭을 바꾸고(320~720px), 끝까지 밀거나 패널의 접기 버튼으로 접는다.
 * 폭·접힘은 localStorage(pa-ux:workspace)에 남는다. 새 화면 틀에서는 ERP 카드가 테두리를 두른다.
 */
function Workspace({
  grid,
  active,
  setActive,
  onShowOriginal,
}: {
  grid: ErpGrid
  active: { uniq: string; row: ErpRow } | null
  setActive: (a: { uniq: string; row: ErpRow }) => void
  onShowOriginal: () => void
}) {
  const shell = useShellMode()
  const layout = useDefaultLayout({ id: "pa-ux:workspace", storage: localStorage })
  const detailRef = usePanelRef()
  const [collapsed, setCollapsed] = useState(false)
  const search = useTableSearch(grid.gridEl)
  return (
    <ResizablePanelGroup
      id="pa-ux-workspace"
      orientation="horizontal"
      defaultLayout={layout.defaultLayout}
      onLayoutChanged={layout.onLayoutChanged}
      className={cn("bg-background", !shell && "overflow-hidden rounded-md border")}
    >
      <ResizablePanel id="table" minSize={480}>
        <OrderTable
          grid={grid}
          onShowOriginal={onShowOriginal}
          onActivate={(row) => setActive({ uniq: String(row.entity.uniq), row })}
          store={editStore}
          detailCollapsed={collapsed}
          onOpenDetail={() => detailRef.current?.expand()}
          search={search}
        />
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel
        id="detail"
        panelRef={detailRef}
        defaultSize={380}
        minSize={320}
        maxSize={720}
        collapsible
        collapsedSize={0}
        onResize={(size) => setCollapsed(size.inPixels < 1)}
      >
        <DetailPanel grid={grid} store={editStore} uniq={active?.uniq ?? null} fallback={active?.row ?? null} onCollapse={() => detailRef.current?.collapse()} />
      </ResizablePanel>
    </ResizablePanelGroup>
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

  const root = createRoot(container)
  root.render(
    <StrictMode>
      <PortalContainerContext.Provider value={portal}>
        <App grid={grid} />
      </PortalContainerContext.Provider>
    </StrictMode>,
  )
  // ERP는 창 크기에 맞춰 .ui-grid 높이를 다시 계산한다. 새 표 높이를 그 값에 맞춘다.
  // 위쪽 머리말 높이가 바뀌면(상세검색·상태 줄 등, Shadow DOM 안이라 MutationObserver에 안 잡힘) 문서 높이가 바뀌므로 body도 본다.
  const ro = new ResizeObserver(() => syncHeight())
  ro.observe(grid.gridEl)
  ro.observe(document.body)
  const onResize = () => syncHeight()
  window.addEventListener("resize", onResize)
  mounted = { wrapper, host, root, grid, ro, onResize }
}

function unmount(status: string) {
  setStatus(status)
  html.removeAttribute("data-pa-ux")
  if (!mounted) return
  mounted.ro.disconnect()
  window.removeEventListener("resize", mounted.onResize)
  mounted.root.unmount()
  mounted.grid.detach()
  mounted.host.remove()
  mounted = null
}

function syncHeight() {
  if (!mounted) return
  const { host, grid } = mounted
  const original = wantsOriginal(grid)
  let h = grid.gridEl.offsetHeight || parseInt(grid.gridEl.style.height, 10) || 600
  // 새 화면 틀에서는 작업 영역(표 + 상세 패널)이 행 수와 관계없이 화면 아래(카드 아래 12px 여백)까지 늘 채운다.
  // 새 표는 자기 스크롤을 쓰므로 ERP 표 높이와 달라도 된다. 문서 기준 위치로 재서 페이지가 스크롤돼 있어도 같다.
  if (!original && html.getAttribute("data-pa-ux-shell") === "on") {
    const top = host.getBoundingClientRect().top + window.scrollY
    h = Math.max(320, Math.floor(window.innerHeight - top - 13))
  }
  const next = original ? "" : `${h}px`
  if (host.style.height !== next) host.style.height = next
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

// ---- 새 화면 틀(레일·☰ 메뉴)과 화면 머리말 ------------------------------------------

let shellOn = localStorage.getItem(SHELL_PREF) !== "off"
let shellMount: { host: HTMLElement; root: Root; portal: HTMLElement } | null = null

interface HeaderMount {
  view: HTMLElement
  host: HTMLElement
  root: Root
  search: ErpSearch
}
const headers = new Map<HTMLElement, HeaderMount>()

/** Shadow DOM 호스트 안에 앱 스타일·React 자리·팝업 자리를 만든다. */
function shadowParts(host: HTMLElement) {
  const shadow = host.attachShadow({ mode: "open" })
  const style = document.createElement("style")
  style.textContent = appCss
  const container = document.createElement("div")
  const portal = document.createElement("div")
  shadow.append(style, container, portal)
  return { container, portal }
}

function setShell(on: boolean) {
  shellOn = on
  try {
    localStorage.setItem(SHELL_PREF, on ? "on" : "off")
  } catch {
    /* 저장 못 해도 이번 화면에는 적용 */
  }
  evaluateShell()
  renderShell()
  window.setTimeout(() => window.dispatchEvent(new Event("resize")), 50)
}

function renderShell() {
  if (!shellMount) return
  shellMount.root.render(
    <StrictMode>
      <PortalContainerContext.Provider value={shellMount.portal}>
        {shellOn ? <Shell onTurnOff={() => setShell(false)} /> : <ShellOffButton onTurnOn={() => setShell(true)} />}
      </PortalContainerContext.Provider>
    </StrictMode>,
  )
}

function mountHeader(view: HTMLElement) {
  const search = ErpSearch.attach(view)
  if (!search) return
  const host = document.createElement("div")
  host.className = HEADER_CLASS
  view.insertBefore(host, view.firstChild)
  const { container, portal } = shadowParts(host)
  const root = createRoot(container)
  view.setAttribute("data-pa-ux-view", "on")
  search.mirroredBoxes.forEach((b) => b.setAttribute("data-pa-ux-mirrored", ""))
  root.render(
    <StrictMode>
      <PortalContainerContext.Provider value={portal}>
        <PageHeader search={search} title={stateTitle(view.getAttribute("ui-view") ?? "")} />
      </PortalContainerContext.Provider>
    </StrictMode>,
  )
  headers.set(view, { view, host, root, search })
  // 위쪽 높이가 바뀌었으니 ERP가 표 높이를 다시 재게 한다.
  window.setTimeout(() => window.dispatchEvent(new Event("resize")), 50)
}

function unmountHeader(m: HeaderMount) {
  headers.delete(m.view)
  m.root.unmount()
  m.host.remove()
  m.search.detach()
  m.search.mirroredBoxes.forEach((b) => b.removeAttribute("data-pa-ux-mirrored"))
  m.view.removeAttribute("data-pa-ux-view")
  m.view.removeAttribute("data-pa-ux-detail")
  // ERP는 창 크기가 바뀔 때 검색바 스크롤 상자 높이를 계산해 넣는다. 숨겨진 동안 계산된 값(0 등)을 지우고 다시 재게 한다.
  m.view.querySelectorAll<HTMLElement>("left-content .a-sidebar-nav-box").forEach((b) => b.style.removeProperty("height"))
  window.setTimeout(() => window.dispatchEvent(new Event("resize")), 60)
}

function evaluateShell() {
  // ERP 본 화면(로그인 뒤 메뉴가 있는 화면)에서만 켠다.
  const ready = !!document.querySelector(".a-sidebar .a-sidebar-ul") && !!readMenuReady()
  if (!ready) {
    headers.forEach(unmountHeader)
    html.removeAttribute("data-pa-ux-shell")
    return
  }
  ensureGlobalStyle()
  if (!shellMount) {
    const host = document.createElement("div")
    host.id = SHELL_ID
    host.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;z-index:1030;"
    document.body.appendChild(host)
    const { container, portal } = shadowParts(host)
    shellMount = { host, root: createRoot(container), portal }
    renderShell()
  }
  if (shellOn) html.setAttribute("data-pa-ux-shell", "on")
  else html.removeAttribute("data-pa-ux-shell")

  headers.forEach((m) => {
    if (!shellOn || !m.view.isConnected || !m.host.isConnected || !m.search.lc.isConnected || m.host.parentElement !== m.view) unmountHeader(m)
  })
  if (!shellOn) return
  const view = activeView()
  if (view && !headers.has(view)) mountHeader(view)
}

/** 메뉴가 최소 한 묶음은 그려졌는지(로그인 정보가 늦게 오면 비어 있다). */
let menuReady = false
function readMenuReady() {
  if (!menuReady) menuReady = !!readMenu()
  return menuReady
}

let timer = 0
function scheduleEvaluate() {
  if (timer) return
  timer = window.setTimeout(() => {
    timer = 0
    try {
      evaluateShell()
    } catch (e) {
      // 틀에서 오류가 나면 ERP 원래 틀로 돌린다(표는 따로 판단).
      headers.forEach(unmountHeader)
      html.removeAttribute("data-pa-ux-shell")
      console.warn("[pa-ux] 새 화면 틀을 내리고 ERP 원래 틀로 되돌렸습니다.", e)
    }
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
    if (
      records.every(
        (r) => mounted?.host.contains(r.target) || shellMount?.host.contains(r.target),
      )
    )
      return
    scheduleEvaluate()
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] })
  window.addEventListener("hashchange", scheduleEvaluate)
  // 저장하지 않은 수정이 있으면 새로고침·창 닫기 전에 묻는다. (화면 이동은 막지 않고, 돌아오면 sessionStorage에서 되살린다)
  window.addEventListener("beforeunload", (e) => {
    if (editStore.size) e.preventDefault()
  })
  scheduleEvaluate()
}
