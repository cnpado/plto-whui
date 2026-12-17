import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { closeTeamPanel, useTeamPanel } from "./team-panel"
import { PanelHeader } from "./PanelHeader"
import type { ErpGrid } from "@/bridge/erp-grid"
import type { ErpSearch } from "@/bridge/erp-search"
import type { EditStore } from "@/bridge/order-edit"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, usePanelRef } from "@/components/ui/resizable"
import { OrderTable } from "./OrderTable"

type Section = "답변" | "요약" | "로그" | "작업 결과"
const sections = { 답변: "#inquiry-box", 요약: "[left-content-summary]", 로그: "[left-content-log]", "작업 결과": "#work-detail-box" }
const sideTabs = { 요약: "tabAction(1)", 로그: "tabAction(3)" }

function sidebar(view: Element, action: string) {
  return view.querySelector<HTMLElement>(`left-content li:not(.ng-hide) a[ng-click="${action}"]`)
}

// 원본 노드와 Angular 바인딩을 유지한다. 화면 전환(Activity 숨김 포함)·원래 표 복귀 때 원위치한다.
function NativePane({ view, section }: { view: Element; section: Section }) {
  const slot = useRef<HTMLSlotElement>(null)
  const name = useId()
  const [missing, setMissing] = useState(false)
  useLayoutEffect(() => {
    const root = slot.current?.getRootNode()
    const node = view.querySelector<HTMLElement>(sections[section])
    if (!node || !(root instanceof ShadowRoot)) {
      setMissing(true)
      return
    }
    setMissing(false)
    const side = section === "요약" || section === "로그"
    if (side) sidebar(view, sideTabs[section])?.click()
    const marker = document.createComment("whui-pane")
    node.before(marker)
    node.slot = name
    root.host.append(node)
    return () => {
      node.removeAttribute("slot")
      marker.replaceWith(node)
      if (side && view.isConnected) sidebar(view, "tabAction(0)")?.click()
    }
  }, [view, section, name])
  return <slot ref={slot} name={name}>{missing && <p className="p-4 text-muted-foreground">원래 표에서 상세 내용을 확인해 주세요.</p>}</slot>
}

export function ServiceSheet({ grid, store, search, onShowOriginal }: {
  grid: ErpGrid; store: EditStore; search: ErpSearch | null; onShowOriginal: () => void
}) {
  useSyncExternalStore(grid.subscribe, grid.getVersion)
  const view = grid.wrapper.closest("[ui-view]")!
  const work = grid.serviceKind === "work"
  const team = useTeamPanel()
  const panel = usePanelRef()
  const [collapsed, setCollapsed] = useState(false)
  const [section, setSection] = useState<Section>(work ? "작업 결과" : "답변")
  const row = grid.serviceRow()
  const details: Section[] = work ? ["작업 결과"] : ["답변", "요약", "로그"]
  const tabs = details.filter(item => !(item === "요약" || item === "로그") || sidebar(view, sideTabs[item]))
  const current = tabs.includes(section) ? section : tabs[0]
  const title = work ? "작업 결과" : "문의 상세"
  return (
    <ResizablePanelGroup firstOnly={team} orientation="horizontal" className="bg-background">
      <ResizablePanel minSize={team ? 0 : "40%"}>
        <OrderTable grid={grid} search={search} store={store} onShowOriginal={onShowOriginal}
          detailCollapsed={collapsed || team} onOpenDetail={() => { closeTeamPanel(); panel.current?.expand() }}
          onActivate={r => { closeTeamPanel(); grid.showServiceRow(r) }} />
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel panelRef={panel} collapsible defaultSize={410} minSize={320} maxSize={720}
        onResize={size => { if (!team) setCollapsed(size.inPixels < 1) }}>
        <aside className="work-surface flex h-full min-h-0 flex-col bg-muted" aria-label={title}>
          <PanelHeader<Section> variant="underline" title={title} tabs={tabs.map(id => ({ id, label: id }))} value={current}
            onChange={setSection} onCollapse={() => panel.current?.collapse()} />
          {row ? <div className="min-h-0 flex-1 overflow-auto">
            <NativePane view={view} section={current} />
          </div> : <p className="m-auto p-5 text-center text-muted-foreground">{work ? "작업을 누르면 처리 결과가 표시됩니다." : "문의를 누르면 내용과 답변을 확인할 수 있습니다."}</p>}
        </aside>
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
