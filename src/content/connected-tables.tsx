import { useMemo, useSyncExternalStore } from "react"
import { createRoot } from "react-dom/client"
import { ErpGrid, type ErpRow } from "@/bridge/erp-grid"
import { readNativeList } from "@/bridge/table-source"
import { diag } from "@/lib/diag"
import { PortalContainerContext } from "@/lib/portal"
import { CellContent } from "@/ui/Cell"
import { DataTable, type TableValue } from "@/ui/DataTable"

/*
 * 플토 표를 공용 표(ui/DataTable)에 잇는 목록. 표를 더하려면 여기에 한 줄을 적는다.
 * 원본은 화면 밖에 남아 조회·정렬·버튼 동작을 계속 맡는다. 읽을 수 없는 구조면 잇지 않고 원본을 보인다(native-tables가 모양만 맞춘다).
 * 입력칸이나 플토 전용 부품(pa-ui-switch 등)이 든 표는 값을 원본이 직접 다루므로 잇지 않는다.
 */
type Kind = "status" | "date" | "number" | "money"
interface Connection {
  source: "grid" | "list"
  /** 작업 창 안에서 찾을 원본 */
  match: string
  label: string
  empty: string
  /** 열(그리드는 key, 목록은 제목)마다 쓸 칸 종류. 적지 않으면 글자 또는 플토 셀 템플릿 */
  kinds: Record<string, Kind>
}
const CONNECTIONS: Connection[] = [
  { source: "grid", match: "#pre_order_grid", label: "이전 주문내역", empty: "이전 주문이 없습니다.",
    kinds: { wdate: "date", sale_cnt: "number", sales: "money" } },
  { source: "list", match: ".shipment-payment-form table.table-gmp.table-striped", label: "문의내역", empty: "이전 문의가 없습니다.",
    kinds: { 상태: "status", "문의 수집일": "date", "답변 전송일": "date" } },
]

const alignOf = (kind?: Kind) => kind === "number" || kind === "money" ? "right" as const : undefined

function ConnectedGrid({ grid, to }: { grid: ErpGrid; to: Connection }) {
  const version = useSyncExternalStore(grid.subscribe, grid.getVersion)
  const { columns, rows, loading } = useMemo(() => grid.embeddedSnapshot(), [grid, version])
  return <DataTable label={to.label} empty={to.empty} loading={loading} className="max-h-[400px]"
    columns={columns.map(c => ({ key: c.key, title: c.title, width: c.width, sort: c.sort,
      align: alignOf(to.kinds[c.key]) ?? c.align, onSort: c.sortable ? () => grid.sortEmbedded(c.key) : undefined }))}
    rows={rows.map((row: ErpRow) => ({
      key: row.uid, selected: row.isSelected, onSelect: () => grid.selectOnly(row),
      cells: columns.map((c): TableValue => {
        const kind = grid.cellTemplate(row, c.key) === null ? to.kinds[c.key] : undefined
        if (!kind || kind === "status") return { kind: "node", node: <CellContent grid={grid} row={row} col={c}/> }
        const text = grid.plainValue(row, c)
        return kind === "date" ? { kind, text } : { kind, value: text }
      }),
    }))}/>
}

function ConnectedList({ list, to }: { list: NonNullable<ReturnType<typeof readNativeList>>; to: Connection }) {
  return <DataTable label={to.label} empty={to.empty}
    columns={list.columns.map((c, i) => ({ key: String(i), title: c.title, width: c.width, align: alignOf(to.kinds[c.title]) }))}
    rows={list.rows.map((cells, i) => ({ key: String(i), cells: cells.map((cell, n): TableValue => {
      const kind = to.kinds[list.columns[n].title]
      if (kind === "status") return { kind, text: cell.text, tone: cell.tone }
      if (kind === "number" || kind === "money") return { kind, value: cell.text }
      return { kind: kind ?? "text", text: cell.text }
    }) }))}/>
}

type ShadowParts = (host: HTMLElement) => { container: HTMLElement; portal: HTMLElement }
interface View { host: HTMLElement; alive: () => boolean; dispose: () => void }

function connect(el: HTMLElement, to: Connection, shadowParts: ShadowParts): View | undefined {
  const attached = to.source === "grid" ? ErpGrid.attach(el, true) : undefined
  if (attached && !attached.ok) return
  const grid = attached?.ok ? attached.grid : undefined
  if (!grid && !(el instanceof HTMLTableElement && readNativeList(el))) return
  const host = document.createElement("div")
  el.before(host)
  const { container, portal } = shadowParts(host)
  const root = createRoot(container)
  const hide = () => el.setAttribute("data-whui-grid", "hidden")
  const draw = () => {
    const list = grid ? undefined : readNativeList(el as HTMLTableElement)
    if (!grid && !list) {
      // 내용이 읽을 수 없는 모양으로 바뀌면 원본을 되살린다.
      root.render(null)
      el.removeAttribute("data-whui-grid")
      return
    }
    hide()
    root.render(<PortalContainerContext.Provider value={portal}>
      {grid ? <ConnectedGrid grid={grid} to={to}/> : <ConnectedList list={list!} to={to}/>}
    </PortalContainerContext.Provider>)
  }
  const observer = new MutationObserver(draw)
  if (!grid) observer.observe(el, { childList: true, subtree: true, characterData: true, attributeFilter: ["class"] })
  draw()
  return {
    host,
    alive: () => el.isConnected && host.isConnected && host.nextElementSibling === el && (!grid || grid.stillAttached()),
    dispose() {
      observer.disconnect()
      root.unmount()
      grid?.detach()
      host.remove()
      el.removeAttribute("data-whui-grid")
    },
  }
}

const views = new Map<HTMLElement, View>()
export function syncConnectedTables(enabled: boolean, shadowParts: ShadowParts) {
  for (const [el, view] of views) {
    if (enabled && view.alive()) continue
    view.dispose()
    views.delete(el)
  }
  if (!enabled) return
  for (const to of CONNECTIONS) for (const el of document.querySelectorAll<HTMLElement>(`.modal ${to.match}`)) {
    if (views.has(el)) continue
    try {
      const view = connect(el, to, shadowParts)
      if (view) views.set(el, view)
    } catch (e) {
      diag(`공용 표 연결 오류 ${to.label} ${String(e)}`)
    }
  }
}
