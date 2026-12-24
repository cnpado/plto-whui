/** 같은 묶음은 첫 행 위치에 모은다. 접기는 표시만 바꾸며 ERP 행과 선택은 보존한다. */
export function groupOrders<T extends { entity: Record<string, unknown> }>(rows: readonly T[], word = "", key = "", exact = false) {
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
  const needle = word.trim().toLowerCase()
  if (needle) {
    const fields = !key || key === "all"
      ? ["shop_sale_name", "shop_opt_name", "prod_name", "attri", "sku_cd", "shop_sale_no", "shop_ord_no",
          "order_name", "to_name", "order_id", "shop_opt_no", "c_sale_cd", "stock_cd", "set_cd", "deli_invoice"]
      : key.split(",").map(field => field.trim())
    const matches = (row: T) => fields.some(field => {
      const value = String(row.entity[field] ?? "").toLowerCase()
      return exact ? value === needle : value.includes(needle)
    })
    // 묶음 배열만 안정 정렬해 일치 행끼리, 나머지 행끼리의 ERP 순서를 보존한다.
    for (const group of ordered) {
      if (group.length > 1) group.sort((a, b) => Number(matches(b)) - Number(matches(a)))
    }
  }
  return { groups, ordered }
}

/** 같은 묶음번호의 행. 묶음번호가 없는 주문은 그 행만 돌려준다. */
export function bundleMates<T extends { entity: Record<string, unknown> }>(rows: readonly T[], row: T): T[] {
  const id = String(row.entity.bundle_no ?? "")
  return id && id !== "0" ? rows.filter(r => r === row || String(r.entity.bundle_no ?? "") === id) : [row]
}

/** 묶음 단위로 내려온 결과도 최신 행부터 모아 각 묶음의 가장 늦은 수집 시각을 기준으로 삼는다. */
export function latestOrderGroups<T extends { entity: Record<string, unknown> }>(rows: readonly T[]) {
  const byTime = (a: T, b: T, key: "wdate" | "ord_time") =>
    String(b.entity[key] ?? "").localeCompare(String(a.entity[key] ?? ""))
  return groupOrders([...rows].sort((a, b) => byTime(a, b, "wdate") || byTime(a, b, "ord_time")))
}

export function visibleOrders<T extends { entity: Record<string, unknown> }>(
  ordered: T[][], collapsed: Set<string>,
) {
  return ordered.flatMap(group => group.length === 1 || !collapsed.has(String(group[0].entity.bundle_no)) ? group : [group[0]])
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
