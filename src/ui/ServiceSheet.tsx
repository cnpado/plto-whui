import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { DetailLayout, SupportPanel } from "@/components/ui/panel"
import { EmptyMessage } from "@/components/ui/empty-message"
import { PanelHeader } from "./PanelHeader"
import type { ErpGrid } from "@/bridge/erp-grid"
import type { ErpSearch } from "@/bridge/erp-search"
import type { EditStore } from "@/bridge/order-edit"
import { serviceDetail } from "@/bridge/grid-workspace"
import { OrderTable } from "./OrderTable"

function NativePane({ mount }: { mount: (host: Element, slot: string) => (() => void) | undefined }) {
  const slot = useRef<HTMLSlotElement>(null)
  const name = useId()
  const [missing, setMissing] = useState(false)
  useLayoutEffect(() => {
    const root = slot.current?.getRootNode()
    const detach = root instanceof ShadowRoot ? mount(root.host, name) : undefined
    setMissing(!detach)
    return detach
  }, [mount, name])
  return <slot ref={slot} name={name}>{missing && <EmptyMessage>원래 표에서 상세 내용을 확인하세요.</EmptyMessage>}</slot>
}

export function ServiceSheet({ grid, store, search, onShowOriginal }: {
  grid: ErpGrid; store: EditStore; search: ErpSearch | null; onShowOriginal: () => void
}) {
  useSyncExternalStore(grid.subscribe, grid.getVersion)
  const { title, empty, tabs, selected, activate } = serviceDetail(grid)
  const [section, setSection] = useState(tabs[0].id)
  const current = tabs.find(tab => tab.id === section) ?? tabs[0]
  return <DetailLayout initialWidth={412} minimum="40%"
    list={controls => <OrderTable grid={grid} search={search} store={store} onShowOriginal={onShowOriginal}
      {...controls} onActivate={activate} />}
    detail={collapse => <SupportPanel layout="list" className="flex h-full min-h-0 flex-col" aria-label={title}>
      <PanelHeader title={title} tabs={tabs} value={current.id} onChange={setSection} onCollapse={collapse} />
      {selected ? <div className="face-card mx-2 mb-2 min-h-0 flex-1 overflow-auto rounded-lg bg-background">
        <NativePane mount={current.mount} />
      </div> : <EmptyMessage className="m-auto p-panel">{empty}</EmptyMessage>}
    </SupportPanel>} />
}
