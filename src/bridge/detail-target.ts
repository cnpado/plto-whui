import type { ErpGrid, ErpRow, MemoCode } from "./erp-grid"

export type DetailTarget = {
  grid: ErpGrid
  row: ErpRow
  code: MemoCode
  id: string
  solution: unknown
}

export function detailTarget(grid: ErpGrid, row: ErpRow, product: boolean): DetailTarget | undefined {
  const code = grid.isOrderList ? "uniq" : product ? grid.skuProduct ? "prod_no" : "ol_shop_no" : undefined
  if (!code || !/^[1-9]\d*$/.test(String(row.entity[code]))) return
  if (code !== "uniq") {
    const memo = grid.templateButton(row, "widget", "메모")
    if (!memo || memo.disabled) return
  }
  return { grid, row, code, id: String(row.entity[code]), solution: row.entity.sol_no }
}

export function currentDetail({ grid, row, code, id, solution }: DetailTarget) {
  if (!grid.stillAttached() || row.entity.sol_no !== solution || String(row.entity[code]) !== id) return false
  const state = grid.snapshot()
  return !state.loading && state.rows.includes(row)
}

// 선택 목록은 묶음 주문을 포함할 수 있다. 상세 버튼을 실행한 행만 새 창 하나에 연결한다.
const targets = new WeakMap<Element, DetailTarget>()
let cancelPending: (() => void) | undefined
let flushPending: (() => void) | undefined
export function watchDetailOpen(grid: ErpGrid, row: ErpRow, product: boolean) {
  cancelPending?.()
  if (typeof document === "undefined" || !document.documentElement.hasAttribute("data-whui-shell")) return
  const target = detailTarget(grid, row, product)
  if (!target) return
  const connect = (records: MutationRecord[]) => {
    for (const record of records) for (const node of record.addedNodes) {
      if (!(node instanceof HTMLElement) || !node.matches(".modal")) continue
      targets.set(node, target)
      cancel()
      return
    }
  }
  const observer = new MutationObserver(connect)
  const timer = window.setTimeout(cancel, 8000)
  function cancel() {
    observer.disconnect()
    window.clearTimeout(timer)
    window.removeEventListener("pointerdown", cancel, true)
    window.removeEventListener("keydown", cancel, true)
    cancelPending = flushPending = undefined
  }
  cancelPending = cancel
  // 창이 붙은 직후에는 화면 쪽 감시가 먼저 불릴 수 있다. 밀린 변화를 그 자리에서 읽는다.
  flushPending = () => connect(observer.takeRecords())
  window.addEventListener("pointerdown", cancel, true)
  window.addEventListener("keydown", cancel, true)
  observer.observe(document.body, { childList: true })
}

export function modalTarget(modal: Element, order: boolean) {
  flushPending?.()
  const target = targets.get(modal)
  return target && order === (target.code === "uniq") ? target : undefined
}
