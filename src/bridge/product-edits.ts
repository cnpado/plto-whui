import type { ErpRow } from "./erp-grid"
import type { CellDraft } from "@/lib/editor"
import { amount, fields, formatProductField, skuFields, textField, validateField } from "./product-fields"

type Entity = Record<string, unknown>
export type ProductContext = {
  account: string; tab: number; stock: unknown
  sku?: boolean; single?: boolean; global?: boolean; prices?: boolean
}
export type ProductChange = {
  id: string; identity: string; key: string; original: string; value: string
  name: string; account: string; code: string; status: string
}
export type ProductDrafts = Map<string, ProductChange>
export type ProductGroup = { id: string; items: ProductChange[] }
export type SaveReport = { verified: Set<string>; issues: string[] }

export function productId(e: Entity, ctx: ProductContext) {
  return String(ctx.sku ? e.prod_no : e.ol_shop_no)
}

export function identity(e: Entity, ctx: ProductContext) {
  // 그룹 번호나 판매자관리코드만으로는 다른 쇼핑몰을 구분할 수 없다.
  if (ctx.sku) return JSON.stringify(["sku", ctx.account, ctx.tab, e.sol_no, e.prod_no, e.depot_no, e.sku_cd])
  return JSON.stringify(["online", ctx.account, ctx.tab, !!ctx.single, !!ctx.global, e.curr_cd, e.sol_no, e.sale_no, e.ol_shop_no, e.shop_cd, e.shop_id, e.shop_sale_no])
}

export function editableProduct(e: Entity, ctx: ProductContext, key: string) {
  if (!(key in e) || !fields.has(key) || String(e.sol_no) !== ctx.account.split(":")[0]) return false
  if (!textField(key) && ctx.prices === false) return false
  if (ctx.sku) return skuFields.has(key) && e.curr_cd === "KRW" && !!e.sku_cd &&
    Number.isSafeInteger(e.prod_no) && Number(e.prod_no) > 0 && Number.isSafeInteger(e.depot_no)
  if (key === "prod_name" || key === "brand" || (ctx.global && key !== "shop_sale_name")) return false
  // 단일 탭에서도 마스터 행에는 단일상품 표시가 없다.
  const masterWithoutType = e.shop_cd === "Z000" && e.std_ol_yn == null
  if (!masterWithoutType && Number(e.std_ol_yn ?? 0) !== Number(!!ctx.single)) return false
  return [e.sol_no, e.sale_no, e.ol_shop_no].every(n => Number.isSafeInteger(n) && Number(n) > 0) &&
    (ctx.global || e.curr_cd === "KRW") && typeof e.shop_cd === "string" && !!e.shop_cd &&
    (e.shop_cd === "Z000" || (typeof e.shop_id === "string" && !!e.shop_id))
}

export function productText(e: Entity, key: string) {
  const raw = String(e[key] ?? "")
  if (!raw || textField(key) || validateField(key, raw)) return raw
  return formatProductField(key, raw)
}

export function changeProduct(drafts: ProductDrafts, e: Entity, ctx: ProductContext, key: string, text: string) {
  if (!editableProduct(e, ctx, key) || validateField(key, text)) return drafts
  const id = productId(e, ctx)
  const cell = id + ":" + key
  const next = new Map(drafts)
  const original = drafts.get(cell)?.original ?? productText(e, key)
  const value = formatProductField(key, text)
  const master = e.shop_cd === "Z000"
  if (original === value) next.delete(cell)
  else next.set(cell, {
    id, key, value, original, identity: drafts.get(cell)?.identity ?? identity(e, ctx),
    name: String(ctx.sku ? e.prod_name : e.shop_sale_name), status: String(e.sale_status ?? ""),
    account: ctx.sku ? "SKU상품" : master ? "마스터 상품" : String(e.shop_name || e.shop_cd) + " · " + String(e.shop_id),
    code: ctx.sku ? String(e.sku_cd) : String(e.shop_sale_no || e.c_sale_cd || e.ol_shop_no),
  })
  return next
}

/** 상품 식별자, 권한, 원본과 편집 시점이 일치할 때만 표에 초안을 제공한다. */
export function productCell(row: ErpRow, key: string, ctx: ProductContext | null | undefined,
  drafts: ProductDrafts, pending: ReadonlySet<string> | undefined, change: (update: (prev: ProductDrafts) => ProductDrafts) => void): CellDraft | null {
  const e = row.entity
  if (!ctx || !editableProduct(e, ctx, key)) return null
  const id = productId(e, ctx)
  if (pending?.has(id)) return null
  const item = drafts.get(id + ":" + key)
  const original = productText(e, key)
  if (item && (item.identity !== identity(e, ctx) || original !== item.original)) return null
  return {
    original, value: item?.value ?? original,
    validate: text => validateField(key, text),
    commit: text => change(prev => changeProduct(prev, e, ctx, key, text)),
  }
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
  const found = rows.filter(e => productId(e, ctx) === group.id)
  const row = found[0]
  if (found.length !== 1 || !group.items.length ||
      group.items.some(item => !editableProduct(row, ctx, item.key) || item.identity !== identity(row, ctx))) return null
  return row
}

/** ERP 정보 일괄 수정과 같은 고정 금액 모드. 선택 목록은 읽지 않고 한 행만 보낸다. */
export function productPayload(group: ProductGroup, rows: Entity[], ctx: ProductContext): Entity {
  const e = match(group, rows, ctx)
  if (!e) throw new Error("현재 목록에서 동일한 상품을 확인할 수 없습니다.")
  for (const item of group.items) {
    if (validateField(item.key, item.value)) throw new Error("입력값을 확인하세요.")
    if (productText(e, item.key) !== item.original || String(e.sale_status ?? "") !== item.status ||
        String(ctx.sku ? e.prod_name : e.shop_sale_name) !== item.name) throw new Error("편집 후 상품 정보가 변경되었습니다.")
  }
  if (ctx.sku) return {
    prod_nos: [e.prod_no],
    change_data: Object.fromEntries(group.items.map(({ key, value }) => [key, textField(key) ? value : amount(value)])),
    prod_online_set_yn: false,
    same_depot_no_check_list: [{ prod_no: e.prod_no, depot_no: e.depot_no }],
  }
  const target: Entity = {}
  for (const k of ["ol_shop_no","pa_shop_cd","shop_cd","shop_id","sale_no","sale_price","ebay_shop_mas_no"])
    target[k] = e[k]
  for (const k of ["supply_price","cost_price","street_price"]) target[k] = e[k] || ""
  const updates: Entity[] = []
  target.update_price = updates
  const data: Entity = {
    ol_product_list: [target], std_ol_yn: !!ctx.single, is_master_prod: ctx.tab === 3,
    is_global_prod: !!ctx.global, sol_stock: ctx.stock,
  }
  for (const item of group.items) {
    const { key, value } = item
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
  send: (payload: Entity, id: string) => Promise<void>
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
      await io.send(payload, group.id)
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

export type SheetReport = SaveReport & { pending: Set<string> }
const messageOf = (error: unknown) => error instanceof Error ? error.message : "상품 정보를 확인하지 못했습니다."

/** 표에서 실제 요청이 시작된 행을 따로 남긴다. 통신이 끊겨도 전송 전의 행과 구분한다. */
export async function saveSheetProducts(drafts: ProductDrafts, io: ProductIO): Promise<SheetReport> {
  const pending = new Set<string>()
  try {
    const report = await saveProducts(drafts, {
      ...io, send(payload, id) {
        pending.add(id)
        return io.send(payload, id)
      },
    })
    for (const id of report.verified) pending.delete(id)
    return { ...report, pending }
  } catch (error) {
    const reason = pending.size ? "저장 결과를 확인하지 못했습니다." : "저장 전에 중단했습니다."
    return { pending, verified: new Set(), issues: [reason + " " + messageOf(error)] }
  }
}

/** 저장 결과 확인은 조회만 한다. 다른 페이지·계정의 행으로 이전 요청을 확인하지 않는다. */
export async function checkSheetProducts(drafts: ProductDrafts, ids: ReadonlySet<string>, io: Pick<ProductIO, "current" | "reload">): Promise<SheetReport> {
  const pending = new Set(ids)
  const verified = new Set<string>()
  const issues: string[] = []
  try {
    await io.reload()
    const { rows, ctx } = io.current()
    for (const group of productGroups(drafts)) {
      if (!ids.has(group.id)) continue
      const row = match(group, rows, ctx)
      const label = group.items[0].account + " (" + group.id + ")"
      if (!row) {
        issues.push(label + " · 해당 상품이 있는 목록에서 다시 확인하세요.")
        continue
      }
      pending.delete(group.id)
      if (group.items.every(item => productText(row, item.key) === item.value)) verified.add(group.id)
      else issues.push(label + " · 현재 값과 입력한 값이 다릅니다. 초안을 검토하세요.")
    }
  } catch (error) {
    issues.push("상품 목록을 다시 불러오지 못했습니다. " + messageOf(error))
  }
  return { pending, verified, issues }
}
