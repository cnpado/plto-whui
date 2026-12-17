import { MemoButton } from "@/components/ui/cell-button"
import type { ErpGrid, ErpRow } from "@/bridge/erp-grid"

export type RowAction = { label: string; disabled: boolean; click: (event: Event) => void }

export function rowActions(grid: ErpGrid, row: ErpRow, product: boolean) {
  const button = grid.templateButton(row, "widget", "상세")
  const label = grid.isOrderList ? "주문 상세" : product ? "상품 상세" : "상세"
  const detail = button && { label, disabled: button.disabled, click(event: Event) {
    const snapshot = grid.snapshot()
    if (snapshot.selectedCount > 1 || !snapshot.rows.includes(row)) return
    const current = grid.templateButton(row, "widget", "상세")
    if (current && !current.disabled) current.click(event)
  }}
  const add = product && grid.templateButton(row, "widget", "추가")
  return { detail, add: add ? { ...add, label: "상품 추가" } : null }
}

export function ProductMemo({ grid, row, open }: { grid: ErpGrid; row: ErpRow; open: () => void }) {
  const memo = grid.templateButton(row, "widget", "메모")
  if (!memo) return null
  const exists = Number(row.entity.memo_yn) > 0
  const done = Number(row.entity.memo_complete_yn) > 0
  const label = "상품 메모" + (exists ? done ? " · 모두 완료" : " · 미완료" : " 열기")
  return <MemoButton exists={exists} done={done} disabled={memo.disabled} title={label} aria-label={label}
    onClick={e => { e.stopPropagation(); open() }} />
}
