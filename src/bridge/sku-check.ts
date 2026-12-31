/*
 * 쇼핑몰 상품에 연결된 SKU상품이 마스터상품과 다른지 살핀다.
 * 다르면 주문이 들어왔을 때 다른 상품이 출고될 수 있는데, 플토는 어느 화면에서도 알려 주지 않는다.
 * 마스터상품은 읽기만 하고, 다시 연결하는 일은 플토의 SKU상품 매칭 창이 한다.
 * 상세 응답에는 쇼핑몰 계정 정보가 함께 오므로 옵션별 SKU만 골라 담는다.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

type Sku = { option: string; code: string; name: string }
/** master: 원래 연결돼 있어야 할 SKU상품. 어느 것인지 하나로 정할 수 없으면 없다. */
export type SkuGap = Sku & { master?: { code: string; name: string } }
export type SkuSource = {
  subscribe(listener: () => void): () => void
  view(): readonly SkuGap[]
}

const PAGE = 500
const NONE: readonly SkuGap[] = []
const str = (value: unknown) => value === null || value === undefined ? "" : String(value).trim()
const optionName = (values: unknown[]) => values.map(str).filter(Boolean).join(" / ")
/** 세트상품은 구성품이 아니라 세트의 코드로 견준다. */
const skuOf = (row: Any, option: string): Sku | null => {
  const code = str(row?.set_no ? row.set_cd || row.sku_cd : row?.sku_cd)
  return code && (row.prod_no || row.set_no) ? { option, code, name: str(row.set_no ? row.set_name || row.prod_name : row.prod_name) } : null
}

/** 저장된 마스터상품의 옵션별 SKU상품 */
export const savedSkus = (rows: Any[]): Sku[] =>
  rows.flatMap((row) => skuOf(row, optionName([1, 2, 3, 4, 5].map((n) => row[`opt_name${n}`]))) ?? [])

/** 지금 수정 창에 연결된 SKU상품. 저장하기 전에 바꾼 것도 포함한다. */
export function currentSkus(scope: Any): Sku[] {
  const rows: Any[] = (scope.data?.opt_type === "옵션없음" ? scope.prodOpt?.matchStockList : scope.prodOpt?.options_table) ?? []
  // 로켓그로스를 함께 파는 쿠팡 상품은 한 줄에 판매자배송과 로켓그로스의 SKU를 따로 둔다.
  const growth = !!scope.data?.checkGrowth?.available
  return rows.flatMap((row) => {
    const option = optionName([1, 2, 3, 4, 5].map((n) => row?.[`attr${n}_title`] ?? row?.[`attr${n}`]))
    return [row, ...growth ? [row?.coupang, row?.rocket] : []].flatMap((r) => skuOf(r, option) ?? [])
  })
}

/**
 * 마스터상품과 다른 연결. 옵션 이름이 같으면 그 옵션끼리, 이름이 다르면 마스터에 있는 SKU인지로 견준다.
 * 옵션 일부만 파는 상품은 정상이고, 아직 연결하지 않은 줄은 다른 것이 아니다.
 */
export function skuGaps(current: Sku[], master: Sku[]): SkuGap[] {
  const gaps = new Map<string, SkuGap>()
  for (const sku of current) {
    const same = sku.option ? master.filter((m) => m.option === sku.option) : []
    const expected = same.length ? same : master
    if (!expected.length || expected.some((m) => m.code === sku.code)) continue
    const codes = new Set(expected.map((m) => m.code))
    gaps.set(sku.option + "|" + sku.code, { ...sku, ...codes.size === 1 && { master: { code: expected[0].code, name: expected[0].name } } })
  }
  return [...gaps.values()]
}

async function loadMaster(scope: Any, services: Any): Promise<Sku[]> {
  const model = services.get("onlineProductModel")
  const saleNo = str(scope.data.sale_no)
  const now = new Date()
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-")
  const { data } = await model.onlineProductList({
    start: 0, length: PAGE, orderby: "wdate desc", date_type: "wdate", sdate: "2000-01-01", edate: today, search_key: "", search_word: "",
    onlyNormal: false, std_ol_type: "", sale_status: "", multi_type: "sale_no", multi_search_word: saleNo, exact_multi: true,
  })
  const master = data?.results?.find((row: Any) => row.shop_cd === "Z000" && str(row.sale_no) === saleNo)
  if (!master) return []
  const detail = (await model.detail(master.shop_cd, master.shop_id, master.ol_shop_no))?.data?.results
  return str(detail?.ol_shop_no) === str(master.ol_shop_no) && Array.isArray(detail.opt_sub_table) ? savedSkus(detail.opt_sub_table) : []
}

/** 마스터상품이면 견줄 것이 없어 undefined */
export function skuSource(scope: Any, services: Any): SkuSource | undefined {
  if (scope.data?.shop_cd === "Z000" || !str(scope.data?.sale_no)) return undefined
  const listeners = new Set<() => void>()
  let master: Sku[] = []
  let view = NONE
  let asked = false
  const update = () => {
    const next = skuGaps(currentSkus(scope), master)
    if (JSON.stringify(next) === JSON.stringify(view)) return
    view = next
    listeners.forEach((l) => l())
  }
  scope.$watch(() => master.length ? JSON.stringify(currentSkus(scope)) : "", update)
  return {
    view: () => view,
    subscribe(listener) {
      listeners.add(listener)
      if (!asked) {
        asked = true
        // 곁들이는 확인이라 마스터상품을 읽지 못해도 수정을 막거나 알리지 않는다.
        loadMaster(scope, services).then((skus) => { master = skus; update() }, () => {})
      }
      return () => { listeners.delete(listener) }
    },
  }
}
