export type RelatedKind = "order" | "product"
export type RecordData = Record<string, unknown>

export function relatedNumber(source: RecordData, kind: RelatedKind) {
  const value = String(source[kind === "order" ? "shop_ord_no" : "shop_sale_no"] ?? "").trim()
  return value === "-" || value === "0" ? "" : value
}

export function relatedQuery(source: RecordData, kind: RelatedKind, extended: boolean, now = new Date()) {
  const product = kind === "product"
  const start = new Date(now)
  start.setDate(start.getDate() - (extended ? 365 : 89))
  const day = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")].join("-")
  return {
    start: 0, length: 100, orderby: "wdate desc", date_type: "wdate",
    sdate: product ? "2000-01-01" : day(start), edate: day(now),
    search_key: product ? "shop_sale_no" : "shop_ord_no", search_type: product ? "exact" : "partial",
    search_word: relatedNumber(source, kind), multi_shop_id: "",
    ...(product ? { onlyNormal: false, std_ol_type: "", wid: "", sale_status: "" }
      : { page: "integrated", shopType: String(source.pa_shop_cd ?? source.shop_cd).startsWith("X") ? "global" : "domestic",
          status: ["__ALL__"], delay_ship: "", all_yn: 1 }),
  }
}

// 같은 주문번호를 여러 쇼핑몰에서 쓸 수 있고 상품 검색은 마스터 행을 함께 반환한다.
export function relatedRows(source: RecordData, kind: RelatedKind, results: RecordData[]) {
  const key = relatedNumber(source, kind)
  if (!key || !source.shop_id || !source.shop_cd) return []
  // 일부 몰은 원주문번호와 상품주문번호를 공백으로 이어 붙인다. 부분 검색 결과 중 완전한 번호만 인정한다.
  const matches = (item: RecordData) => {
    const number = relatedNumber(item, kind)
    if (number === key) return true
    if (kind === "product") return false
    return String(item.shop_ord_no_real ?? "").trim() === key || number.split(/\s+/).includes(key)
  }
  const rows = results.filter(item =>
    item.shop_cd === source.shop_cd && item.shop_id === source.shop_id &&
    (!source.sol_no || !item.sol_no || String(item.sol_no) === String(source.sol_no)) &&
    matches(item))
  if (kind === "order" && source.shop_sale_no) {
    rows.sort((a, b) => Number(b.shop_sale_no === source.shop_sale_no) - Number(a.shop_sale_no === source.shop_sale_no))
  }
  return rows
}
