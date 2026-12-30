import { useState } from "react"
import type { ErpGrid, ErpRow } from "@/bridge/erp-grid"
import type { ErpSearch } from "@/bridge/erp-search"
import type { EditStore } from "@/bridge/order-edit"
import { cn } from "@/lib/utils"
import { OrderTable } from "@/ui/OrderTable"
import { ProductSheet } from "@/ui/ProductSheet"
import { ServiceSheet } from "@/ui/ServiceSheet"
import { DetailPanel } from "@/ui/DetailPanel"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, useDefaultLayout, usePanelRef } from "@/components/ui/resizable"
import { useShellMode } from "@/lib/shell-mode"
import { useTableSearch } from "@/ui/HeaderFilter"
import type { DispatchGrid } from "@/bridge/dispatch"

/**
 * 작업 영역: 왼쪽 새 표 | 오른쪽 상세 패널(주문 목록 화면만). 사이 선을 끌어 폭을 바꾸고(320~720px), 끝까지 밀거나 패널의 접기 버튼으로 접는다.
 * 폭·접힘은 localStorage(whui:workspace)에 남는다. 표와 상세 패널은 선이 아니라 면(흰 바탕 / 옅은 회색)으로 나뉜다.
 */
export function Workspace({
  grid,
  editStore,
  framed,
  frameSearch,
  active,
  setActive,
  onShowOriginal,
}: {
  grid: ErpGrid
  editStore: EditStore
  framed: boolean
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
  if (shell && framed && grid.serviceKind && onShowOriginal) {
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

export function DispatchWorkspace({ grid, search, editStore }: { grid: DispatchGrid; search: ErpSearch; editStore: EditStore }) {
  const [selection, select] = useState<{grid: DispatchGrid; uniq: string; row: ErpRow} | null>(null)
  return <Workspace grid={grid} editStore={editStore} framed frameSearch={search} active={selection?.grid === grid ? selection : null}
    setActive={a => select({grid,...a})} />
}
