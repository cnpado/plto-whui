import { useEffect, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { DispatchToolbarActions } from "./DispatchFlow"
import type { ErpGrid, ErpRow } from "@/bridge/erp-grid"
import type { ErpSearch } from "@/bridge/erp-search"
import type { EditStore } from "@/bridge/order-edit"
import { cn } from "@/lib/utils"
import { OrderTable } from "@/ui/OrderTable"
import { ProductSheet } from "@/ui/ProductSheet"
import { ServiceSheet } from "@/ui/ServiceSheet"
import { DetailPanel } from "@/ui/DetailPanel"
import { useDefaultLayout } from "@/components/ui/resizable"
import { DetailLayout } from "@/components/ui/panel"
import { activeRow, workspaceFor } from "@/bridge/grid-workspace"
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
  leading,
  tools,
}: {
  grid: ErpGrid
  editStore: EditStore
  framed: boolean
  frameSearch?: ErpSearch | null
  active: { uniq: string; row: ErpRow } | null
  setActive: (a: { uniq: string; row: ErpRow }) => void
  onShowOriginal?: () => void
  leading?: ReactNode
  tools?: (count: number) => ReactNode
}) {
  const shell = useShellMode()
  const layout = useDefaultLayout({ id: "whui:workspace", storage: localStorage })
  const [section, setSection] = useState<"info" | "memo" | "log">("info")
  const search = useTableSearch(grid.gridEl, frameSearch)
  const table = { grid, store: editStore, search, onShowOriginal, leading, tools }
  return workspaceFor(grid, {
    service: shell && framed && onShowOriginal ? () => <ServiceSheet {...table} onShowOriginal={onShowOriginal} /> : undefined,
    product: () => <ProductSheet {...table} />,
    list: () => <div className={cn("flex h-full flex-col bg-background", !shell && "overflow-hidden rounded-md")}>
      <OrderTable {...table} />
    </div>,
    order: () => <DetailLayout embedded={!shell}
      layout={{ id: "whui-workspace", defaultLayout: layout.defaultLayout, onLayoutChanged: layout.onLayoutChanged }}
      list={controls => <OrderTable {...table} {...controls}
        onActivate={(row, target = "info") => {
          setSection(current => target === "info" && current === "log" ? "log" : target)
          setActive(activeRow(row))
        }} />}
      detail={collapse => <DetailPanel section={section} onSection={setSection} grid={grid} store={editStore}
        uniq={active?.uniq ?? null} fallback={active?.row ?? null} onCollapse={collapse} />} />,
  })
}

export function DispatchWorkspace({ grid, search, editStore }: { grid: DispatchGrid; search: ErpSearch; editStore: EditStore }) {
  const [selection, select] = useState<{grid: DispatchGrid; uniq: string; row: ErpRow} | null>(null)
  return <Workspace grid={grid} editStore={editStore} framed frameSearch={search} active={selection?.grid === grid ? selection : null}
    leading={<DispatchToolbarActions.Consumer>{actions => actions}</DispatchToolbarActions.Consumer>}
    tools={count => <DispatchTools grid={grid} count={count} />}
    setActive={a => select({grid,...a})} />
}

function DispatchTools({grid,count}: {grid: DispatchGrid; count:number}) {
  const [notice, notify] = useState("")
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => notify(""), 3000)
    return () => clearTimeout(timer)
  }, [notice])
  async function copy() {
    const ids = grid.selectedIds()
    if (!ids.length) return
    try {
      await navigator.clipboard.writeText(ids.join("\n"))
      notify(ids.length + "건 복사 완료")
    } catch { notify("클립보드 권한을 확인하세요.") }
  }
  return <>
    {notice && <span role="status">{notice}</span>}
    <Button size="sm" variant="outline" disabled={!count} onClick={copy}>관리번호 복사</Button>
  </>
}
