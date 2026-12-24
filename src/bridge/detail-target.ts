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
let pending: DetailTarget | undefined
export function watchDetailOpen(grid: ErpGrid, row: ErpRow, product: boolean) {
  cancelPending?.()
  if (typeof document === "undefined" || !document.documentElement.hasAttribute("data-whui-shell")) return
  const target = detailTarget(grid, row, product)
  if (target) linkDetailTarget(target)
}

/** 새 화면이 ERP 창 대신 열릴 때 방금 연 행을 넘겨받는다. */
export function takeDetailTarget(uniq: string) {
  if (pending?.code !== "uniq" || pending.id !== uniq) return
  const target = pending
  cancelPending?.()
  return target
}

/** 다음에 열리는 ERP 창에 이 행을 잇는다. */
export function linkDetailTarget(target: DetailTarget) {
  cancelPending?.()
  const observer = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (!(node instanceof HTMLElement) || !node.matches(".modal")) continue
      targets.set(node, target)
      cancel()
      return
    }
  })
  const timer = window.setTimeout(cancel, 8000)
  function cancel() {
    observer.disconnect()
    window.clearTimeout(timer)
    window.removeEventListener("pointerdown", cancel, true)
    window.removeEventListener("keydown", cancel, true)
    cancelPending = undefined
    pending = undefined
  }
  cancelPending = cancel
  pending = target
  window.addEventListener("pointerdown", cancel, true)
  window.addEventListener("keydown", cancel, true)
  observer.observe(document.body, { childList: true })
}

export function modalTarget(modal: Element, order: boolean) {
  const target = targets.get(modal)
  return target && order === (target.code === "uniq") ? target : undefined
}
