import { watchDetailOpen } from "@/bridge/detail-target"
import { MemoButton } from "@/components/ui/cell-button"
import { MEMO_LEVEL_LABEL, targetLevel, useMemoFlags } from "./memo-flags"
import { MemoDot } from "./MemoImportant"
import type { ErpGrid, ErpRow, ErpSnapshot } from "@/bridge/erp-grid"

export type RowAction = { label: string; disabled: boolean; click: (event: Event) => void }

function canOpenDetail(isOrderList: boolean, row: ErpRow, snapshot: ErpSnapshot) {
  if (!snapshot.rows.includes(row)) return false
  if (snapshot.selectedCount <= 1) return true
  // 선택 건수에는 숨겨진 행도 포함된다. 모든 선택이 같은 묶음임을 확인할 수 있을 때만 허용한다.
  const bundle = String(row.entity.bundle_no ?? "").trim()
  if (!isOrderList || !row.isSelected || !bundle || snapshot.hiddenSelected) return false
  return snapshot.rows.every(r => !r.isSelected || String(r.entity.bundle_no ?? "").trim() === bundle)
}

export function rowActions(grid: ErpGrid, row: ErpRow, product: boolean, snapshot: ErpSnapshot) {
  const button = grid.templateButton(row, "widget", "상세")
  const label = grid.isOrderList ? "주문 상세" : product ? "상품 상세" : "상세"
  const detail = button && {
    label,
    disabled: button.disabled || !canOpenDetail(grid.isOrderList, row, snapshot),
    click(event: Event) {
      if (!canOpenDetail(grid.isOrderList, row, grid.snapshot())) return
      const current = grid.templateButton(row, "widget", "상세")
      if (current && !current.disabled) {
        watchDetailOpen(grid, row, product)
        current.click(event)
      }
    },
  }
  const add = product && grid.templateButton(row, "widget", "추가")
  return { detail, add: add ? { ...add, label: "상품 추가" } : null }
}

export function ProductMemo({ grid, row, open }: { grid: ErpGrid; row: ErpRow; open: () => void }) {
  const flags = useMemoFlags()
  const memo = grid.templateButton(row, "widget", "메모")
  if (!memo) return null
  const exists = Number(row.entity.memo_yn) > 0
  const code = grid.skuProduct ? "prod_no" : "ol_shop_no"
  const level = targetLevel(flags, code, row.entity[code], exists, Number(row.entity.memo_complete_yn) > 0)
  const label = "상품 메모·로그" + (level ? " · " + MEMO_LEVEL_LABEL[level] : " 열기")
  return <MemoButton mark={level && <MemoDot level={level} size="md" label={label}/>} disabled={memo.disabled} title={label} aria-label={label}
    onClick={e => { e.stopPropagation(); open() }} />
}
