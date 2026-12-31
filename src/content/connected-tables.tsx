import { useMemo, useSyncExternalStore } from "react"
import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"
import { ErpGrid } from "@/bridge/erp-grid"
import { embeddedGrid, embeddedList, embeddedSupport } from "@/bridge/embedded-table"
import { drawable, readNativeList, type NativeList } from "@/bridge/table-source"
import { diag } from "@/lib/diag"
import { useTableSettings } from "@/lib/table-settings"
import { PortalContainerContext } from "@/lib/portal"
import { CellContent } from "@/ui/Cell"
import { DataTable } from "@/ui/DataTable"
import { GRIDS, LISTS, type GridConnection, type ListConnection } from "@/bridge/table-connections"

/*
 * 플토 표를 공용 표(ui/DataTable)에 잇는다. 무엇을 이을지는 table-connections.ts에 적는다.
 * 원본은 화면 밖에 남아 조회·정렬·선택·버튼 동작을 계속 맡는다.
 * 옮길 수 없는 내용이 오면 언제든 원본을 되살린다(native-tables가 모양만 맞춘다).
 */
function ConnectedGrid({ grid, to }: { grid: ErpGrid; to: GridConnection }) {
  const { badgeImgOn } = useTableSettings()
  const version = useSyncExternalStore(grid.subscribe, grid.getVersion)
  const view = useMemo(() => grid.embeddedSnapshot(), [grid, version])
  const { rows } = view
  const picked = rows.filter(row => row.isSelected).length
  return <DataTable label={to.label} empty={view.emptyText} loading={view.loading} maxHeight={to.maxHeight ?? "max(240px, calc(100vh - 320px))"}
    selection={view.multiSelect ? {
      checked: rows.length > 0 && picked === rows.length ? true : picked ? "indeterminate" : false,
      onChange: view.selectAll ? checked => grid.setAllSelected(checked) : undefined,
    } : undefined}
    pager={view.pager ? { ...view.pager, onPage: page => grid.seek(page), onPageSize: size => grid.setPageSize(size) } : undefined}
    {...embeddedGrid(grid, view, badgeImgOn, value => <CellContent value={value} />)}/>
}

function ConnectedList({ list, to }: { list: NativeList; to: ListConnection }) {
  return <DataTable label={to.label} empty={list.message ?? ""} {...embeddedList(list, to)}/>
}

type ShadowParts = (host: HTMLElement) => { container: HTMLElement; portal: HTMLElement }
interface View { alive: () => boolean; dispose: () => void }

const views = new Map<HTMLElement, View>()
/** 옮길 수 없는 내용이 온 원본. 같은 표를 다시 잇다 되돌리기를 반복하지 않는다. */
const refused = new WeakSet<HTMLElement>()

function refuse(el: HTMLElement, label: string) {
  refused.add(el)
  views.get(el)?.dispose()
  views.delete(el)
  diag(`공용 표 연결 해제 ${label}`)
  // 숨은 동안 창이 줄어든 만큼 원본 그리드의 높이를 다시 재게 한다.
  window.dispatchEvent(new Event("resize"))
}

/** 원본 바로 앞에 붙인 공용 표 자리. 연결이 중간에 실패해도 원본을 되살릴 수 있게 원본마다 기억한다. */
const hosts = new WeakMap<HTMLElement, () => void>()

function openHost(el: HTMLElement, label: string, shadowParts: ShadowParts) {
  const host = document.createElement("div")
  el.before(host)
  hosts.set(el, () => host.remove())
  const { container, portal } = shadowParts(host)
  const root = createRoot(container, {
    // 예상하지 못한 값으로 그리다 멈추면 빈 자리가 남는다. React 처리가 끝난 뒤 원본으로 되돌린다.
    onUncaughtError: e => {
      diag(`공용 표 오류 ${label} ${String(e)}`)
      setTimeout(() => refuse(el, label))
    },
  })
  const close = () => {
    hosts.delete(el)
    root.unmount()
    host.remove()
    el.removeAttribute("data-whui-grid")
  }
  hosts.set(el, close)
  el.setAttribute("data-whui-grid", "hidden")
  let drawn = false
  return {
    render(node: React.ReactNode) {
      const draw = () => root.render(<PortalContainerContext.Provider value={portal}>{node}</PortalContainerContext.Provider>)
      // 첫 그림은 그 자리에서 끝낸다. 미루면 빈 자리가 한 번 보인다.
      if (drawn) draw()
      else flushSync(draw)
      drawn = true
    },
    /** 탭처럼 원본을 ng-show로 숨기는 창에서는 공용 표도 함께 숨긴다. */
    // Shadow DOM의 :host 표시 규칙이 hidden 속성을 이기므로 인라인으로 숨긴다.
    mirror: () => { host.style.display = el.matches(".ng-hide,.hide,[hidden]") ? "none" : "" },
    alive: () => el.isConnected && host.isConnected && host.nextElementSibling === el,
    close,
  }
}

function connectGrid(el: HTMLElement, to: GridConnection, shadowParts: ShadowParts): View | undefined {
  const attached = ErpGrid.attach(el, true)
  if (!attached.ok) return
  const { grid } = attached
  const support = embeddedSupport(grid, to)
  if (support !== "connected") {
    if (support === "native") refused.add(el)
    grid.detach()
    return
  }
  const host = openHost(el, to.label, shadowParts)
  // 줄은 이은 뒤에 도착한다. 올 때마다 옮길 수 있는 내용인지 다시 본다.
  let checked: unknown
  const stop = grid.subscribe(() => {
    if (grid.resultData === checked) return
    checked = grid.resultData
    if (!grid.embeddedTemplates().every(drawable)) refuse(el, to.label)
  })
  const observer = new MutationObserver(host.mirror)
  observer.observe(el, { attributeFilter: ["class"] })
  host.mirror()
  host.render(<ConnectedGrid grid={grid} to={to}/>)
  return {
    alive: () => host.alive() && grid.stillAttached(),
    dispose() {
      observer.disconnect()
      stop()
      host.close()
      grid.detach()
    },
  }
}

function connectList(el: HTMLElement, to: ListConnection, shadowParts: ShadowParts): View | undefined {
  if (!(el instanceof HTMLTableElement)) return
  const first = readNativeList(el)
  if (!first || !to.heads.every(title => first.columns.some(c => c.title === title))) return
  const host = openHost(el, to.label, shadowParts)
  const draw = (list: NativeList) => {
    host.mirror()
    host.render(<ConnectedList list={list} to={to}/>)
  }
  const observer = new MutationObserver(() => {
    const list = readNativeList(el)
    if (list) draw(list)
    else refuse(el, to.label)
  })
  observer.observe(el, { childList: true, subtree: true, characterData: true, attributeFilter: ["class", "disabled", "src"] })
  draw(first)
  return {
    alive: host.alive,
    dispose() {
      observer.disconnect()
      host.close()
    },
  }
}

const WAIT = 1000
const waited = new WeakSet<HTMLElement>()
/** 그리드가 준비되는 동안 원본을 가린다. 늦어지면 원본을 보이고, 그 뒤에 준비되면 그때 잇는다. */
function wait(el: HTMLElement) {
  if (waited.has(el)) return
  waited.add(el)
  el.setAttribute("data-whui-grid", "wait")
  setTimeout(() => release(el), WAIT)
}
function release(el: HTMLElement) {
  if (el.getAttribute("data-whui-grid") === "wait") el.removeAttribute("data-whui-grid")
}

export function syncConnectedTables(enabled: boolean, shadowParts: ShadowParts) {
  for (const [el, view] of views) {
    if (enabled && view.alive()) continue
    view.dispose()
    views.delete(el)
  }
  if (!enabled) {
    document.querySelectorAll<HTMLElement>('[data-whui-grid="wait"]').forEach(release)
    return
  }
  if (!document.querySelector(".modal")) return
  const link = <T extends { label: string }>(selector: string, to: T, connect: (el: HTMLElement, to: T, parts: ShadowParts) => View | undefined) => {
    for (const el of document.querySelectorAll<HTMLElement>(`.modal ${selector}`)) {
      if (views.has(el) || refused.has(el)) continue
      try {
        const view = connect(el, to, shadowParts)
        if (view) views.set(el, view)
        else if (refused.has(el)) release(el)
        else if (connect === (connectGrid as unknown)) wait(el)
      } catch (e) {
        refused.add(el)
        hosts.get(el)?.()
        release(el)
        diag(`공용 표 연결 오류 ${to.label} ${String(e)}`)
      }
    }
  }
  for (const to of GRIDS) link(`pa-ui-grid[id="${to.id}"]`, to, connectGrid)
  for (const to of LISTS) link(to.match, to, connectList)
}
