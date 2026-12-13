/** 같은 묶음은 첫 행 위치에 모은다. 접기는 표시만 바꾸며 ERP 행과 선택은 보존한다. */
export function groupOrders<T extends { entity: Record<string, unknown> }>(rows: readonly T[]) {
  const groups = new Map<string, T[]>()
  const ordered: T[][] = []
  for (const row of rows) {
    const id = String(row.entity.bundle_no ?? "")
    const siblings = id && id !== "0" ? groups.get(id) : undefined
    if (siblings) siblings.push(row)
    else {
      const group = [row]
      ordered.push(group)
      if (id && id !== "0") groups.set(id, group)
    }
  }
  return { groups, ordered }
}

export function visibleOrders<T extends { entity: Record<string, unknown> }>(ordered: T[][], open: Set<string>) {
  return ordered.flatMap(group => group.length === 1 || open.has(String(group[0].entity.bundle_no)) ? group : [group[0]])
}

/** multi_bundle_yn은 묶음 여부만 뜻한다. 페이지 안에 동료 행이 있으면 기존 묶음 표시를 쓴다. */
export function expandableBundles(rows: readonly { entity: Record<string, unknown> }[]) {
  const seen = new Set<string>()
  const repeated = new Set<string>()
  for (const { entity } of rows) {
    const id = String(entity.bundle_no ?? "")
    if (seen.has(id)) repeated.add(id)
    seen.add(id)
  }
  return rows.map(({ entity }) => {
    const id = String(entity.bundle_no ?? "")
    return Number(entity.multi_bundle_yn) === 1 && !repeated.has(id) ? id : ""
  })
}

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
