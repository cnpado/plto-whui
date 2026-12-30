/*
 * 진입점 (MAIN world content script).
 *
 * 공용 검색바가 있는 ERP 목록 화면(주문·상품·재고·정산·작업…)의 표(ui-grid)가 구조 검사를 통과하면
 * 그 자리에 새 표(Shadow DOM)를 띄우고, ERP 표는 화면 밖으로 옮겨 숨긴다(살아 있음).
 * 조건이 깨지거나 구조가 다른 표(예: 주문 SKU상품 매칭)는 ERP 표를 그대로 보인다.
 *
 * 주문 목록 화면은 새 표와 오른쪽 상세 패널을 한 작업 영역(Resizable)에 나란히 두고, 사이 선을 끌어 폭을 바꾸거나 패널을 접는다.
 * 표에서 바로 고치기는 ERP 저장 기능과 권한, 행 상태를 확인한다.
 *
 * 새 화면 틀(모든 화면): 왼쪽 레일·☰ 메뉴(<div id="whui-shell">)를 띄우고 ERP 위쪽 헤더·왼쪽 메뉴·탭 줄을 숨긴다.
 * 공통 검색바가 있는 화면은 그 화면 맨 위에 머리말(제목·버튼·검색 줄·날짜 줄·상태 탭)을 넣고 ERP 검색바를 숨긴다.
 * 사용자가 끄면(whui:shell=off) ERP 원래 틀로 돌아간다.
 *
 * 페이지에 남기는 것: <html data-whui, data-whui-status, data-whui-shell>,
 * <style id="whui-global">, 새 표 호스트 <div class="whui-table-host">(ERP 표 래퍼 바로 앞, 래퍼에는 data-whui-grid),
 * 틀 호스트 <div id="whui-shell">, 화면 머리말 호스트 <div class="whui-page-header">(각 ERP 탭 화면 맨 위),
 * 고정 틀 호스트 <div id="whui-frame">(주문·상품 화면, 본문 맨 앞)와 <html data-whui-frame>,
 * ERP 탭 화면·상자에 data-whui-view, data-whui-detail, data-whui-mirrored, data-whui-cloak(붙기 전 잠깐).
 */
// 옛 저장 키(pa-ux…)를 whui…로 옮긴다. 다른 모듈이 저장소를 읽기 전에 돌도록 맨 먼저 불러온다.
import "@/lib/migrate-storage"
import { Activity, memo, StrictMode, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { createRoot, type Root } from "react-dom/client"

import appCss from "virtual:app-css"
import { setupShipments } from "@/ui/Shipments"
import propertyCss from "virtual:property-css"
import { ErpGrid, type ErpRow } from "@/bridge/erp-grid"
import { orderListStates, orderNavigation } from "@/bridge/order-navigation"
import { OrderTable } from "@/ui/OrderTable"
import { ProductSheet } from "@/ui/ProductSheet"
import { ServiceSheet } from "@/ui/ServiceSheet"
import { panelCss } from "@/styles/service-panel"
import { DetailPanel } from "@/ui/DetailPanel"
import { TeamMemos } from "@/ui/TeamMemos"
import { PriceRestorer } from "@/ui/PriceRestorer"
import { AccessProvider } from "@/ui/SystemSettings"
import { Button } from "@/components/ui/button"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, useDefaultLayout, usePanelRef } from "@/components/ui/resizable"
import { cn } from "@/lib/utils"
import { AskHost } from "@/ui/AskHost"
import { NoticeProvider } from "@/components/ui/notice"
import { useShellMode } from "@/lib/shell-mode"
import { PortalContainerContext, bridgeShadowFocus } from "@/lib/portal"
import { installScrollbars } from "@/lib/overlay-scrollbars"
import { EditStore } from "@/bridge/order-edit"
import { PRODUCT_STATES, TYPE_TAB_STATES, ErpSearch } from "@/bridge/erp-search"
import { workTabKey, activeView, openErpTab, currentState, hasErpView, menuLinkFor, onStateChange, readMenu, stateTitle, transitioning } from "@/bridge/erp-shell"
import { Shell, ShellOffButton } from "@/ui/shell/Shell"
import { UpdateDialog } from "@/ui/UpdateDialog"
import { PageHeader } from "@/ui/shell/PageHeader"
import { TypeTabs } from "@/ui/shell/TypeTabs"
import { CategoryFrame } from "@/ui/CategoryFrame"
import { Dispatch } from "@/ui/Dispatch"
import { dispatchSource, dispatchTitle, setDispatchAccount, useDispatchAccount } from "@/ui/dispatch-mode"
import type { DispatchGrid } from "@/bridge/dispatch"
import { useTableSearch } from "@/ui/HeaderFilter"
import { toolbarRow } from "@/bridge/erp-toolbar"
import { createTablePreview } from "./table-preview"
import { ensureSkeleton, skeletonCss } from "./skeleton"
import { syncDetailDialogs } from "./detail-dialog"
import { setupTakeoverDialogs } from "./takeover-dialogs"
import { syncConnectedTables } from "./connected-tables"
import { syncNativeTables } from "./native-tables"
import { retryDelay, screenChanges } from "./screen-changes"
import { LAYER } from "@/lib/layers"
import { labelWorkModals, nativeColors, overlayCss, syncAlertFocus } from "./overlays"
import { HeaderSkeleton, TypeTabsSkeleton, WorkspaceSkeleton } from "@/ui/Skeletons"
import { diag, screenTiming } from "@/lib/diag"
import { logFallback, logReturn, noteScreen, startFallbackLog } from "@/lib/fallback-log"
import { useFallbackPrompt } from "@/ui/FallbackReason"

const HOST_CLASS = "whui-table-host"
const PREF_KEY = "whui:show-original"
const SHELL_ID = "whui-shell"
const SHELL_PREF = "whui:shell"
const HEADER_CLASS = "whui-page-header"
/** 화면마다 모든 주문이 기본으로 가진 상태. */
const SCREEN_STATUS: Record<string, string> = {
  "main.order_shipment_payment_list": "결제완료",
  "main.order_shipment_order_list": "신규주문",
}
/**
 * 고정 틀(frame)로 그리는 화면. 머리말·표·상세 패널을 ERP 화면 밖 한 자리에 두고, 화면을 바꾸면 내용(ERP 검색바·표)만 갈아 끼운다.
 * 나머지 화면은 지금처럼 ERP 화면마다 머리말·새 표를 붙인다.
 */
const FRAME_STATES = new Set([
  "main.work",
  ...PRODUCT_STATES,
  ...orderListStates,
  "main.order_customer_inquiry_list",
])
const FRAME_ID = "whui-frame"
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
/* 곧 공용 표로 바뀔 그리드. 자리는 두고 원본이 먼저 보이지 않게 한다(content/connected-tables). */
[data-whui-grid="wait"] { visibility: hidden !important; }
${shellCss()}
${panelCss}`
  document.head.appendChild(style)
}

/**
 * 새 화면 틀이 켜졌을 때(html[data-whui-shell="on"]):
 * - ERP 위쪽 헤더(50px)·왼쪽 메뉴(60px)·탭 줄(38px)을 숨기고 본문을 레일(64px) 오른쪽 맨 위로 붙인다.
 * - ERP 오른쪽 아래 떠 있는 도움말 버튼 묶음은 숨기고 레일 아래 「도움말」 메뉴가 대신한다(AI 채팅 창 등 연 창은 그대로 보임).
 *   ERP 맨 위 띠 배너(.top-banner-wrap, 45px)도 숨긴다. 배너가 켜지면(.active) ERP가 본문 전체를 45px 내리므로 그 여백도 없앤다.
 * - 머리말을 넣은 탭 화면(data-whui-view)은 ERP 검색바와, 머리말이 대신 보이는 상단 버튼 상자를 숨긴다.
 *   상세검색을 열면(data-whui-detail) ERP 검색바를 상세검색 버튼 아래 오른쪽에 띄운다.
 * - 새 표가 있는 화면: 표 영역(새 표 + 상세 패널)은 테두리 없이 흰 바탕에 바로 놓는다. 위쪽 안 여백(ERP 10px)은 없앤다(양옆 10px은 안쪽 .row의 -10px과 맞물려 남긴다).
 *   ERP 표 위 도구 줄은 숨기고 새 표 도구 줄(TableToolbar)이 대신 그린다(원래 표·수정 모드에서는 다시 보인다).
 * - 막 그려진 ERP 화면(data-whui-cloak)은 머리말·새 표가 붙을 때까지 안 보이게 둔다(자리·크기는 그대로라 ERP 계산은 돈다).
 * - 고정 틀 화면(html[data-whui-frame="on"]): 틀(#whui-frame)이 본문 맨 위에서 화면 높이를 채우고, ERP 화면은 그 뒤에
 *   보이지 않게 둔다(fixed라 문서 길이에 안 들어감, 자리·크기는 남아 ERP 계산은 돈다). 상세검색을 열면 ERP 검색바만 보인다.
 *   원래 표·수정 모드(="original")에서는 틀이 머리말만 그리고 ERP 화면이 그 아래 그대로 보인다.
 */
function shellCss() {
  const sh = `html[data-whui-shell="on"]`
  const view = `${sh} [data-whui-view="on"]`
  const behindFrame = `${sh}[data-whui-frame="on"] .content-wrapper-main > [ui-view]`
  const framedView = `${behindFrame}:is(${[...FRAME_STATES].map(state => `[ui-view="${state}"]`).join(",")})`
  const drawer = `${view}[data-whui-detail="open"] left-content`
  const card = `${sh} .a-content-tabs-box:has(.${HOST_CLASS}:not([hidden]))`
  return `
${sh} body.navbar-top { padding-top: 0 !important; }
${sh} #navbarHeight, ${sh} .a-sidebar.sidebar-fixed, ${sh} #navbar-main, ${sh} #carouselBanner, ${sh} .top-banner-wrap { display: none !important; }
${sh} .top-banner-wrap.active ~ .main-layout-wrapper { margin-top: 0 !important; height: auto !important; }
${sh} .content-wrapper.content-wrapper-main { padding-left: 64px !important; padding-top: var(--whui-tab-height, 0px) !important; }
/* 도움말을 숨겨도 플토의 고정 상자(49px)는 투명하게 맨 앞에 남아 오른쪽 아래 버튼의 클릭을 가로챈다. 상자는 클릭을 통과시킨다. */
${sh} .fixedBtn { pointer-events: none !important; }
${sh} .fixedBtn > * { pointer-events: auto; }
${sh} .fixedBtn .helpWrap { display: none !important; }
${sh} [ui-view^="main."], ${sh} #lite-home-iframe-host { margin-top: 0 !important; }
${view} left-content { display: none !important; }
${view} [data-whui-mirrored] { display: none !important; }
/* 조건과 표 사이의 ERP 회색 선과, 머리말에 이미 있는 「현재 리스트는 … 입니다」 문장은 뺀다. */
${view} :is(.a-content-nav-tabs-line, .a-content-nav-tabs-box > div[style*="border-bottom"], .a-content-search) { display: none !important; }
/* ERP의 파란 안내 띠는 색조 면, 정산 요약 상자는 옅은 면으로 둔다. */
${view} .a-content-hint > .label {
  display: block !important; margin: 0 0 8px !important; padding: 8px 12px !important; border: 0 !important; border-radius: 8px !important;
  background: ${nativeColors.infoBg} !important; color: ${nativeColors.infoFg} !important;
  font: 400 12px/16px "Asta Sans Variable", sans-serif !important; text-align: left !important; white-space: normal !important;
}
${view} .a-content-hint > .p-10 { margin: 0 0 8px !important; padding: 8px 12px !important; border: 0 !important; border-radius: 8px !important; background: ${nativeColors.field} !important; }
${view} > .page-container { width: 100% !important; padding: 0 20px 12px !important; }
${view}[data-whui-detail="open"] left-content {
  display: block !important; position: fixed !important; z-index: ${LAYER.detailSearch} !important;
  top: var(--whui-detail-top, 140px) !important; right: 16px !important; width: 448px !important;
  max-height: calc(100vh - var(--whui-detail-top, 140px) - 12px) !important; overflow: auto !important;
  background: ${nativeColors.background} !important; border: 0 !important; border-radius: 12px !important;
  box-shadow: ${nativeColors.elev3} !important;
}
${view}[data-whui-detail="open"] left-content { height: auto !important; min-height: 0 !important; }
/* 안쪽 상자의 바탕·테두리·스크롤을 없애 흰 드로어 하나로 보이게 한다. 스크롤은 드로어에서만 한다. */
${drawer} > .a-sidebar-secondary,
${drawer} .sidebar-content,
${drawer} .a-sidebar-nav-box {
  width: 100% !important; min-height: 0 !important; padding: 0 !important; border: 0 !important;
  background: transparent !important; overflow: visible !important;
}
${drawer} .tab-pane { padding: 0 16px !important; }
${drawer} .a-search:not(.ng-hide) { display: flex !important; flex-direction: column; }
${drawer} .a-search .a-row-search { margin: 0 !important; }
${drawer} .a-search .a-row-search > .col-xs-12 { float: none !important; width: 100% !important; padding: 0 !important; }
${drawer} .a-search h6 { margin: 0 !important; padding: 16px 0 8px !important; color: ${nativeColors.muted} !important; font: 500 12px/16px "Asta Sans Variable", sans-serif !important; }
/* 조건 칸은 두 열. 숨긴 항목(ng-hide)은 자리를 차지하지 않는다. */
${drawer} .a-search > .a-row-search:not(.a-row-search-btn-group) > .col-xs-12:has(> div > select) {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
}
${drawer} .a-search > div:not(.a-row-search) .a-row-search > .col-xs-12 + .col-xs-12 { margin-top: 8px !important; }
${drawer} .a-search :is(select.form-control:not(.select2-hidden-accessible), .select2-selection--single) { height: 32px !important; margin: 0 !important; }
${drawer} .a-search .select2-container { display: block !important; }
${drawer} .a-search .select2-selection--single { display: flex !important; align-items: center; padding: 0 !important; }
${drawer} .a-search .select2-selection__rendered { flex: 1; min-width: 0; }
/* 검색·초기화는 스크롤해도 보이도록 맨 아래에 붙인다. 검색은 공통 주 버튼 모양을 그대로 쓴다. */
${drawer} .a-search > .a-row-search-btn-group:not(.ng-hide) {
  display: flex !important; order: 1; gap: 8px; position: sticky; bottom: 0; z-index: 1;
  padding: 16px 0 !important; background: ${nativeColors.background} !important;
}
${drawer} .a-row-search-btn-group::before, ${drawer} .a-row-search-btn-group::after { display: none !important; }
${drawer} .a-row-search-btn-group > [class*="col-"] { float: none !important; flex: 1; width: auto !important; padding: 0 !important; }
${drawer} .a-row-search-btn-group .btn { height: 32px !important; padding: 0 12px !important; }
${view}[data-whui-detail="open"] left-content .sidebar-content.hide { display: block !important; }
${view}[data-whui-detail="open"] left-content .a-sidebar-nav-box { height: auto !important; }
${view}[data-whui-detail="open"] left-content .left-content-toggle,
${view}[data-whui-detail="open"] left-content .sidebar-content > .row.a-row,
${view}[data-whui-detail="open"] left-content .a-sidebar-nav-tabs,
${view}[data-whui-detail="open"] left-content .a-search > .a-row-search:has([ng-model="searchForm.search_word"]),
${view}[data-whui-detail="open"] left-content .a-search > div:has([ng-model="searchForm.sdate"]) { display: none !important; }
${card} { border: 0 !important; border-radius: 0 !important; background: ${nativeColors.background} !important; overflow: hidden !important; padding-top: 0 !important; }
${sh} [data-whui-toolbar="hidden"] { display: none !important; }
${sh} [data-whui-cloak] { visibility: hidden !important; }
/* 새 화면이 ERP 창을 대신 다루는 동안(bridge/category-assign) 창과 가림막을 보이지 않게 둔다. */
html[data-whui-quiet-modal] body :is(.modal, .modal-backdrop) { opacity: 0 !important; pointer-events: none !important; animation: none !important; transition: none !important; }
#${FRAME_ID} { display: none; }
${sh}[data-whui-frame] #${FRAME_ID} { display: block; }
${sh}[data-whui-frame="on"] #${FRAME_ID} { height: calc(100vh - var(--whui-tab-height, 0px)); }
/* ERP의 body 최소 폭(1399px)을 풀어 좁은 창에서도 표가 창 안에 맞게 줄고 고정 열이 풀리게 한다. */
${sh}[data-whui-frame="on"] body { min-width: 0 !important; }
${behindFrame} {
  position: fixed !important; top: var(--whui-tab-height, 0px) !important; left: 64px !important; right: 0 !important; height: calc(100vh - var(--whui-tab-height, 0px)) !important; margin: 0 !important;
  overflow: hidden !important; visibility: hidden !important; pointer-events: none !important;
}
/* Angular가 화면을 조립하는 첫 순간부터 검색바와 원본 표를 최종 배치로 둔다.
   상세검색과 원래 표로 전환하면 제한을 풀고 ERP가 다시 잰다. */
${framedView}:not([data-whui-detail="open"]) left-content[id$="_searchbar"]:not(.modal *, [role="dialog"] *) { display: none !important; }
${framedView} pa-ui-grid[parent="domestic"]:not(.modal *, [role="dialog"] *) {
  width: 1200px !important;
}
/* 원본도 가상 목록이다. 높이만 제한해 보이지 않는 행의 Angular 바인딩을 줄인다.
   조회 건수·페이지 크기·선택·정렬에는 원본 전체 데이터와 API를 그대로 쓴다. */
${framedView} :is(pa-ui-grid[parent="domestic"], [data-whui-grid="hidden"]):not(.modal *, [role="dialog"] *) > .ui-grid {
  max-height: 360px !important;
  contain: layout paint;
}
${sh}[data-whui-frame="on"] [data-whui-detail="open"] left-content { visibility: visible !important; pointer-events: auto !important; }
${skeletonCss(`${sh}:not([data-whui-frame])`)}
${overlayCss(sh)}`
}


function setFlag(el: Element, key: string, value: string) {
  if (el.getAttribute(key) !== value) el.setAttribute(key, value)
}

function setStatus(s: string) {
  setFlag(html, "data-whui-status", s)
}

/** 지금 원래 ERP 표를 보여야 하는지: 사용자가 골랐거나, ERP가 「주문 정보 수정」 모드일 때. */
function wantsOriginal(grid: ErpGrid) {
  return showOriginal || grid.isEditMode()
}

function App({ grid, frameSearch }: { grid: ErpGrid; frameSearch?: ErpSearch | null }) {
  const [original, setOriginal] = useState(showOriginal)
  // 상세 패널에 보일 주문. 다시 불러오면 행 객체가 바뀌므로 uniq로 찾고, 못 찾으면 마지막 행 객체를 그대로 보인다.
  const [active, setActive] = useState<{ uniq: string; row: ErpRow } | null>(null)
  const editMode = useSyncExternalStore(grid.subscribe, grid.isEditMode)
  const lastEditMode = useRef(editMode)
  // 수정 모드에 들어가고 나올 때 ERP 표 숨김·높이를 다시 맞춘다.
  useEffect(() => {
    if (lastEditMode.current === editMode) return
    lastEditMode.current = editMode
    // ERP 수정 모드는 설계상 원래 표로 바뀐다. 이유는 묻지 않고 횟수만 남긴다.
    if (editMode) logFallback("edit")
    refreshAll()
  }, [editMode])
  const [reasonPrompt, askReason] = useFallbackPrompt()

  const toggle = (next: boolean) => {
    if (!next) logReturn("table")
    showOriginal = next
    localStorage.setItem(PREF_KEY, next ? "1" : "0")
    setOriginal(next)
    refreshAll()
  }
  if (editMode) {
    // ERP 수정 모드는 셀을 입력칸으로 바꾸고 저장할 때 그 입력칸을 읽는다. 새 표는 아직 입력칸을 그리지 않는다.
    return (
      <div className="flex h-9 items-center gap-2 rounded-md border border-warning-line bg-warning-bg px-3 text-warning-fg">
        주문 정보 수정 중에는 원래 표에서 편집합니다. 수정을 저장하거나 끝내면 새 표로 돌아옵니다.
      </div>
    )
  }
  if (original) {
    return (
      <div className="flex h-9 items-center gap-2 rounded-md bg-muted px-3 text-muted-foreground">
        원래 ERP 표를 보고 있습니다.
        <Button variant="outline" size="xs" className="ml-auto h-7 bg-background px-3" onClick={() => toggle(false)}>
          새 표로 보기
        </Button>
      </div>
    )
  }
  return <>
    {reasonPrompt}
    <Workspace grid={grid} frameSearch={frameSearch} active={active} setActive={setActive} onShowOriginal={() => askReason("table", () => toggle(true))} />
  </>
}

/**
 * 작업 영역: 왼쪽 새 표 | 오른쪽 상세 패널(주문 목록 화면만). 사이 선을 끌어 폭을 바꾸고(320~720px), 끝까지 밀거나 패널의 접기 버튼으로 접는다.
 * 폭·접힘은 localStorage(whui:workspace)에 남는다. 표와 상세 패널은 선이 아니라 면(흰 바탕 / 옅은 회색)으로 나뉜다.
 */
function Workspace({
  grid,
  frameSearch,
  active,
  setActive,
  onShowOriginal,
}: {
  grid: ErpGrid
  frameSearch?: ErpSearch | null
  active: { uniq: string; row: ErpRow } | null
  setActive: (a: { uniq: string; row: ErpRow }) => void
  onShowOriginal?: () => void
}) {
  const shell = useShellMode()
  const layout = useDefaultLayout({ id: "whui:workspace", storage: localStorage })
  const detailRef = usePanelRef()
  const [section, setSection] = useState<"info" | "memo" | "log">("info")
  const [collapsed, setCollapsed] = useState(false)
  const search = useTableSearch(grid.gridEl, frameSearch)
  if (shell && frameEnabled() && grid.serviceKind && onShowOriginal) {
    return <ServiceSheet grid={grid} store={editStore} search={search} onShowOriginal={onShowOriginal} />
  }
  if (grid.skuProduct || grid.gridEl.closest('[ui-view="main.online_product_list"]')) {
    return <ProductSheet grid={grid} onShowOriginal={onShowOriginal} store={editStore} search={search} />
  }
  // 주문 목록이 아닌 화면(상품·재고·정산…)은 상세 패널 없이 표만 둔다.
  if (!grid.isOrderList)
    return (
      <div className={cn("flex h-full flex-col bg-background", !shell && "overflow-hidden rounded-md")}>
        <OrderTable grid={grid} onShowOriginal={onShowOriginal} store={editStore} search={search} />
      </div>
    )
  return (
    <ResizablePanelGroup
      id="whui-workspace"
      orientation="horizontal"
      defaultLayout={layout.defaultLayout}
      onLayoutChanged={layout.onLayoutChanged}
      className={cn("bg-background", !shell && "overflow-hidden rounded-md")}
    >
      <ResizablePanel id="table" minSize={480}>
        <OrderTable
          grid={grid}
          onShowOriginal={onShowOriginal}
          onActivate={(row, target = "info") => {
            setSection(current => target === "info" && current === "log" ? "log" : target)
            setActive({ uniq: String(row.entity.uniq), row })
          }}
          store={editStore}
          detailCollapsed={collapsed}
          onOpenDetail={() => detailRef.current?.expand()}
          search={search}
        />
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel
        id="detail"
        groupResizeBehavior="preserve-pixel-size"
        panelRef={detailRef}
        defaultSize={380}
        minSize={320}
        maxSize={720}
        collapsible
        collapsedSize={0}
        onResize={(size) => setCollapsed(size.inPixels < 1)}
      >
        <DetailPanel section={section} onSection={setSection} grid={grid} store={editStore} uniq={active?.uniq ?? null} fallback={active?.row ?? null} onCollapse={() => detailRef.current?.collapse()} />
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}

/** ERP 목록 화면의 표 래퍼들: 직속 자식이 .ui-grid인 [id] 요소 중, 공용 검색바가 있는 탭 화면 안에 있고 창(모달) 밖인 것. */
function gridParents(root: Document | HTMLElement): HTMLElement[] {
  return [...new Set(Array.from(root.querySelectorAll<HTMLElement>("[id] > .ui-grid"), el => el.parentElement!))]
}

function findWrappers(): HTMLElement[] {
  return gridParents(document).filter((w) => {
    if (w.closest(".modal, .modal-dialog, [uib-modal-window]")) return false
    const view = w.closest<HTMLElement>('[ui-view^="main."]')
    if (!view?.querySelector('left-content[id$="_searchbar"]')) return false
    // 고정 틀 화면의 표는 틀이 맡는다.
    return !(frameEnabled() && FRAME_STATES.has(view.getAttribute("ui-view") ?? ""))
  })
}

/** 이 ERP 화면 안의 목록 표 래퍼(고정 틀이 쓴다). */
function wrappersIn(view: HTMLElement): HTMLElement[] {
  return gridParents(view).filter(
    (w) => !w.closest(".modal, .modal-dialog, [uib-modal-window]"),
  )
}

/** 화면 성격을 정한다: 주문 목록인지(상세 패널·도구 열 숨김), 표에서 고치기를 허용하는지. */
function classify(grid: ErpGrid, wrapper: HTMLElement) {
  const keys = new Set(grid.columnKeys())
  const state = wrapper.closest<HTMLElement>('[ui-view^="main."]')?.getAttribute("ui-view") ?? ""
  // 주문 화면(main.order_…)이면서 배송 주문 열이 있는 표만. 정산 주문관리처럼 열이 비슷한 다른 화면은 빼고 표만 둔다.
  grid.isOrderList = state.startsWith("main.order_") && keys.has("shop_ord_no") && keys.has("ord_status")
  grid.screenStatus = grid.isOrderList ? (SCREEN_STATUS[state] ?? null) : null
  screenTiming.bind(state, grid.gridEl)
  grid.useDefaultOrderSort(message => screenTiming.query(grid.gridEl, message))
  grid.onFirstRows(() => screenTiming.rows(grid.gridEl))
}

function mount(wrapper: HTMLElement, grid: ErpGrid) {
  ensureGlobalStyle()
  classify(grid, wrapper)
  const host = document.createElement("div")
  host.className = HOST_CLASS
  wrapper.parentElement!.insertBefore(host, wrapper)
  const shadow = host.attachShadow({ mode: "open" })
  installScrollbars(host.shadowRoot!)
  bridgeShadowFocus(host.shadowRoot!)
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
  if (frame?.grid) status = frame.grid.isEditMode() ? "on:edit-mode" : showOriginal ? "on:original" : "on"
  if (status.startsWith("on")) setFlag(html, "data-whui", "on")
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
  installScrollbars(host.shadowRoot!)
  bridgeShadowFocus(host.shadowRoot!)
  const style = document.createElement("style")
  style.textContent = appCss
  const container = document.createElement("div")
  const portal = document.createElement("div")
  shadow.append(style, container, portal)
  return { container, portal }
}

let resizeTimer = 0
function scheduleShellResize() {
  if (resizeTimer) return
  resizeTimer = window.setTimeout(() => {
    resizeTimer = 0
    window.dispatchEvent(new Event("resize"))
  }, 50)
}

function setShell(on: boolean) {
  if (!on) previews.clear()
  shellOn = on
  try {
    localStorage.setItem(SHELL_PREF, on ? "on" : "off")
  } catch {
    /* 저장 못 해도 이번 화면에는 적용 */
  }
  evaluateShell()
  renderShell()
  scheduleShellResize()
}

function MemoAnchor() {
  const grid = useSyncExternalStore(subscribeFrame, getActiveGrid)
  return <TeamMemos grid={grid}/>
}

function renderShell() {
  if (!shellMount) return
  shellMount.root.render(
    <StrictMode>
      <PortalContainerContext.Provider value={shellMount.portal}>
        <UpdateDialog />
        <NoticeProvider>
        <AskHost />
        {shellOn ? <AccessProvider><Shell onTurnOff={() => setShell(false)} /><MemoAnchor /><PriceRestorer /></AccessProvider> :
          <ShellOffButton onTurnOn={() => { logReturn("shell"); setShell(true) }} />}
        </NoticeProvider>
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
  scheduleShellResize()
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
  scheduleShellResize()
}

function evaluateShell() {
  // ERP 본 화면(로그인 뒤 메뉴가 있는 화면)에서만 켠다.
  const ready = !!document.querySelector(".a-sidebar .a-sidebar-ul") && !!readMenuReady()
  if (!ready) {
    previews.clear()
    headers.forEach(unmountHeader)
    html.removeAttribute("data-whui-shell")
    return
  }
  ensureGlobalStyle()
  ensureSkeleton()
  if (!shellMount) {
    const host = document.createElement("div")
    host.id = SHELL_ID
    host.style.cssText = `position:fixed;top:0;left:0;width:0;height:0;z-index:${LAYER.shell};`
    document.body.appendChild(host)
    const { container, portal } = shadowParts(host)
    shellMount = { host, root: createRoot(container), portal }
    renderShell()
  }
  if (shellOn) setFlag(html, "data-whui-shell", "on")
  else {
    html.removeAttribute("data-whui-shell")
    uncloakAll()
  }

  hookStateEvents()
  headers.forEach((m) => {
    const framed = FRAME_STATES.has(m.view.getAttribute("ui-view") ?? "")
    if (!shellOn || framed || !m.view.isConnected || !m.host.isConnected || !m.search.lc.isConnected || m.host.parentElement !== m.view) unmountHeader(m)
  })
  if (!shellOn) return
  const view = activeView()
  if (view && !headers.has(view) && !FRAME_STATES.has(view.getAttribute("ui-view") ?? "")) mountHeader(view)
  return view
}

/** 메뉴가 최소 한 묶음은 그려졌는지(로그인 정보가 늦게 오면 비어 있다). */
let menuReady = false
function readMenuReady() {
  if (!menuReady) menuReady = !!readMenu()
  return menuReady
}

// ---- 고정 틀(frame) ----------------------------------------------------------------
//
// ERP는 방문한 화면을 숨겨 두거나 다시 만든다. 원본 표가 그대로인 경우에만 React 작업 영역을 재사용한다.
// 고정 틀은 본문 맨 위 한 자리(#whui-frame)에 머리말·표·상세 패널을 두고 화면을 바꿔도 그대로 둔다.
// - 누르는 순간($stateChangeStart): 제목을 갈 화면으로 바꾸고, 머리말·표를 자리표시로 둔다.
// - ERP가 새 화면을 그리면: 그 화면의 검색바(ErpSearch)·표(ErpGrid)를 붙여 머리말·표를 채운다.
//   표는 데이터가 올 때까지 열 머리 아래에 행 자리표시를 보인다(OrderTable).
// - 틀 화면이 아닌 곳으로 가면: 그 화면이 나올 때까지 자리표시로 덮었다가 틀을 내린다.

interface FrameState {
  state: string
  title: string
  view: HTMLElement | null
  search: ErpSearch | null
  grid: ErpGrid | null
  wrapper: HTMLElement | null
  /** 머리말·표를 새로 그릴 때 바꾸는 key(같은 자리에서 내용만 바뀐다) */
  searchKey: number
  gridKey: number
  original: boolean
}

let frame: FrameState | null = null
let frameBroken = false
let pendingTarget: string | null = null
let keySeq = 0
let frameMount: { host: HTMLElement; root: Root } | null = null
const frameListeners = new Set<() => void>()
const subscribeFrame = (l: () => void) => {
  frameListeners.add(l)
  return () => frameListeners.delete(l)
}
// 같은 계정의 열린 ERP 화면마다 편집 상태를 유지한다. Activity는 숨은 표의 렌더 구독을 정리한다.
const parked = new Map<string, FrameState>()
let owner: string | null = null
let snapshot = { active: frame as FrameState | null, hidden: [] as FrameState[] }
const getFrame = () => snapshot
const getActiveGrid = () => snapshot.active?.grid ?? undefined

function setFrame(f: FrameState | null) {
  if (f === frame && parked.size === snapshot.hidden.length &&
      snapshot.hidden.every(item => parked.get(item.state) === item)) return
  frame = f
  snapshot = { active: f, hidden: [...parked.values()] }
  frameListeners.forEach((l) => l())
}

function frameEnabled() {
  return shellOn && !frameBroken && html.getAttribute("data-whui-shell") === "on"
}

function freshFrame(state: string): FrameState {
  const title = stateTitle(state) || (state === currentState().name ? currentState().title : "")
  return { state, title, view: null, search: null, grid: null, wrapper: null, searchKey: 0, gridKey: 0, original: false }
}

function releaseGrid(f: FrameState) {
  if (!f.grid) return
  f.wrapper?.removeAttribute("data-whui-grid")
  toolbarRow(f.grid.gridEl)?.removeAttribute("data-whui-toolbar")
  f.grid.detach()
}

function releaseFrame(f: FrameState | null) {
  if (!f) return
  releaseGrid(f)
  f.search?.detach()
  f.view?.removeAttribute("data-whui-view")
  f.view?.removeAttribute("data-whui-detail")
}

function discard(state: string) {
  const old = parked.get(state)
  if (old) releaseFrame(old)
  parked.delete(state)
}

function parkFrame(f: FrameState | null) {
  if (!f) return
  f.grid?.resumeBackgroundRows()
  if (!owner || !f.grid || !f.view?.isConnected || f.original || showOriginal ||
      f.grid.isEditMode() || !f.grid.stillAttached()) return releaseFrame(f)
  // 검색바는 Angular watch가 있어 전환마다 분리한다.
  f.search?.detach()
  f.view.removeAttribute("data-whui-view")
  f.view.removeAttribute("data-whui-detail")
  discard(f.state)
  // 감시만 분리하고 숨은 App의 props는 그대로 둔다. 복귀할 때는 새 화면의 검색바를 연결한다.
  parked.set(f.state, f)
  // ERP가 탭을 제거하면 evaluateFrame에서 함께 해제한다.
}

function teardownFrame() {
  for (const state of parked.keys()) discard(state)
  releaseFrame(frame)
  setFrame(null)
  html.removeAttribute("data-whui-frame")
}

const CachedApp = memo(App)

function DispatchWorkspace({ grid, search }: { grid: DispatchGrid; search: ErpSearch }) {
  const [selection, select] = useState<{grid: DispatchGrid; uniq: string; row: ErpRow} | null>(null)
  return <Workspace grid={grid} frameSearch={search} active={selection?.grid === grid ? selection : null}
    setActive={a => select({grid,...a})} />
}

function Frame() {
  const { active: f, hidden } = useSyncExternalStore(subscribeFrame, getFrame)
  const account = useDispatchAccount()
  if (!f && !hidden.length) return null
  const tables = f?.grid ? [...hidden, f] : hidden
  const dispatch = account && f?.state === dispatchSource && !f.original && account === workTabKey()
  const panel = cn("mx-4", f?.original ? "mb-2" : "mb-2 min-h-0 flex-1 overflow-hidden")
  return (
    <div className="flex h-full flex-col bg-background">
      {dispatch && f.grid && f.search ? <Dispatch key={JSON.stringify([account,f.gridKey])} account={account} source={f.grid} search={f.search}>
        {(grid, tabs) => <div className={cn(panel, "flex flex-col")}>
          {tabs}
          <div className="min-h-0 flex-1"><DispatchWorkspace grid={grid} search={f.search!}/></div>
        </div>}
      </Dispatch> : f && (f.search && !dispatch ? <PageHeader key={f.searchKey} search={f.search} title={f.title} typeTabs={false} /> : <HeaderSkeleton title={dispatch ? dispatchTitle + " β" : f.title} statuses={f.state !== "main.work"} />)}
      <div className={panel} hidden={!!dispatch && !!f.grid && !!f.search}>
        <CategoryFrame enabled={f?.state === "main.online_product_list" && !f.original} search={f?.search ?? null}
          tabs={f && f.state in TYPE_TAB_STATES && (f.search ? <TypeTabs key={f.searchKey} search={f.search} /> : <TypeTabsSkeleton />)}>
            {tables.map(item => (
              <Activity key={item.gridKey} mode={item === f && !dispatch ? "visible" : "hidden"}>
                <div className="h-full" data-workspace={item.gridKey}>
                  <CachedApp grid={item.grid!} frameSearch={item.search} />
                </div>
              </Activity>
            ))}
            {f && !f.grid && <WorkspaceSkeleton detail={!PRODUCT_STATES.has(f.state)} />}
        </CategoryFrame>
      </div>
    </div>
  )
}

/** 본문 상자 맨 앞에 틀 호스트를 둔다. ERP가 본문 상자를 새로 만들면 옮긴다(React는 그대로). */
function ensureFrameHost(): boolean {
  const wrap = document.querySelector<HTMLElement>(".content-wrapper.content-wrapper-main")
  if (!wrap) return false
  if (!frameMount) {
    const host = document.createElement("div")
    host.id = FRAME_ID
    const { container, portal } = shadowParts(host)
    container.style.height = "100%"
    const root = createRoot(container)
    root.render(
      <StrictMode>
        <PortalContainerContext.Provider value={portal}>
          <Frame />
        </PortalContainerContext.Provider>
      </StrictMode>,
    )
    frameMount = { host, root }
  }
  if (frameMount.host.parentElement !== wrap || wrap.firstElementChild !== frameMount.host) wrap.insertBefore(frameMount.host, wrap.firstChild)
  return true
}

function previewGrid(state: string, view = activeView()) {
  if (!view || view.getAttribute("ui-view") !== state) return null
  const host = frame?.state === state && frame.view === view && frame.grid && !frame.original
    ? frameMount?.host
    : [...mounts.values()].find(m => view.contains(m.wrapper) && !m.host.hidden && m.host.getClientRects().length)?.host
  const scope = host && host === frameMount?.host
    ? host.shadowRoot?.querySelector(`[data-workspace="${frame?.gridKey}"]`) : host?.shadowRoot
  return scope?.querySelector<HTMLElement>('[role="grid"][data-loading]') ?? null
}

const previews = createTablePreview(appCss, () => shellOn && !showOriginal && !editStore.size &&
  html.hasAttribute("data-whui-shell") ? workTabKey() ?? "" : "", previewGrid)

let stateHooked = false
let switchingFrame = 0
function hookStateEvents() {
  if (stateHooked) return
  stateHooked = onStateChange((phase, to, status) => {
    // 플토가 메뉴 한 번에 같은 상태의 시작 이벤트를 연속으로 보낸다.
    // 같은 전환의 미리보기 캡처·레이아웃 측정과 시작 시각 초기화를 반복하지 않는다.
    if (phase === "start" && to && pendingTarget === to) return
    const failed = phase === "error" || phase === "missing" || phase === "cancel"
    // 뒤늦게 도착한 실패가 사용자가 새로 연 화면의 전환을 끝내지 않도록 한다.
    if (failed && pendingTarget && to && pendingTarget !== to) return
    orderNavigation.change(phase, to, status, diag)
    if (phase === "start") frame?.grid?.resumeBackgroundRows()
    const arrived = phase !== "start" ? currentState() : null
    if (failed) {
      screenTiming.arrived("")
      if (phase === "cancel") diag(`화면 전환 취소 ${to}`)
      else diag(`화면 전환 실패 ${to} · ${phase === "missing" ? "경로 없음" : "상태 " + (status ?? "미상")}`)
    } else if (arrived) screenTiming.arrived(arrived.name)
    else screenTiming.start(to)
    if ((arrived?.name ?? to) !== dispatchSource) setDispatchAccount(null)
    if (!failed) {
      diag(arrived ? `화면 전환 끝 ${arrived.name}` : `화면 전환 시작 ${to}`)
      if (arrived) noteScreen(arrived)
    }
    try {
      if (phase === "start") {
        if (openErpTab(to)) previews.stop()
        else {
          const view = activeView()
          previews.start(view?.getAttribute("ui-view") ?? "", to, () => stateTitle(to) || "목록", view)
        }
      } else if (failed || pendingTarget && pendingTarget !== arrived?.name) previews.stop()
    } catch {
      previews.clear()
    }
    pendingTarget = phase === "start" ? to : null
    // 전환 중 표시: 틀 밖 화면 사이에서 옛 화면이 사라지고 새 화면이 오기 전에도 자리표시를 보인다(skeleton.ts).
    if (phase === "start") html.setAttribute("data-whui-switching", "")
    else html.removeAttribute("data-whui-switching")
    // 다음 그리기 전에 전환까지 끝나면 중간 화면을 만들지 않고 도착한 화면만 붙인다.
    if (switchingFrame) cancelAnimationFrame(switchingFrame)
    switchingFrame = phase === "start" ? requestAnimationFrame(() => {
      switchingFrame = 0
      if (!pendingTarget) return
      try { evaluateFrame() } catch { /* 다음 평가에서 다시 본다 */ }
    }) : 0
    scheduleEvaluate(phase !== "start")
  })
}

function evaluateFrame(visible?: HTMLElement | null) {
  if (!frameEnabled()) {
    if (frame || parked.size || html.hasAttribute("data-whui-frame")) teardownFrame()
    return
  }
  const account = workTabKey()
  if (owner !== account) {
    teardownFrame()
    owner = account
  }
  for (const [state, item] of parked) {
    if (showOriginal || !item.view?.isConnected || !item.grid?.gridEl.isConnected ||
        item.grid.isEditMode()) discard(state)
  }
  // 막힌 전환(권한 등)은 transition이 곧 비므로 기다리던 화면을 잊는다.
  if (pendingTarget && !transitioning()) {
    pendingTarget = null
    html.removeAttribute("data-whui-switching")
  }
  const target = pendingTarget ?? currentState().name
  const view = visible === undefined ? activeView() : visible
  const vState = view?.getAttribute("ui-view") ?? ""

  if (!FRAME_STATES.has(target)) {
    // 틀 화면이 아닌 곳으로 가는 중: 그 화면이 나올 때까지 자리표시로 덮어 둔다.
    if (frame && vState !== target) {
      if (frame.state !== target) {
        parkFrame(frame)
        setFrame(freshFrame(target))
      }
      setFlag(html, "data-whui-frame", "on")
      return
    }
    parkFrame(frame)
    setFrame(null)
    html.removeAttribute("data-whui-frame")
    return
  }
  if (!ensureFrameHost()) return

  let f: FrameState
  if (frame && frame.state === target) f = frame
  else {
    parkFrame(frame)
    f = freshFrame(target)
  }
  const v = view && vState === target ? view : null
  // ERP가 같은 화면을 다시 그렸거나(다시 방문) 화면이 사라지면 붙인 것을 놓고 다시 붙인다.
  if (f.view && (f.view !== v || !f.view.isConnected)) {
    releaseFrame(f)
    f = { ...f, view: null, search: null, grid: null, wrapper: null }
  }
  if (v && !f.view) {
    diag(`틀: 화면 붙임 ${target}`)
    v.setAttribute("data-whui-view", "on")
    f = { ...f, view: v }
  }
  if (v && !f.search) {
    const s = ErpSearch.attach(v)
    if (s) f = { ...f, search: s, searchKey: ++keySeq }
  }
  if (v) {
    // 국내/해외처럼 한 화면에 표가 둘이면 보이는 쪽.
    const w = wrappersIn(v).find((x) => !x.closest(".ng-hide, [hidden]")) ?? null
    if (f.grid && (f.wrapper !== w || !f.grid.gridEl.isConnected)) {
      releaseGrid(f)
      f = { ...f, grid: null, wrapper: null }
    }
    const saved = parked.get(target)
    if (saved && w && !f.grid) {
      if (saved.view === v && saved.wrapper === w && saved.grid?.stillAttached()) {
        parked.delete(target)
        saved.grid.refreshVersion()
        screenTiming.bind(target, saved.grid.gridEl, true)
        const restored = saved.grid
        restored.onFirstRows(() => screenTiming.rows(restored.gridEl))
        f = { ...f, grid: saved.grid, gridKey: saved.gridKey, wrapper: w }
        diag(`틀: 표 재사용 ${target}`)
      } else discard(target)
    }
    if (w && !f.grid) {
      const r = ErpGrid.attach(w)
      if (r.ok) {
        diag(`틀: 표 붙임 ${target}`)
        classify(r.grid, w)
        if (!wantsOriginal(r.grid)) r.grid.pauseBackgroundRows()
        f = { ...f, grid: r.grid, wrapper: w, gridKey: ++keySeq }
      }
    }
  }
  const original = !!f.grid && wantsOriginal(f.grid)
  if (f.wrapper) {
    if (original) f.wrapper.removeAttribute("data-whui-grid")
    else setFlag(f.wrapper, "data-whui-grid", "hidden")
  }
  if (f.grid) {
    const tb = toolbarRow(f.grid.gridEl)
    if (tb) {
      if (original) tb.removeAttribute("data-whui-toolbar")
      else setFlag(tb, "data-whui-toolbar", "hidden")
    }
  }
  if (f.original !== original) {
    f = { ...f, original }
    if (original) scheduleShellResize()
  }
  setFlag(html, "data-whui-frame", original ? "original" : "on")
  setFrame(f)
}

// ---- 자리를 비웠다 돌아왔을 때 ------------------------------------------------------
//
// 탭이 오래 숨어 있다가(자리 비움·화면 잠금·다른 창) 돌아오면 빈 화면으로 남는 일이 있었다. 다른 화면에 다녀오면 나았으므로
// 우리 쪽 붙이기(틀·새 표·머리말)가 낡은 것으로 본다. 돌아오면 바로 다시 살피고,
// 붙인 것이 문서에서 떨어졌거나 화면과 어긋나면 화면을 바꿀 때처럼 새로 붙인다.
// 오래(AWAY_MS) 숨어 있었으면 어긋남이 안 보여도 새로 붙인다(스크롤 위치만 처음으로 돌아간다).
const AWAY_MS = 10 * 60 * 1000
let hiddenAt = 0

/** 붙인 것이 지금 화면과 맞는지. 맞지 않는 까닭을 돌려준다(맞으면 ""). */
function bindingProblem(): string {
  if (frame) {
    const st = currentState().name
    if (!frameMount?.host.isConnected) return "틀 호스트가 문서에 없음"
    if (!frameMount.host.shadowRoot?.querySelector("div > *")) return "틀이 비어 있음"
    if (FRAME_STATES.has(st) && frame.state !== st) return `틀 화면(${frame.state})과 지금 화면(${st})이 다름`
    if (frame.view && (!frame.view.isConnected || activeView() !== frame.view)) return "틀이 붙은 ERP 화면이 바뀜"
    if (frame.search && !frame.search.lc.isConnected) return "검색바가 문서에 없음"
    if (frame.grid && !frame.grid.gridEl.isConnected) return "표가 문서에 없음"
    if (FRAME_STATES.has(st) && (!frame.search || !frame.grid) && activeView()) return "틀이 아직 다 붙지 않음"
  }
  for (const m of mounts.values()) if (!m.host.isConnected || !m.wrapper.isConnected) return "새 표가 문서에서 떨어짐"
  for (const h of headers.values()) if (!h.host.isConnected || !h.view.isConnected) return "머리말이 문서에서 떨어짐"
  return ""
}

/** 틀·새 표·머리말을 내려놓고 화면을 바꿀 때처럼 새로 붙인다. */
function rebuildAll(reason: string) {
  diag(`새로 붙임: ${reason}`)
  try {
    const state = frame?.state
    teardownFrame()
    if (state) setFrame(freshFrame(state))
    for (const m of [...mounts.values()]) unmount(m)
    headers.forEach(unmountHeader)
  } catch (e) {
    diag(`새로 붙이기 오류 ${String(e)}`)
  }
  scheduleEvaluate(true)
}

function onReturn(how: string) {
  const away = hiddenAt ? Date.now() - hiddenAt : 0
  hiddenAt = 0
  const problem = bindingProblem()
  diag(`돌아옴(${how}) ${Math.round(away / 1000)}초 숨음${problem ? ` · ${problem}` : ""}`)
  if (problem) rebuildAll(problem)
  else if (away >= AWAY_MS) rebuildAll("오래 비움")
  else scheduleEvaluate(true)
}

function hookReturn() {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = Date.now()
      diag("탭 숨음")
    } else onReturn("탭 보임")
  })
  // 메모리 절약으로 멈췄다 풀린 탭, 뒤로 가기 캐시에서 돌아온 화면, 네트워크가 다시 붙었을 때.
  document.addEventListener("resume", () => onReturn("멈춤 풀림"))
  window.addEventListener("pageshow", (e) => e.persisted && onReturn("캐시에서 돌아옴"))
  window.addEventListener("online", () => onReturn("네트워크 다시 연결"))
  if ((document as Document & { wasDiscarded?: boolean }).wasDiscarded) diag("메모리 절약으로 버려졌다 다시 읽은 탭")
}

// ---- ERP가 지금 화면을 열지 않았을 때 ------------------------------------------------
//
// 페이지를 다시 읽은 뒤(자리를 비운 사이 등) ERP가 주소의 화면을 탭으로 열지 않아 본문이 빈 채 멈추는 일이 있었다
// (ERP 탭 줄도 비어 있음, 2026-12-08 실제 탭에서 9분 넘게). ERP 탭 줄을 숨겼으니 사용자가 고칠 길이 없다.
// 화면 이름은 있는데 그 탭 화면이 기다린 시간 넘게 없으면 ERP 왼쪽 메뉴의 그 화면 링크를 대신 눌러 연다
// (사용자가 메뉴를 누른 것과 같다). 평소 ERP는 읽은 뒤 0.4~0.6초 안에 화면을 여므로, 읽은 직후에는 BOOT_WAIT,
// 그 뒤에는 MISSING_WAIT을 기다린다. 되풀이하지 않게 REOPEN_COOLDOWN 동안은 다시 누르지 않고, 한 화면에 REOPEN_MAX번까지만.
const BOOT_WAIT = 4000
const MISSING_WAIT = 1500
const REOPEN_COOLDOWN = 15000
const REOPEN_MAX = 2
const bootAt = Date.now()
let viewSeen = false
let missingSince = 0
let missingTimer = 0
let lastReopen = 0
const reopened = new Map<string, number>()

function reopenMissingView() {
  const st = currentState().name
  if (!viewSeen && st && hasErpView(st)) {
    viewSeen = true
    diag(`ERP 화면 생김 +${((Date.now() - bootAt) / 1000).toFixed(1)}초 ${st}`)
  }
  if (!shellOn || document.hidden || !st.startsWith("main.") || transitioning() || hasErpView(st)) {
    missingSince = 0
    return
  }
  const link = menuLinkFor(st)
  if (!link || (reopened.get(st) ?? 0) >= REOPEN_MAX) return
  const now = Date.now()
  if (!missingSince) missingSince = now
  const wait = viewSeen ? MISSING_WAIT : Math.max(MISSING_WAIT, BOOT_WAIT - (missingSince - bootAt))
  if (now - missingSince < wait || now - lastReopen < REOPEN_COOLDOWN) {
    // DOM 변화가 없어도 기다린 뒤 다시 본다.
    if (!missingTimer) missingTimer = window.setTimeout(() => ((missingTimer = 0), scheduleEvaluate()), Math.max(300, wait - (now - missingSince)))
    return
  }
  missingSince = 0
  lastReopen = now
  reopened.set(st, (reopened.get(st) ?? 0) + 1)
  diag(`ERP가 ${st} 화면을 열지 않아 메뉴 링크로 다시 엶`)
  link.click()
}

/** 고정 틀과 화면마다 붙인 표를 지금 상태에 맞춘다(원래 표 보기·수정 모드를 바꿀 때). */
function refreshAll() {
  try {
    evaluateFrame()
  } catch (e) {
    frameBroken = true
    teardownFrame()
    console.warn("[whui] 고정 틀을 내렸습니다.", e)
  }
  evaluate()
}

// ---- 화면을 바꿀 때 ERP 원래 화면이 잠깐 보이지 않게 ---------------------------------
//
// ERP는 화면을 바꿀 때마다(다시 와도) 화면을 새로 그린다. 머리말·새 표는 그 뒤에 붙으므로 그 사이(0.2~2초)
// ERP 검색바·상태 상자·표가 보였다. 새 ERP 화면이 DOM에 들어오는 순간(MutationObserver 콜백은 그리기 전에 돈다)
// 화면을 가리고, 이 화면에 늘 붙던 것(머리말·새 표)이 다 붙으면 보인다.
// 무엇이 붙는지는 화면마다 배워 둔다(whui:claimed-views). 처음 보는 화면은 가리지 않는다(붙지 않는 화면이 비어 보이지 않게).
// 고정 틀 화면(FRAME_STATES)은 틀이 맡으므로 여기서 다루지 않는다.
// 늦어지면 CLOAK_MAX 뒤에 그냥 보이고, 그때 붙은 것만 다음에 기다린다.

type Claim = { h: boolean; t: boolean }
const CLAIM_KEY = "whui:claimed-views"
const CLOAK_MAX = 3000
let claims: Record<string, Claim> = (() => {
  try {
    return JSON.parse(localStorage.getItem(CLAIM_KEY) ?? "{}") as Record<string, Claim>
  } catch {
    return {}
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
    const st = v.getAttribute("ui-view") ?? ""
    // 고정 틀 화면은 가리지 않는다(틀이 ERP 화면을 늘 숨긴다).
    if (FRAME_STATES.has(st)) continue
    const want = claims[st]
    if (!want || (!want.h && !want.t) || headers.has(v)) continue
    v.setAttribute("data-whui-cloak", "")
    cloaks.set(v, { want, until: performance.now() + CLOAK_MAX })
  }
}

function partsOf(v: HTMLElement): Claim {
  return { h: headers.has(v), t: [...mounts.values()].some((m) => v.contains(m.host) && !m.host.hidden) }
}

/** 다 붙은 화면은 보이고, 늦은 화면도 보인다. 보이는 화면에 붙은 것을 배운다. */
function settleCloaks(view: HTMLElement | null) {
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
let retries = 0
let checkAll = false
function scheduleEvaluate(now = false, retry = false) {
  // 예약된 재시도보다 먼저 실제 변화가 생기면 같은 타이머에서도 전체 검사를 빠뜨리지 않는다.
  if (!retry) checkAll = true
  if (now) retries = 0
  const waiting = cloaks.size || (frame && (!frame.search || !frame.grid))
  const delay = now ? 0 : retry ? retryDelay(retries++) : waiting ? 30 : 150
  const at = performance.now() + delay
  if (timer) {
    if (timerAt <= at) return
    window.clearTimeout(timer)
  }
  timerAt = at
  timer = window.setTimeout(() => {
    timer = 0
    const onlyFrame = !checkAll && !cloaks.size && !!frame && frameEnabled()
    checkAll = false
    if (onlyFrame) {
      try {
        // Angular가 검색바나 표를 준비하는 동안에는 모달과 다른 탭을 매번 다시 훑지 않는다.
        const last = frame
        evaluateFrame()
        if (frame === last) {
          if (!frame?.view) reopenMissingView()
          if (frame && (!frame.search || !frame.grid)) scheduleEvaluate(false, true)
          else retries = 0
          return
        }
      } catch {
        // 아래 전체 검사에서 복구한다.
      }
    }
    let view: HTMLElement | null = null
    try {
      view = evaluateShell() ?? null
    } catch (e) {
      // 틀에서 오류가 나면 ERP 원래 틀로 돌린다(표는 따로 판단).
      headers.forEach(unmountHeader)
      html.removeAttribute("data-whui-shell")
      diag(`틀 오류 ${String(e)}`)
      console.warn("[whui] 새 화면 틀을 내리고 ERP 원래 틀로 되돌렸습니다.", e)
    }
    try {
      evaluateFrame(view)
    } catch (e) {
      frameBroken = true
      teardownFrame()
      diag(`고정 틀 오류 ${String(e)}`)
      console.warn("[whui] 고정 틀을 내리고 화면마다 붙이는 방식으로 되돌렸습니다.", e)
    }
    try {
      const enabled = html.getAttribute("data-whui-shell") === "on"
      if (enabled) {
        labelWorkModals()
        syncAlertFocus(document)
        syncNativeTables()
      }
      if (enabled) setupTakeoverDialogs(() => html.getAttribute("data-whui-shell") === "on", shadowParts)
      syncDetailDialogs(enabled, shadowParts)
      syncConnectedTables(enabled, shadowParts)
    } catch (e) {
      diag(`상세 창 연결 오류 ${String(e)}`)
    }
    try {
      evaluate()
    } catch (e) {
      // 어떤 오류든 ERP 표를 되살리고 멈춘다.
      for (const m of [...mounts.values()]) unmount(m)
      html.removeAttribute("data-whui")
      setStatus("off:error")
      diag(`새 표 오류 ${String(e)}`)
      console.warn("[whui] 새 표를 내리고 ERP 표로 되돌렸습니다.", e)
    }
    try {
      settleCloaks(view)
    } catch {
      uncloakAll()
    }
    try {
      reopenMissingView()
    } catch (e) {
      diag(`화면 다시 열기 오류 ${String(e)}`)
    }
    // 가린 화면이 남아 있으면 DOM 변화가 없어도 다시 본다(늦은 화면을 CLOAK_MAX 뒤에 보이도록).
    if (cloaks.size || (frame && (!frame.search || !frame.grid))) scheduleEvaluate(false, true)
    else retries = 0
  }, delay)
}

// ERP가 다음 타이머에서 첫 요청을 보낼 수 있다. 새 주문 표는 전체 화면 검사 타이머를
// 기다리지 않고 연결해 첫 요청에 기본 정렬과 기간을 넣는다.
function tryFirstOrderGrid() {
  if (!frameEnabled()) return
  const target = pendingTarget ?? currentState().name
  if (!target.startsWith("main.order_shipment_") || !FRAME_STATES.has(target) || parked.has(target)) return
  if (frame?.state === target && frame.grid?.gridEl.isConnected) return
  // 표가 아직 없으면 activeView의 레이아웃 측정도 하지 않는다.
  const view = document.querySelector<HTMLElement>(`[ui-view="${target}"]:not(.ng-hide)`)
  if (view?.querySelector("[id] > .ui-grid") && view === activeView()) evaluateFrame(view)
}

if (window.top === window && !(window as unknown as { __whui?: boolean }).__whui) {
  ;(window as unknown as { __whui?: boolean }).__whui = true
  setupShipments(appCss)
  new MutationObserver((records) => {
    // body 관찰은 Shadow DOM 안쪽까지 들어가지 않는다.
    const change = screenChanges(records)
    if (!change) return
    if (change.attach) {
      try {
        cloakNewViews()
      } catch {
        uncloakAll()
      }
      try {
        tryFirstOrderGrid()
      } catch (e) {
        diag(`첫 조회 연결 재시도 ${String(e)}`)
      }
    }
    // 이 콜백은 그리기 전에 돈다. 표는 여기서 바로 맞춰 원본 모양이 먼저 보이지 않게 한다.
    if (change.syncTables && html.getAttribute("data-whui-shell") === "on") {
      try {
        syncNativeTables()
        syncConnectedTables(true, shadowParts)
      } catch (e) {
        diag(`표 연결 오류 ${String(e)}`)
      }
      // 상세 창도 타이머를 기다리면 플토의 원래 창이 먼저 보인다.
      try {
        syncDetailDialogs(true, shadowParts)
      } catch (e) {
        diag(`상세 창 연결 오류 ${String(e)}`)
      }
    }
    scheduleEvaluate(change.attach)
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "ui-view"] })
  window.addEventListener("hashchange", () => scheduleEvaluate(true))
  hookReturn()
  startFallbackLog()
  diag(`시작 ${location.hash}${document.hidden ? " (숨은 탭에서 읽힘)" : ""}`)
  // 저장하지 않은 수정이 있으면 새로고침·창 닫기 전에 묻는다. (화면 이동은 막지 않고, 돌아오면 sessionStorage에서 되살린다)
  window.addEventListener("beforeunload", (e) => {
    if (editStore.size) e.preventDefault()
  })
  scheduleEvaluate(true)
}
