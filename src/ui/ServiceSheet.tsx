import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { PanelRightClose, PanelRightOpen } from "lucide-react"
import type { ErpGrid } from "@/bridge/erp-grid"
import type { ErpSearch } from "@/bridge/erp-search"
import type { EditStore } from "@/bridge/order-edit"
import { Button } from "@/components/ui/button"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, usePanelRef } from "@/components/ui/resizable"
import { cn } from "@/lib/utils"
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
  const panel = usePanelRef()
  const [collapsed, setCollapsed] = useState(false)
  const [section, setSection] = useState<Section>(work ? "작업 결과" : "답변")
  const tabs = Array.from(view.querySelectorAll<HTMLElement>(work
    ? '.a-content-nav-tabs li[ng-click^="changeTab("]' : '.a-content-nav-tabs li[ng-click^="countSearch("]'))
    .filter(el => !el.closest(".ng-hide,.hide,[hidden]"))
  const status = view.querySelector<HTMLSelectElement>("#search-detail-inq_status")
  const row = grid.serviceRow()
  const details: Section[] = work ? ["작업 결과"] : ["답변", "요약", "로그"]
  return <div className="flex h-full min-w-0 flex-col bg-background">
    <nav aria-label={work ? "작업 유형" : "문의 유형"} className="flex min-h-11 shrink-0 items-center gap-2 border-b px-3">
      <div className="flex flex-1 gap-1 overflow-x-auto">
        {tabs.map(tab => {
          const active = tab.classList.contains("active")
          const label = tab.querySelector("a")?.firstChild?.textContent?.trim() || tab.textContent?.trim()
          const count = tab.querySelector("span")?.textContent?.trim()
          return <button type="button" key={tab.getAttribute("ng-click")} aria-pressed={active}
            className={cn("flex h-11 shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-2 font-medium",
              active ? "border-brand text-brand" : "border-transparent text-muted-foreground hover:text-foreground")}
            onClick={() => { if (!active) (tab.querySelector("a") ?? tab).click() }}>
            {label}{count && <span className="text-label tabular-nums">{count}</span>}
          </button>
        })}
      </div>
      {status && search && <select aria-label="문의 상태" value={status.value}
        className="h-7 rounded-md border bg-background px-2 text-label"
        onChange={event => {
          status.value = event.target.value
          status.dispatchEvent(new Event("change", { bubbles: true }))
          search.search()
        }}>
        {Array.from(status.options, option => <option key={option.value} value={option.value}>{option.value ? option.text : "전체 상태"}</option>)}
      </select>}
      {collapsed && <Button variant="ghost" size="sm" onClick={() => panel.current?.expand()}><PanelRightOpen />{work ? "작업 결과" : "문의 상세"}</Button>}
    </nav>
    <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
      <ResizablePanel minSize="40%">
        <OrderTable grid={grid} search={search} store={store} onShowOriginal={onShowOriginal}
          onActivate={r => grid.showServiceRow(r)} />
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel panelRef={panel} collapsible defaultSize={410} minSize={320} maxSize={720}
        onResize={size => setCollapsed(size.inPixels < 1)}>
        <aside className="flex h-full min-h-0 flex-col">
          <div className="flex min-h-11 shrink-0 items-center gap-1 border-b px-3">
            {details.map(item => {
              if ((item === "요약" || item === "로그") && !sidebar(view, sideTabs[item])) return null
              return work ? <strong key={item}>{item}</strong> :
                <Button key={item} size="sm" variant={item === section ? "secondary" : "ghost"}
                  aria-pressed={item === section} onClick={() => setSection(item)}>{item}</Button>
            })}
            <Button className="ml-auto" variant="ghost" size="icon-sm" aria-label="상세 접기" onClick={() => panel.current?.collapse()}><PanelRightClose /></Button>
          </div>
          {row ? <div className="min-h-0 flex-1 overflow-auto">
            <NativePane view={view} section={section} />
          </div> : <p className="m-auto p-5 text-center text-muted-foreground">{work ? "작업을 누르면 처리 결과가 표시됩니다." : "문의를 누르면 내용과 답변을 확인할 수 있습니다."}</p>}
        </aside>
      </ResizablePanel>
    </ResizablePanelGroup>
  </div>
}
