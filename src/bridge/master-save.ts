/*
 * 「마스터 상품 수정」 확인 창(EditMasterProdCtrl)의 계약.
 * 마스터상품을 저장할 때 연결된 쇼핑몰 상품에 어떤 항목을 함께 저장할지 정해 ERP 창과 같은 모양으로 돌려준다.
 * 화면은 ui/MasterSaveDialog.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

export type MasterItem = { value: string; label: string }
export type MasterItemGroup = { title: string; items: MasterItem[] }
const item = (value: string, label: string): MasterItem => ({ value, label })
const GROUPS: MasterItemGroup[] = [
  { title: "옵션", items: [item("opt", "옵션·SKU"), item("addOpt", "추가구매옵션")] },
  { title: "가격", items: [item("sale_price", "판매가"), item("supply_price", "공급가"), item("cost_price", "원가"), item("street_price", "시중가"),
    item("ship", "배송비 종류"), item("unit_price", "단위 가격")] },
  { title: "기본 정보", items: [item("shop_sale_name", "마스터 상품명"), item("sale_cnt_limit", "쇼핑몰 판매수량"), item("madein", "원산지"), item("tax_type", "과세여부"),
    item("model_brand_maker", "모델명/브랜드/제조사"), item("keyword", "키워드"), item("adult_yn", "미성년자 구매"), item("prod_noti_data", "상품정보제공고시"),
    item("made_date", "제조일자"), item("expire_date", "유효일자"), item("global_barcode", "표준상품코드"), item("isbn", "ISBN 코드"), item("barcode", "바코드"),
    item("cert_info", "인증정보"), item("hscd", "HS코드"), item("gift_name", "사은품"), item("foreign_ship_avail_yn", "해외배송여부"), item("model_no", "모델번호")] },
  { title: "이미지·상세설명", items: [item("img", "이미지"), item("detail_desc", "상세설명")] },
]
const DEPOT = item("depot_no", "배송처")

/** 함께 저장할 수 있는 항목. 재고를 관리하지 않는 솔루션에만 배송처가 있다. */
export const masterItems = (depot: boolean): MasterItemGroup[] =>
  depot ? GROUPS.map((g) => g.title === "기본 정보" ? { ...g, items: [...g.items, DEPOT] } : g) : GROUPS

export type MasterChange = { section: string; label: string }
export type MasterChanges = {
  /** 이번에 수정한 항목의 값 */
  items: string[]
  /** 함께 저장할 항목 목록에 없는 수정 */
  other: string[]
  category: boolean
  /** 버튼이나 다른 창으로 바꾼 것이 있어 수정한 항목을 모두 알 수 없음 */
  unsure: boolean
}

const plain = (s: string) => s.replace(/\([^)]*\)|\s/g, "")
/** 수정 창에서 달라진 항목 이름을 함께 저장할 항목으로 바꾼다. */
export function masterChanges(changes: MasterChange[], unsure: boolean, depot = false): MasterChanges {
  const all = masterItems(depot).flatMap((g) => g.items)
  const items = new Set<string>()
  const other = new Set<string>()
  let category = false
  for (const { section, label } of changes) {
    const name = plain(label)
    if (section === "category" || name.endsWith("카테고리")) category = true
    else if (section === "option") items.add(name.includes("추가구매") ? "addOpt" : "opt")
    else if (section === "image") items.add("img")
    else if (section === "detail") items.add("detail_desc")
    else {
      const found = all.find((i) => plain(i.label) === name) ?? all.find((i) => i.value === "isbn" && name.startsWith("ISBN"))
      if (found) items.add(found.value)
      else other.add(label)
    }
  }
  return { items: all.map((i) => i.value).filter((v) => items.has(v)), other: [...other], category, unsure }
}

export type MasterShop = {
  id: string
  shopCode: string
  shop: string
  /** 쇼핑몰 계정 별칭. 없으면 계정 */
  nick: string
  /** 표 밖에서 구분할 수 있게 붙이는 말 */
  type: "" | "단일" | "물류"
  /** 옵션을 한꺼번에 바꿀 수 없는 상품 */
  fixedOption: boolean
  /** 카테고리가 옵션명 직접입력을 막으면 플토가 「옵션없음」으로 두는 상품(옥션, 지마켓) */
  categoryOption: boolean
  row: Any
}

const ESM = ["A001", "A006"]
/** 옵션이 바뀌지 않는다고 플토가 안내하는 쇼핑몰: 갤러리아몰, 롯데ON */
const FIXED_OPTION = ["B394", "A524"]

/** ERP 창과 같은 목록. ESM 마스터로 묶인 옥션·지마켓은 짝이 있는 것만 남긴다. */
export function masterShops(results: Any[], nick: (row: Any) => string): MasterShop[] {
  const code = (r: Any) => String(r.pa_shop_cd ?? r.shop_cd)
  let rows = results
  if (results.some((r) => r.ebay_shop_mas_no && ESM.includes(code(r)))) {
    const esm = results.filter((r) => ESM.includes(code(r)))
    const pairs = new Map<unknown, Any[]>()
    for (const r of esm) pairs.set(r.ebay_shop_mas_no, [...pairs.get(r.ebay_shop_mas_no) ?? [], r])
    rows = [...[...pairs].flatMap(([no, list]) => no && list.length < 2 ? [] : list), ...results.filter((r) => !ESM.includes(code(r)))]
  }
  return rows.map((r) => {
    const type = Number(r.std_ol_yn) === 2 ? "물류" : Number(r.std_ol_yn) ? "단일" : ""
    return {
      id: String(r.ol_shop_no), shopCode: String(r.shop_cd), shop: String(r.shop_name || r.shop_cd), nick: nick(r) || String(r.shop_id ?? ""), type, row: r,
      fixedOption: FIXED_OPTION.includes(code(r)) || type === "물류" || (type === "단일" && !ESM.includes(code(r))),
      categoryOption: type !== "물류" && ESM.includes(code(r)),
    }
  })
}

/** ERP 창이 닫히며 돌려주는 값. 모든 항목을 고르면 ERP처럼 빈 목록을 보낸다. */
export function masterResult(shops: MasterShop[], items: string[], depot: boolean) {
  const rows = shops.map((s) => s.row)
  const pick = (key: string) => rows.map((r) => r[key])
  const total = masterItems(depot).reduce((n, g) => n + g.items.length, 0)
  return {
    ...Object.fromEntries(["ol_shop_no", "shop_cd", "shop_id", "std_ol_yn", "sale_no", "sale_status", "sale_price", "supply_price", "cost_price", "street_price"]
      .map((key) => ["add_" + key, pick(key)])),
    add_selected_shop: rows.map((r) => ({
      pa_shop_cd: r.pa_shop_cd, shop_cd: r.shop_cd, shop_id: r.shop_id, ol_shop_no: r.ol_shop_no, std_ol_yn: r.std_ol_yn,
      shop_cate_cd: r.shop_cate_cd || r.shop_cate_cd_add_info, ebay_shop_mas_no: r.ebay_shop_mas_no,
    })),
    add_editOption: items.length === total ? [] : items,
  }
}
