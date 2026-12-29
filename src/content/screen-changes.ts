// 이미 연결된 원본 표의 행·셀은 ErpGrid가 구독한다. 표 자체의 교체는 부모에서 관찰된다.
const hiddenGrid = '[data-whui-grid="hidden"] > .ui-grid'
// ui-grid 컨트롤러가 생긴 다음 갱신에서 열이 준비되는 경우도 첫 조회 전에 잡는다.
const structure = '[ui-view], left-content, .ui-grid, .ui-grid-header-cell, .a-sidebar-ul'
const tables = 'table, .modal'
// 마우스를 올리면 뜨는 플토 도움말. 화면 구성과 무관한데, 옵션 표 위를 지나갈 때마다 붙고 떨어져 매번 전체 검사를 일으켰다.
const hint = '.tooltip, .popover'
const isHint = (node: Node) => node instanceof Element && node.matches(hint)

export function screenChanges(records: MutationRecord[]) {
  let relevant = false
  let attach = false
  let syncTables = false
  for (const record of records) {
    const target = record.target
    if (!(target instanceof Element) || target.closest(hiddenGrid) || target.closest(hint)) continue
    const nodes = [...record.addedNodes, ...record.removedNodes]
    if (nodes.length && nodes.every(isHint)) continue
    relevant = true
    // 이미 열었던 업무 탭은 새 노드 없이 ng-hide만 바뀐다.
    if (record.attributeName === "ui-view" ||
        (record.attributeName === "class" && target.matches('[ui-view^="main."]'))) attach = true
    if (!record.addedNodes.length) continue
    if (!syncTables && target.closest("table:not([data-whui-table]), .modal")) syncTables = true
    for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue
      if (!attach && (node.matches(structure) || node.querySelector(structure))) attach = true
      if (!syncTables && (node.matches(tables) || node.querySelector(tables))) syncTables = true
      if (attach && syncTables) return { attach, syncTables }
    }
  }
  return relevant ? { attach, syncTables } : null
}

// DOM 변화 없이 Angular 준비만 기다리는 경우에만 재시도 간격을 늘린다.
export function retryDelay(attempt: number) {
  return Math.min(600, 30 * 2 ** Math.min(attempt, 5))
}
