import { useLayoutEffect, useState, useSyncExternalStore } from "react"
import { createRoot } from "react-dom/client"
import { findAddresses } from "@/bridge/address-search"
import { injector } from "@/bridge/erp-shell"
import { holdOrders, installTakeover, instructOrders, type OrderDetailRequest, type Takeover } from "@/bridge/modal-takeover"
import type { EditStore } from "@/bridge/order-edit"
import { orderDetailSource } from "@/bridge/order-detail"
import { diag } from "@/lib/diag"
import { PortalContainerContext } from "@/lib/portal"
import { AddressSearch } from "@/ui/AddressSearch"
import { Memos } from "@/ui/DetailPanel"
import { DialogFrame } from "@/ui/DialogFrame"
import { MEMO_LEVEL_LABEL, targetLevel, useMemoFlags } from "@/ui/memo-flags"
import { MemoDot } from "@/ui/MemoImportant"
import { OrderDetailDialog } from "@/ui/OrderDetail"
import { HoldDialog, InstructDialog } from "@/ui/OrderStatusDialogs"

type ShadowParts = (host: HTMLElement) => { container: HTMLElement; portal: HTMLElement }
type Entry = { id: number; takeover: Takeover }

let entries: Entry[] = []
let seq = 0
const listeners = new Set<() => void>()
function set(next: Entry[]) {
  entries = next
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

const GONE = "목록이 변경되었습니다. 상세 창을 닫고 해당 행을 다시 열어 주세요."

function OrderDetailView({ request, services, store, native, close }: {
  request: OrderDetailRequest
  services: Takeover["services"]
  store: EditStore
  native: () => void
  close: () => void
}) {
  const { target } = request
  const { grid } = target
  useSyncExternalStore(grid.subscribe, grid.getVersion)
  // 저장하면 목록을 다시 불러와 행이 새로 생긴다. 같은 주문의 새 행으로 이어 가고, 불러오는 동안은 보던 행을 쓴다.
  const list = grid.stillAttached() ? grid.snapshot() : undefined
  const found = list?.rows.find((r) => String(r.entity.uniq) === target.id && r.entity.sol_no === target.solution)
  const gone = !found && !list?.loading
  const row = found ?? target.row
  useLayoutEffect(() => { target.row = row }, [target, row])
  const flags = useMemoFlags()
  const [source] = useState(() => orderDetailSource(services, request))
  const level = targetLevel(flags, "uniq", target.id, Number(row.entity.memo_yn) > 0, Number(row.entity.memo_complete_yn) > 0)
  return <OrderDetailDialog uniq={request.uniq} source={source} native={native} close={close}
    memoMark={level && <MemoDot level={level} label={"메모 · " + MEMO_LEVEL_LABEL[level]} />}
    edit={{ grid, row, store, unsupported: gone ? GONE : grid.orderEditUnsupported() }}
    activity={(log) => gone
      ? <p role="status" className="p-5 text-muted-foreground">{GONE}</p>
      : <Memos grid={grid} row={row} log={log} />} />
}

function View({ id, takeover, store }: Entry & { store: EditStore }) {
  const { request, services } = takeover
  const leave = () => set(entries.filter((e) => e.id !== id))
  // 창을 먼저 내린 뒤 ERP에 결과를 알린다. ERP가 이어서 띄우는 안내가 가려지지 않는다.
  const finish = (value: unknown) => { leave(); takeover.finish(value) }
  const cancel = () => { leave(); takeover.cancel() }
  switch (request.kind) {
    case "address":
      return <DialogFrame label="주소 검색" onClose={cancel} className="w-[600px]">
        <AddressSearch source={{ search: (keyword, page) => findAddresses(services, keyword, page), pick: finish, close: cancel }} />
      </DialogFrame>
    case "detail":
      return <OrderDetailView request={request} services={services} store={store} close={cancel} native={() => { leave(); takeover.native() }} />
    case "hold":
      return <HoldDialog status={request.status} total={request.orders.length} close={cancel}
        run={async (reason) => { await holdOrders(services, request, reason); finish("success") }} />
    case "instruct":
      return <InstructDialog request={request} close={cancel}
        run={async (choice) => { await instructOrders(services, request, choice); finish("success") }} />
  }
}

function Views({ store }: { store: EditStore }) {
  return useSyncExternalStore(subscribe, () => entries).map((e) => <View key={e.id} {...e} store={store} />)
}

let mounted = false
/** 새 화면이 켜져 있는 동안 맡기로 한 ERP 작업 창을 새 화면으로 띄운다. 여러 번 불러도 한 번만 잇는다. */
export function setupTakeoverDialogs(enabled: () => boolean, shadowParts: ShadowParts, store: EditStore) {
  installTakeover(injector(), enabled, (takeover) => {
    if (!mounted) {
      mounted = true
      const host = document.createElement("div")
      document.body.append(host)
      const { container, portal } = shadowParts(host)
      createRoot(container, {
        // 그리지 못하면 기다리는 ERP 화면을 취소로 풀어 준다.
        onUncaughtError: (e) => {
          diag(`작업 창 오류 ${String(e)}`)
          const waiting = entries
          entries = []
          mounted = false
          setTimeout(() => {
            host.remove()
            waiting.forEach((w) => w.takeover.cancel())
          })
        },
      }).render(<PortalContainerContext.Provider value={portal}><Views store={store} /></PortalContainerContext.Provider>)
    }
    set([...entries, { id: ++seq, takeover }])
  })
}
