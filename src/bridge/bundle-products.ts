type Product = { uniq: unknown; bundle_no: unknown; shop_sale_name?: string; prod_name?: string; sale_cnt?: number }

/** 조회가 잘렸거나 다른 묶음이 섞이면 불완전한 상품 목록을 보여주지 않는다. */
export function otherProducts(data: { results?: Product[]; recordsTotalCount?: number } | null, bundle: string, visible: Set<string>) {
  const list = data?.results
  if (!bundle || !Array.isArray(list) || !list.length || Number(data?.recordsTotalCount) > list.length ||
      list.some(e => !e?.uniq || String(e.bundle_no) !== bundle) ||
      !list.some(e => visible.has(String(e.uniq)))) throw new Error("묶음 확인 실패")
  return list.filter(e => !visible.has(String(e.uniq))).map(e => ({
    name: String(e.shop_sale_name || e.prod_name || "상품명 없음"), qty: String(e.sale_cnt ?? "–"),
  }))
}
