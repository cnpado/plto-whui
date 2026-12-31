import type { ErpGrid, ErpRow } from "./erp-grid"

/** 같은 그리드라도 원본에만 있는 상세가 필요한지, 어떤 편집 기능이 있는지 연결 시 결정한다. */
export function workspaceFor<T>(grid: ErpGrid, views: {
  service?: () => T
  product: () => T
  order: () => T
  list: () => T
}) {
  if (views.service && grid.serviceKind) return views.service()
  if (grid.skuProduct || grid.gridEl.closest('[ui-view="main.online_product_list"]')) return views.product()
  return grid.isOrderList ? views.order() : views.list()
}

export const activeRow = (row: ErpRow) => ({ uniq: String(row.entity.uniq), row })

const panes = {
  reply: { label: "답변", selector: "#inquiry-box" },
  summary: { label: "요약", selector: "[left-content-summary]", click: "tabAction(1)" },
  log: { label: "로그", selector: "[left-content-log]", click: "tabAction(3)" },
  result: { label: "작업 결과", selector: "#work-detail-box" },
}
type PaneKey = keyof typeof panes

function sidebar(view: Element, action: string) {
  return view.querySelector<HTMLElement>(`left-content li:not(.ng-hide) a[ng-click="${action}"]`)
}

/** 같은 원본을 다시 그려도 열어 둔 답변을 떼었다 붙이지 않는다. */
function link(view: Element, id: PaneKey) {
  const pane = panes[id]
  const action = "click" in pane ? pane.click : undefined
  return {
    id, label: pane.label,
    visible: () => !action || !!sidebar(view, action),
    mount(host: Element, slot: string) {
      const node = view.querySelector<HTMLElement>(pane.selector)
      if (!node) return
      if (action) sidebar(view, action)?.click()
      const marker = view.ownerDocument.createComment("whui-pane")
      node.before(marker)
      node.slot = slot
      host.append(node)
      return () => {
        node.removeAttribute("slot")
        marker.replaceWith(node)
        if (action && view.isConnected) sidebar(view, "tabAction(0)")?.click()
      }
    },
  }
}

const links = new WeakMap<Element, ReturnType<typeof link>[]>()

export function serviceDetail(grid: ErpGrid) {
  const view = grid.wrapper.closest("[ui-view]")!
  const work = grid.serviceKind === "work"
  let tabs = links.get(view)
  if (!tabs || (tabs[0].id === "result") !== work) {
    const keys: PaneKey[] = work ? ["result"] : ["reply", "summary", "log"]
    tabs = keys.map(id => link(view, id))
    links.set(view, tabs)
  }
  return {
    title: work ? "작업 결과" : "문의 상세",
    empty: work ? "작업을 누르면 처리 결과가 표시됩니다." : "문의를 누르면 내용과 답변을 확인할 수 있습니다.",
    tabs: tabs.filter(tab => tab.visible()),
    selected: !!grid.serviceRow(),
    activate: (row: ErpRow) => grid.showServiceRow(row),
  }
}
