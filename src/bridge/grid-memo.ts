import { memoRank } from "./memo-sort"
import type { ErpGrid, ErpRow, MemoCode } from "./erp-grid"
import type { MemoCellSource } from "@/lib/activity"
import { getMemoFlags, subscribeMemoFlags, targetImportant, targetLevel, type MemoFlags } from "./memo-flags"

export const productMemoCode = (grid: ErpGrid) => grid.skuProduct ? "prod_no" : "ol_shop_no"

export function rowMemoLevel(flags: MemoFlags, row: ErpRow, code: MemoCode = "uniq", id = row.entity[code]) {
  return targetLevel(flags, code, id, Number(row.entity.memo_yn) > 0, Number(row.entity.memo_complete_yn) > 0)
}

export function rowMemoRank(grid: ErpGrid, row: ErpRow, flags: MemoFlags) {
  const code = grid.isOrderList ? "uniq" : productMemoCode(grid)
  const done = Number(row.entity.memo_complete_yn) > 0
  return memoRank(row.entity, targetImportant(flags, code, row.entity[code], done))
}

export function memoCell(grid: ErpGrid, row: ErpRow, product: boolean, open: (expand: boolean) => void): MemoCellSource | null {
  const button = product ? grid.templateButton(row, "widget", "메모") : null
  if (product ? !button : !(Number(row.entity.memo_yn) > 0)) return null
  const code = product ? productMemoCode(grid) : "uniq"
  return {
    label: product ? "상품 메모·로그" : "주문 메모 보기",
    disabled: !!button?.disabled,
    subscribe: subscribeMemoFlags,
    level: () => rowMemoLevel(getMemoFlags(), row, code),
    open(event) {
      if (product) event.stopPropagation()
      open(!product)
    },
  }
}
