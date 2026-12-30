import { bundleKey } from "@/lib/order-bundle"
import { watchDetailOpen } from "@/bridge/detail-target"
import { selectedMaster } from "@/bridge/product-tree"
import { openReference, referenceBlocked } from "@/bridge/product-reference"
import { MemoButton } from "@/components/ui/cell-button"
import { MEMO_LEVEL_LABEL, targetLevel, useMemoFlags } from "./memo-flags"
import { MemoIcon } from "./MemoImportant"
import type { ErpGrid, ErpRow, ErpSnapshot } from "@/bridge/erp-grid"

export type RowAction = { label: string; disabled: boolean; click: (event: Event) => void }

/** 상세를 열 행. 여러 건을 골라 대상을 하나로 정할 수 없으면 없다. */
function detailRow(isOrderList: boolean, row: ErpRow, product: boolean, snapshot: ErpSnapshot): ErpRow | undefined {
  if (!snapshot.rows.includes(row)) return
  if (snapshot.selectedCount <= 1) return row
  // 선택 건수에는 숨겨진 행도 포함된다. 모든 선택이 같은 묶음임을 확인할 수 있을 때만 허용한다.
  if (!row.isSelected || snapshot.hiddenSelected) return
  // 마스터상품을 고르면 하위 상품도 함께 선택된다. 이때는 어느 행에서 우클릭해도 마스터상품을 연다.
  if (product) return selectedMaster(snapshot.rows)
  const bundle = bundleKey(row.entity.bundle_no)
  if (!isOrderList || !bundle) return
  return snapshot.rows.every(r => !r.isSelected || bundleKey(r.entity.bundle_no) === bundle) ? row : undefined
}

export function rowActions(grid: ErpGrid, row: ErpRow, product: boolean, snapshot: ErpSnapshot) {
  const target = detailRow(grid.isOrderList, row, product, snapshot)
  const button = grid.detailButton(target ?? row)
  const label = grid.isOrderList ? "주문 상세" : !product ? "상세" : target && snapshot.selectedCount > 1 ? "마스터상품 상세" : "상품 상세"
  const detail = button && {
    label,
    disabled: button.disabled || !target,
    click(event: Event) {
      // 메뉴를 연 뒤 선택이 바뀌어 대상이 달라졌으면 열지 않는다.
      if (!target || detailRow(grid.isOrderList, row, product, grid.snapshot()) !== target) return
      const current = grid.detailButton(target)
      if (current && !current.disabled) {
        watchDetailOpen(grid, target, product)
        current.click(event)
      }
    },
  }
  const add = product && grid.templateButton(row, "widget", "추가")
  // 쇼핑몰의 상품 판매 페이지. ERP가 판매자 상품번호에 단 링크를 그대로 실행한다. 링크가 없는 행은 null.
  const link = grid.findAction(row, /\.shopDetailView\(/)
  const shop = link ? { label: "상품 페이지 열기", disabled: false, click: (event: Event) => grid.run(link, row, event) } : null
  // 우클릭한 상품 하나를 옆에 두고 새 상품을 등록한다. 고른 행과 상관없다.
  const { entity } = row
  const reference = product && !grid.skuProduct && entity.ol_shop_no && entity.sale_no
    ? { label: "참고해서 등록", disabled: referenceBlocked(), click: () => openReference(entity) } : null
  return { detail, add: add ? { ...add, label: "상품 추가" } : null, reference, shop }
}

export function ProductMemo({ grid, row, open }: { grid: ErpGrid; row: ErpRow; open: () => void }) {
  const flags = useMemoFlags()
  const memo = grid.templateButton(row, "widget", "메모")
  if (!memo) return null
  const exists = Number(row.entity.memo_yn) > 0
  const code = grid.skuProduct ? "prod_no" : "ol_shop_no"
  const level = targetLevel(flags, code, row.entity[code], exists, Number(row.entity.memo_complete_yn) > 0)
  const label = "상품 메모·로그" + (level ? " · " + MEMO_LEVEL_LABEL[level] : " 열기")
  return <MemoButton mark={level && <MemoIcon level={level} label={label}/>} disabled={memo.disabled} title={label} aria-label={label}
    onClick={e => { e.stopPropagation(); open() }} />
}
