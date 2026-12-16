import { StickyNote } from "lucide-react"
import type { ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { cn } from "@/lib/utils"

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

export function ProductMemo({ grid, row }: { grid: ErpGrid; row: ErpRow }) {
  const memo = grid.templateButton(row, "widget", "메모")
  if (!memo) return null
  const exists = Number(row.entity.memo_yn) > 0
  const done = Number(row.entity.memo_complete_yn) > 0
  const label = "상품 메모" + (exists ? done ? " · 모두 완료" : " · 미완료" : " 열기")
  return <button type="button" disabled={memo.disabled} title={label} aria-label={label}
    className="group/memo mx-auto grid size-6 cursor-pointer place-items-center rounded text-muted-foreground hover:bg-field-hover disabled:opacity-50"
    onKeyDown={e => e.stopPropagation()} onClick={e => memo.click(e.nativeEvent)}>
    {exists ? <span className={cn("rounded-full", done ? "size-2 bg-warning" : "size-2.5 bg-danger")} />
      : <StickyNote className="size-3.5 opacity-0 group-hover/memo:opacity-100 group-focus-visible/memo:opacity-100" />}
  </button>
}
