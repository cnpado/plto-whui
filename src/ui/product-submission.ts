import type { ErpGrid } from "@/bridge/erp-grid"
import type { ProductDrafts, SheetReport } from "@/bridge/product-edits"

export type ProductAction = "save" | "check"

/** 한 상품에서 여러 칸을 함께 보내므로 잠금도 칸이 아닌 상품 단위다. */
export function productScope(drafts: ProductDrafts, pending: ReadonlySet<string> = new Set()) {
  const editable: ProductDrafts = new Map()
  const waiting: ProductDrafts = new Map()
  for (const [key, item] of drafts) {
    const target = pending.has(item.id) ? waiting : editable
    target.set(key, item)
  }
  return { editable, waiting, pending }
}

/** 새 저장은 이전 미확인 건을 보존한다. 조회 결과로만 미확인 건을 해제한다. */
export async function submitProducts(
  { editable, waiting, pending }: ReturnType<typeof productScope>,
  action: ProductAction,
  grid: Pick<ErpGrid, "saveProductDrafts" | "checkProductDrafts">,
): Promise<SheetReport> {
  const target = action === "check" ? waiting : editable
  const keep = new Set(pending)
  if (!target.size) return { verified: new Set(), issues: [], pending: keep }
  try {
    if (action === "check") return await grid.checkProductDrafts(waiting, pending)
    const report = await grid.saveProductDrafts(editable)
    for (const id of report.pending) keep.add(id)
    return { ...report, pending: keep }
  } catch (error) {
    if (action === "save") for (const item of editable.values()) keep.add(item.id)
    return { verified: new Set(), pending: keep,
      issues: [error instanceof Error ? error.message : "저장 결과를 확인하지 못했습니다."] }
  }
}
