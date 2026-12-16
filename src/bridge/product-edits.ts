import { amount, fields, formatProductField, validateField } from "./product-fields"

type Entity = Record<string, unknown>
export type ProductContext = { account: string; tab: number; stock: unknown }
export type ProductChange = {
  id: string; identity: string; key: string; original: string; value: string
  name: string; account: string; code: string; status: string
}
export type ProductDrafts = Map<string, ProductChange>
export type ProductGroup = { id: string; items: ProductChange[] }
export type SaveReport = { verified: Set<string>; issues: string[] }

export function productId(e: Entity) {
  return String(e.ol_shop_no)
}

export function identity(e: Entity, ctx: ProductContext) {
  // 그룹 번호나 판매자관리코드만으로는 다른 쇼핑몰을 구분할 수 없다.
  return JSON.stringify([ctx.account, ctx.tab, e.sol_no, e.sale_no, e.ol_shop_no, e.shop_cd, e.shop_id, e.shop_sale_no])
}

export function editableProduct(e: Entity) {
  return [e.sol_no, e.sale_no, e.ol_shop_no].every(n => Number.isSafeInteger(n) && Number(n) > 0) &&
    e.curr_cd === "KRW" && !Number(e.std_ol_yn) && typeof e.shop_cd === "string" && !!e.shop_cd &&
    (e.shop_cd === "Z000" || (typeof e.shop_id === "string" && !!e.shop_id))
}

export function productText(e: Entity, key: string) {
  const raw = String(e[key] ?? "")
  if (!raw || key === "shop_sale_name" || validateField(key, raw)) return raw
  return formatProductField(key, raw)
}

export function changeProduct(drafts: ProductDrafts, e: Entity, ctx: ProductContext, key: string, text: string) {
  if (!editableProduct(e) || validateField(key, text)) return drafts
  const id = productId(e)
  const cell = id + ":" + key
  const next = new Map(drafts)
  const original = drafts.get(cell)?.original ?? productText(e, key)
  const value = formatProductField(key, text)
  const master = e.shop_cd === "Z000"
  if (original === value) next.delete(cell)
  else next.set(cell, {
    id, key, value, original, identity: drafts.get(cell)?.identity ?? identity(e, ctx),
    name: String(e.shop_sale_name), status: String(e.sale_status ?? ""),
    account: master ? "마스터 상품" : String(e.shop_name || e.shop_cd) + " · " + String(e.shop_id),
    code: String(e.shop_sale_no || e.c_sale_cd || e.ol_shop_no),
  })
  return next
}

export function productGroups(drafts: ProductDrafts) {
  const groups = new Map<string, ProductGroup>()
  for (const item of drafts.values()) {
    if (!groups.has(item.id)) groups.set(item.id, { id: item.id, items: [] })
    groups.get(item.id)!.items.push(item)
  }
  return [...groups.values()]
}

function match(group: ProductGroup, rows: Entity[], ctx: ProductContext) {
  const found = rows.filter(e => productId(e) === group.id)
  const row = found[0]
  if (found.length !== 1 || !editableProduct(row) || !group.items.length ||
      group.items.some(item => item.identity !== identity(row, ctx))) return null
  return row
}

/** ERP 정보 일괄 수정과 같은 고정 금액 모드. 선택 목록은 읽지 않고 한 행만 보낸다. */
export function productPayload(group: ProductGroup, rows: Entity[], ctx: ProductContext) {
  const e = match(group, rows, ctx)
  if (!e) throw new Error("현재 목록에서 동일한 상품을 확인할 수 없습니다.")
  const target: Entity = {}
  for (const k of ["ol_shop_no","pa_shop_cd","shop_cd","shop_id","sale_no","sale_price","ebay_shop_mas_no"])
    target[k] = e[k]
  for (const k of ["supply_price","cost_price","street_price"]) target[k] = e[k] || ""
  const updates: Entity[] = []
  target.update_price = updates
  const data: Entity = {
    ol_product_list: [target], std_ol_yn: false, is_master_prod: ctx.tab === 3,
    is_global_prod: false, sol_stock: ctx.stock,
  }
  for (const item of group.items) {
    const { key, value } = item
    if (!fields.has(key) || validateField(key, value)) throw new Error("입력값을 확인하세요.")
    if (productText(e, key) !== item.original || String(e.sale_status ?? "") !== item.status ||
        String(e.shop_sale_name) !== item.name) throw new Error("편집 후 상품 정보가 변경되었습니다.")
    data[key + "_yn"] = true
    if (key === "shop_sale_name") data[key] = value
    else {
      const prefix = key.replace(/_price$/, "")
      data[key] = String(amount(value))
      data[prefix + "_modification"] = "won"
      data[prefix + "_operator"] = "fix"
      data[prefix + "_unit"] = "1"
      data[prefix + "_unit_option"] = "round"
      // 원본 계산기는 증감 모드에서만 update_price에 계산값을 추가한다.
      updates.push({ ol_shop_no: e.ol_shop_no })
    }
  }
  return data
}

type ProductIO = {
  reload: () => Promise<void>
  current: () => { rows: Entity[]; ctx: ProductContext }
  send: (payload: Entity) => Promise<void>
}

export async function saveProducts(drafts: ProductDrafts, io: ProductIO): Promise<SaveReport> {
  const groups = productGroups(drafts)
  const sent: ProductGroup[] = []
  const issues: string[] = []
  const verified = new Set<string>()
  await io.reload()
  for (const group of groups) {
    const label = group.items[0].account + " (" + group.id + ")"
    const { rows, ctx } = io.current()
    let payload
    try {
      payload = productPayload(group, rows, ctx)
    } catch (err) {
      issues.push(label + " · " + (err as Error).message)
      continue
    }
    try {
      await io.send(payload)
      sent.push(group)
    } catch (err) {
      issues.push(label + " · " + (err as Error).message + " 이후 전송을 중단했습니다.")
      break
    }
  }
  if (sent.length) {
    await io.reload()
    const { rows, ctx } = io.current()
    for (const group of sent) {
      const row = match(group, rows, ctx)
      if (row && group.items.every(item => productText(row, item.key) === item.value)) verified.add(group.id)
      else issues.push(group.items[0].account + " (" + group.id + ") · 저장 후 값이 확인되지 않았습니다.")
    }
  }
  return { verified, issues }
}
