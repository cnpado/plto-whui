/*
 * 진입점 (MAIN world content script).
 *
 * 공용 검색바가 있는 ERP 목록 화면(주문·상품·재고·정산·작업…)의 표(ui-grid)가 구조 검사를 통과하면
 * 그 자리에 새 표(Shadow DOM)를 띄우고, ERP 표는 화면 밖으로 옮겨 숨긴다(살아 있음).
 * 조건이 깨지거나 구조가 다른 표(예: 주문 SKU상품 매칭)는 ERP 표를 그대로 보인다.
 *
 * 주문 목록 화면은 새 표와 오른쪽 상세 패널을 한 작업 영역(Resizable)에 나란히 두고, 사이 선을 끌어 폭을 바꾸거나 패널을 접는다.
 * 표에서 바로 고치기는 신규 주문 화면에서만 켠다(EDIT_STATES).
 *
 * 새 화면 틀(모든 화면): 왼쪽 레일·☰ 메뉴(<div id="whui-shell">)를 띄우고 ERP 위쪽 헤더·왼쪽 메뉴·탭 줄을 숨긴다.
 * 공통 검색바가 있는 화면은 그 화면 맨 위에 머리말(제목·버튼·검색 줄·날짜 줄·상태 탭)을 넣고 ERP 검색바를 숨긴다.
 * 사용자가 끄면(whui:shell=off) ERP 원래 틀로 돌아간다.
 *
 * 페이지에 남기는 것: <html data-whui, data-whui-status, data-whui-shell>,
 * <style id="whui-global">, 새 표 호스트 <div class="whui-table-host">(ERP 표 래퍼 바로 앞, 래퍼에는 data-whui-grid),
 * 틀 호스트 <div id="whui-shell">, 화면 머리말 호스트 <div class="whui-page-header">(각 ERP 탭 화면 맨 위),
 * ERP 탭 화면·상자에 data-whui-view, data-whui-detail, data-whui-mirrored, data-whui-cloak(붙기 전 잠깐).
 */
// 옛 저장 키(pa-ux…)를 whui…로 옮긴다. 다른 모듈이 저장소를 읽기 전에 돌도록 맨 먼저 불러온다.
import "@/lib/migrate-storage"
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
import { toolbarRow } from "@/bridge/erp-toolbar"
import { ensureSkeleton, skeletonCss } from "./skeleton"

const HOST_CLASS = "whui-table-host"
const PREF_KEY = "whui:show-original"
const SHELL_ID = "whui-shell"
const SHELL_PREF = "whui:shell"
const HEADER_CLASS = "whui-page-header"
/** 표에서 바로 고치기를 허용하는 화면(ERP 「주문 정보 수정」이 있는 신규 주문). */
const EDIT_STATES = new Set(["main.order_shipment_order_list"])
/** 화면마다 모든 주문이 기본으로 가진 상태. 이 상태 배지는 표에서 눈에 띄지 않게 회색으로 둔다(보류처럼 다른 상태만 보이게). */
const SCREEN_STATUS: Record<string, string> = {
  "main.order_shipment_payment_list": "결제완료",
  "main.order_shipment_order_list": "신규주문",
}
const html = document.documentElement

/** ERP 표 하나에 붙인 새 표. ERP는 연 탭 화면마다 표를 살려 두므로 여러 개일 수 있다(보이는 것만 보인다). */
interface Mounted {
  wrapper: HTMLElement
  host: HTMLElement
  root: Root
  grid: ErpGrid
  ro: ResizeObserver
  onResize: () => void
}

const mounts = new Map<HTMLElement, Mounted>()
// 표에서 고친 값(저장 전). 새 표를 내렸다 다시 띄워도 남도록 모듈에 하나 둔다(같은 탭 sessionStorage에도 보관).
const editStore = new EditStore("whui:order-drafts")
let showOriginal = localStorage.getItem(PREF_KEY) === "1"

function ensureGlobalStyle() {
  if (document.getElementById("whui-global")) return
  const style = document.createElement("style")
  style.id = "whui-global"
  // 1) Tailwind의 @property 등록은 Shadow DOM 안에서 무시되므로 문서에 한 번 등록한다(--tw-* 변수만).
  // 2) 새 표가 켜졌을 때 ERP 표(래퍼에 data-whui-grid="hidden")를 화면 밖으로 옮긴다. 크기를 유지해 ERP 동작(렌더·선택·페이지)은 그대로 돈다.
  //    fixed로 둔다: absolute면 행이 많을 때 ERP 표 높이만큼 문서가 길어져 표 밖에 스크롤이 생긴다.
  style.textContent = `${propertyCss}
[data-whui-grid="hidden"] {
  position: fixed !important; left: -100000px !important; top: 0 !important;
  width: 1200px !important; visibility: hidden !important; pointer-events: none !important;
}
${shellCss()}`
  document.head.appendChild(style)
}

/**
 * 새 화면 틀이 켜졌을 때(html[data-whui-shell="on"]):
 * - ERP 위쪽 헤더(50px)·왼쪽 메뉴(60px)·탭 줄(38px)을 숨기고 본문을 레일(64px) 오른쪽 맨 위로 붙인다.
 * - ERP 오른쪽 아래 떠 있는 도움말 버튼 묶음은 숨기고 레일 아래 「도움말」 메뉴가 대신한다(AI 채팅 창 등 연 창은 그대로 보임).
 *   ERP 맨 위 띠 배너(.top-banner-wrap, 45px)도 숨긴다. 배너가 켜지면(.active) ERP가 본문 전체를 45px 내리므로 그 여백도 없앤다.
 * - 머리말을 넣은 탭 화면(data-whui-view)은 ERP 검색바와, 머리말이 대신 보이는 상단 버튼 상자를 숨긴다.
 *   상세검색을 열면(data-whui-detail) ERP 검색바를 상세검색 버튼 아래 오른쪽에 띄운다.
 * - 새 표가 있는 화면: 표 영역(새 표 + 상세 패널)을 카드로 두른다. 카드 위쪽 안 여백(ERP 10px)은 없앤다(양옆 10px은 안쪽 .row의 -10px과 맞물려 남긴다).
 *   ERP 표 위 도구 줄은 숨기고 새 표 도구 줄(TableToolbar)이 대신 그린다(원래 표·수정 모드에서는 다시 보인다).
 * - 막 그려진 ERP 화면(data-whui-cloak)은 머리말·새 표가 붙을 때까지 안 보이게 둔다(자리·크기는 그대로라 ERP 계산은 돈다).
 */
function shellCss() {
  const sh = `html[data-whui-shell="on"]`
  const view = `${sh} [data-whui-view="on"]`
  const card = `${sh} .a-content-tabs-box:has(.${HOST_CLASS}:not([hidden]))`
  return `
${sh} body.navbar-top { padding-top: 0 !important; }
${sh} #navbarHeight, ${sh} .a-sidebar.sidebar-fixed, ${sh} #navbar-main, ${sh} #carouselBanner, ${sh} .top-banner-wrap { display: none !important; }
${sh} .top-banner-wrap.active ~ .main-layout-wrapper { margin-top: 0 !important; height: auto !important; }
${sh} .content-wrapper.content-wrapper-main { padding-left: 64px !important; }
${sh} .fixedBtn .helpWrap { display: none !important; }
${sh} [ui-view^="main."], ${sh} #lite-home-iframe-host { margin-top: 0 !important; }
${view} left-content { display: none !important; }
${view} [data-whui-mirrored] { display: none !important; }
${view} > .page-container { width: 100% !important; padding: 0 20px 12px !important; }
${view}[data-whui-detail="open"] left-content {
  display: block !important; position: fixed !important; z-index: 1020 !important;
  top: var(--whui-detail-top, 140px) !important; right: 20px !important; width: 300px !important;
  max-height: calc(100vh - var(--whui-detail-top, 140px) - 12px) !important; overflow: auto !important;
  background: #fff !important; border: 1px solid #e4e4e7 !important; border-radius: 10px !important;
  box-shadow: 0 12px 32px -8px rgb(0 0 0 / 0.25) !important;
}
${view}[data-whui-detail="open"] left-content { height: auto !important; min-height: 0 !important; }
${view}[data-whui-detail="open"] left-content > .a-sidebar-secondary,
${view}[data-whui-detail="open"] left-content .sidebar-content,
${view}[data-whui-detail="open"] left-content .a-sidebar-nav-box { width: 100% !important; min-height: 0 !important; }
${view}[data-whui-detail="open"] left-content .sidebar-content.hide { display: block !important; }
${view}[data-whui-detail="open"] left-content .a-sidebar-nav-box { height: auto !important; }
${view}[data-whui-detail="open"] left-content .left-content-toggle,
${view}[data-whui-detail="open"] left-content .sidebar-content > .row.a-row,
${view}[data-whui-detail="open"] left-content .a-sidebar-nav-tabs,
${view}[data-whui-detail="open"] left-content .a-search > .a-row-search:has([ng-model="searchForm.search_word"]),
${view}[data-whui-detail="open"] left-content .a-search > div:has([ng-model="searchForm.sdate"]) { display: none !important; }
${card} { border: 1px solid #e4e4e7 !important; border-radius: 8px !important; background: #fff !important; overflow: hidden !important; padding-top: 0 !important; }
${sh} [data-whui-toolbar="hidden"] { display: none !important; }
${sh} [data-whui-cloak] { visibility: hidden !important; }
${skeletonCss(sh)}`
}


function setStatus(s: string) {
  html.setAttribute("data-whui-status", s)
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
 * 작업 영역: 왼쪽 새 표 | 오른쪽 상세 패널(주문 목록 화면만). 사이 선을 끌어 폭을 바꾸고(320~720px), 끝까지 밀거나 패널의 접기 버튼으로 접는다.
 * 폭·접힘은 localStorage(whui:workspace)에 남는다. 새 화면 틀에서는 ERP 카드가 테두리를 두른다.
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
  const layout = useDefaultLayout({ id: "whui:workspace", storage: localStorage })
  const detailRef = usePanelRef()
  const [collapsed, setCollapsed] = useState(false)
  const search = useTableSearch(grid.gridEl)
  // 주문 목록이 아닌 화면(상품·재고·정산…)은 상세 패널 없이 표만 둔다.
  if (!grid.isOrderList)
    return (
      <div className={cn("flex h-full flex-col bg-background", !shell && "overflow-hidden rounded-md border")}>
        <OrderTable grid={grid} onShowOriginal={onShowOriginal} store={editStore} search={search} />
      </div>
    )
  return (
    <ResizablePanelGroup
      id="whui-workspace"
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

/** ERP 목록 화면의 표 래퍼들: 직속 자식이 .ui-grid인 [id] 요소 중, 공용 검색바가 있는 탭 화면 안에 있고 창(모달) 밖인 것. */
function findWrappers(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>("[id]")).filter((w) => {
    if (!w.querySelector(":scope > .ui-grid")) return false
    if (w.closest(".modal, .modal-dialog, [uib-modal-window]")) return false
    const view = w.closest<HTMLElement>('[ui-view^="main."]')
    return !!view?.querySelector('left-content[id$="_searchbar"]')
  })
}

/** 화면 성격을 정한다: 주문 목록인지(상세 패널·도구 열 숨김), 표에서 고치기를 허용하는지. */
function classify(grid: ErpGrid, wrapper: HTMLElement) {
  const keys = new Set(grid.columnKeys())
  const state = wrapper.closest<HTMLElement>('[ui-view^="main."]')?.getAttribute("ui-view") ?? ""
  // 주문 화면(main.order_…)이면서 배송 주문 열이 있는 표만. 정산 주문관리처럼 열이 비슷한 다른 화면은 빼고 표만 둔다.
  grid.isOrderList = state.startsWith("main.order_") && keys.has("shop_ord_no") && keys.has("ord_status")
  grid.editScreen = grid.isOrderList && EDIT_STATES.has(state)
  grid.screenStatus = grid.isOrderList ? (SCREEN_STATUS[state] ?? null) : null
}

function mount(wrapper: HTMLElement, grid: ErpGrid) {
  ensureGlobalStyle()
  classify(grid, wrapper)
  const host = document.createElement("div")
  host.className = HOST_CLASS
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
  const m: Mounted = { wrapper, host, root, grid, ro: new ResizeObserver(() => syncHeight(m)), onResize: () => syncHeight(m) }
  // ERP는 창 크기에 맞춰 .ui-grid 높이를 다시 계산한다. 위쪽 머리말 높이가 바뀌면(Shadow DOM 안이라 MutationObserver에 안 잡힘)
  // 문서 높이가 바뀌므로 body도 본다.
  // 그래서 표가 든 탭 화면(body 높이는 고정일 수 있음)과 그 위 머리말도 본다.
  m.ro.observe(grid.gridEl)
  m.ro.observe(document.body)
  const view = wrapper.closest<HTMLElement>('[ui-view^="main."]')
  if (view) m.ro.observe(view)
  const header = view?.querySelector<HTMLElement>(`:scope > .${HEADER_CLASS}`) ?? view?.parentElement?.querySelector<HTMLElement>(`:scope > .${HEADER_CLASS}`)
  if (header) m.ro.observe(header)
  window.addEventListener("resize", m.onResize)
  mounts.set(wrapper, m)
}

function unmount(m: Mounted) {
  mounts.delete(m.wrapper)
  m.ro.disconnect()
  window.removeEventListener("resize", m.onResize)
  m.root.unmount()
  m.grid.detach()
  m.host.remove()
  m.wrapper.removeAttribute("data-whui-grid")
  toolbarRow(m.grid.gridEl)?.removeAttribute("data-whui-toolbar")
}

function syncHeight(m: Mounted) {
  const { host, grid } = m
  if (host.hidden) return
  const original = wantsOriginal(grid)
  let h = grid.gridEl.offsetHeight || parseInt(grid.gridEl.style.height, 10) || 600
  // 새 화면 틀에서는 작업 영역(표 + 상세 패널)이 행 수와 관계없이 화면 아래(카드 아래 12px 여백)까지 늘 채운다.
  // 새 표는 자기 스크롤을 쓰므로 ERP 표 높이와 달라도 된다. 문서 기준 위치로 재서 페이지가 스크롤돼 있어도 같다.
  if (!original && html.getAttribute("data-whui-shell") === "on") {
    const top = host.getBoundingClientRect().top + window.scrollY
    h = Math.max(320, Math.floor(window.innerHeight - top - 13))
  }
  const next = original ? "" : `${h}px`
  if (host.style.height !== next) host.style.height = next
  host.style.marginBottom = original ? "8px" : ""
}

/** 모든 ERP 목록 표를 살펴 새 표를 붙이거나 내리고, 보이는 화면의 것만 보인다. */
function evaluate() {
  const wrappers = findWrappers()
  for (const m of [...mounts.values()]) {
    if (!wrappers.includes(m.wrapper) || !m.host.isConnected || m.host.nextElementSibling !== m.wrapper) unmount(m)
  }
  const reasons: string[] = []
  for (const w of wrappers) {
    if (mounts.has(w) || !w.parentElement) continue
    const r = ErpGrid.attach(w)
    if (!r.ok) {
      // 구조가 다른 표는 붙지 않고 ERP 표를 그대로 둔다. 표가 늦게 준비되면 다음 변화 때 다시 본다.
      if (!w.closest(".ng-hide, [hidden]")) reasons.push(`${w.id}:${r.reason}`)
      continue
    }
    mount(w, r.grid)
  }

  // ERP 탭 전환·국내/해외 전환(ng-show)으로 래퍼가 숨으면 새 표도 숨긴다.
  let status = reasons.length ? `off:${reasons.join(",")}` : "off:no-grid"
  // 도구 줄은 같은 화면의 국내/해외 표가 함께 쓴다. 보이는 새 표가 하나라도 있으면 숨긴다.
  const toolbars = new Map<HTMLElement, boolean>()
  for (const m of mounts.values()) {
    const visible = !m.wrapper.closest(".ng-hide, [hidden]")
    const on = visible && !wantsOriginal(m.grid)
    m.host.hidden = !visible
    if (on) m.wrapper.setAttribute("data-whui-grid", "hidden")
    else m.wrapper.removeAttribute("data-whui-grid")
    // ERP 표 위 도구 줄: 새 화면 틀에서는 새 표 도구 줄이 대신 그리므로 숨긴다(원래 표·수정 모드에서는 다시 보인다).
    const tb = toolbarRow(m.grid.gridEl)
    if (tb) toolbars.set(tb, (toolbars.get(tb) ?? false) || (on && html.getAttribute("data-whui-shell") === "on"))
    if (visible) status = m.grid.isEditMode() ? "on:edit-mode" : showOriginal ? "on:original" : "on"
  }
  toolbars.forEach((hide, tb) => (hide ? tb.setAttribute("data-whui-toolbar", "hidden") : tb.removeAttribute("data-whui-toolbar")))
  for (const m of mounts.values()) syncHeight(m)
  if (status.startsWith("on")) html.setAttribute("data-whui", "on")
  else html.removeAttribute("data-whui")
  setStatus(status)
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
  view.setAttribute("data-whui-view", "on")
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
  m.view.removeAttribute("data-whui-view")
  m.view.removeAttribute("data-whui-detail")
  // ERP는 창 크기가 바뀔 때 검색바 스크롤 상자 높이를 계산해 넣는다. 숨겨진 동안 계산된 값(0 등)을 지우고 다시 재게 한다.
  m.view.querySelectorAll<HTMLElement>("left-content .a-sidebar-nav-box").forEach((b) => b.style.removeProperty("height"))
  window.setTimeout(() => window.dispatchEvent(new Event("resize")), 60)
}

function evaluateShell() {
  // ERP 본 화면(로그인 뒤 메뉴가 있는 화면)에서만 켠다.
  const ready = !!document.querySelector(".a-sidebar .a-sidebar-ul") && !!readMenuReady()
  if (!ready) {
    headers.forEach(unmountHeader)
    html.removeAttribute("data-whui-shell")
    return
  }
  ensureGlobalStyle()
  ensureSkeleton()
  if (!shellMount) {
    const host = document.createElement("div")
    host.id = SHELL_ID
    host.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;z-index:1030;"
    document.body.appendChild(host)
    const { container, portal } = shadowParts(host)
    shellMount = { host, root: createRoot(container), portal }
    renderShell()
  }
  if (shellOn) html.setAttribute("data-whui-shell", "on")
  else {
    html.removeAttribute("data-whui-shell")
    uncloakAll()
  }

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

// ---- 화면을 바꿀 때 ERP 원래 화면이 잠깐 보이지 않게 ---------------------------------
//
// ERP는 화면을 바꿀 때마다(다시 와도) 화면을 새로 그린다. 머리말·새 표는 그 뒤에 붙으므로 그 사이(0.2~2초)
// ERP 검색바·상태 상자·표가 보였다. 새 ERP 화면이 DOM에 들어오는 순간(MutationObserver 콜백은 그리기 전에 돈다)
// 화면을 가리고, 이 화면에 늘 붙던 것(머리말·새 표)이 다 붙으면 보인다.
// 무엇이 붙는지는 화면마다 배워 둔다(whui:claimed-views). 처음 보는 화면은 가리지 않는다(붙지 않는 화면이 비어 보이지 않게).
// 늦어지면 CLOAK_MAX 뒤에 그냥 보이고, 그때 붙은 것만 다음에 기다린다.

type Claim = { h: boolean; t: boolean }
const CLAIM_KEY = "whui:claimed-views"
const CLOAK_MAX = 3000
/** 확인한 주문 화면: 머리말과 새 표가 붙는다. */
const CLAIM_SEED: Record<string, Claim> = Object.fromEntries(
  [
    "main.order_shipment_payment_list",
    "main.order_shipment_order_list",
    "main.order_shipment_unstoring_list",
    "main.order_shipment_delivery_list",
    "main.order_shipment_fulfillment_order_list",
    "main.order_shipment_integrated_list",
    "main.order_shipment_claim_list",
    "main.order_customer_inquiry_list",
  ].map((k) => [k, { h: true, t: true }]),
)
let claims: Record<string, Claim> = (() => {
  try {
    return { ...CLAIM_SEED, ...(JSON.parse(localStorage.getItem(CLAIM_KEY) ?? "{}") as Record<string, Claim>) }
  } catch {
    return { ...CLAIM_SEED }
  }
})()
function learn(state: string, c: Claim | null) {
  const prev = claims[state]
  if (c ? prev?.h === c.h && prev?.t === c.t : !prev) return
  claims = { ...claims }
  if (c) claims[state] = c
  else delete claims[state]
  try {
    localStorage.setItem(CLAIM_KEY, JSON.stringify(claims))
  } catch {
    /* 저장 못 해도 이번에는 적용 */
  }
}

const seenViews = new WeakSet<HTMLElement>()
const cloaks = new Map<HTMLElement, { want: Claim; until: number }>()

/** 새로 들어온 ERP 화면을 가린다. MutationObserver 콜백에서 바로 부른다(그리기 전). */
function cloakNewViews() {
  if (!shellOn || html.getAttribute("data-whui-shell") !== "on") return
  for (const v of document.querySelectorAll<HTMLElement>('[ui-view^="main."]')) {
    if (seenViews.has(v)) continue
    seenViews.add(v)
    const want = claims[v.getAttribute("ui-view") ?? ""]
    if (!want || (!want.h && !want.t) || headers.has(v)) continue
    v.setAttribute("data-whui-cloak", "")
    cloaks.set(v, { want, until: performance.now() + CLOAK_MAX })
  }
}

function partsOf(v: HTMLElement): Claim {
  return { h: headers.has(v), t: [...mounts.values()].some((m) => v.contains(m.host) && !m.host.hidden) }
}

/** 다 붙은 화면은 보이고, 늦은 화면도 보인다. 보이는 화면에 붙은 것을 배운다. */
function settleCloaks() {
  for (const [v, c] of cloaks) {
    if (!v.isConnected) {
      cloaks.delete(v)
      continue
    }
    const got = partsOf(v)
    const done = (!c.want.h || got.h) && (!c.want.t || got.t)
    const late = performance.now() > c.until
    if (!done && !late) continue
    v.removeAttribute("data-whui-cloak")
    cloaks.delete(v)
    if (!done) learn(v.getAttribute("ui-view") ?? "", got.h || got.t ? got : null)
  }
  const view = activeView()
  if (view && !cloaks.has(view) && html.getAttribute("data-whui-shell") === "on") {
    const got = partsOf(view)
    const state = view.getAttribute("ui-view") ?? ""
    const prev = claims[state]
    // 더 붙은 것만 배운다(국내/해외 탭처럼 표가 잠깐 숨는 때에 기대를 낮추지 않게).
    if ((got.h || got.t) && (!prev || (got.h && !prev.h) || (got.t && !prev.t))) learn(state, { h: got.h || !!prev?.h, t: got.t || !!prev?.t })
  }
}

function uncloakAll() {
  cloaks.forEach((_, v) => v.removeAttribute("data-whui-cloak"))
  cloaks.clear()
}

let timer = 0
let timerAt = 0
function scheduleEvaluate() {
  // 가린 화면이 있으면 바로바로 다시 본다(가린 시간을 줄인다).
  const delay = cloaks.size ? 30 : 150
  const at = performance.now() + delay
  if (timer) {
    if (timerAt <= at) return
    window.clearTimeout(timer)
  }
  timerAt = at
  timer = window.setTimeout(() => {
    timer = 0
    try {
      evaluateShell()
    } catch (e) {
      // 틀에서 오류가 나면 ERP 원래 틀로 돌린다(표는 따로 판단).
      headers.forEach(unmountHeader)
      html.removeAttribute("data-whui-shell")
      console.warn("[whui] 새 화면 틀을 내리고 ERP 원래 틀로 되돌렸습니다.", e)
    }
    try {
      evaluate()
    } catch (e) {
      // 어떤 오류든 ERP 표를 되살리고 멈춘다.
      for (const m of [...mounts.values()]) unmount(m)
      html.removeAttribute("data-whui")
      setStatus("off:error")
      console.warn("[whui] 새 표를 내리고 ERP 표로 되돌렸습니다.", e)
    }
    try {
      settleCloaks()
    } catch {
      uncloakAll()
    }
    // 가린 화면이 남아 있으면 DOM 변화가 없어도 다시 본다(늦은 화면을 CLOAK_MAX 뒤에 보이도록).
    if (cloaks.size) scheduleEvaluate()
  }, delay)
}

if (window.top === window && !(window as unknown as { __whui?: boolean }).__whui) {
  ;(window as unknown as { __whui?: boolean }).__whui = true
  new MutationObserver((records) => {
    // 새 표 안쪽 변화는 무시한다.
    if (
      records.every(
        (r) => [...mounts.values()].some((m) => m.host.contains(r.target)) || shellMount?.host.contains(r.target),
      )
    )
      return
    try {
      cloakNewViews()
    } catch {
      uncloakAll()
    }
    scheduleEvaluate()
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] })
  window.addEventListener("hashchange", scheduleEvaluate)
  // 저장하지 않은 수정이 있으면 새로고침·창 닫기 전에 묻는다. (화면 이동은 막지 않고, 돌아오면 sessionStorage에서 되살린다)
  window.addEventListener("beforeunload", (e) => {
    if (editStore.size) e.preventDefault()
  })
  scheduleEvaluate()
}
