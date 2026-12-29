/*
 * 가격 일괄 조정의 대상 조회와 저장.
 * 옥션·지마켓 상품은 「쇼핑몰 상품(단일)」에만 있어 지금 표의 행만으로는 모을 수 없다(2026-12-29 확인).
 * 그래서 표와 따로 플토의 같은 목록 조회로 일반·단일 상품을 함께 받는다. 조회의 length와 recordsFiltered는 마스터상품 수다.
 * 저장은 표에서 고친 판매가와 같은 경로(product-edits)로 한 상품씩 고정 금액을 보내고 다시 조회해 확인한다.
 */
import { changeProduct, editableProduct, productId, saveProducts, type ProductContext, type ProductDrafts } from "./product-edits"

type Entity = Record<string, unknown>

/** 고른 행. 마스터상품(masters)은 하위 쇼핑몰 상품 전체, 쇼핑몰 상품(items)은 그 상품만 대상이다. 값은 sale_no와 ol_shop_no. */
export interface PriceSelection { masters: number[]; items: { product: number; id: string }[] }
/** 창 안에서 상품 찾기. 분류는 하위까지 넣은 번호이고 비우면 전체다. */
export interface PriceSearch { word: string; categories: number[]; start: number }
/** next: 이어서 찾을 위치. 더 없으면 null. total은 조건에 맞는 마스터상품 수. */
export interface PriceFound { products: PriceProduct[]; total: number; next: number | null }

export interface PriceProduct {
  id: string
  /** 같은 마스터상품의 쇼핑몰 상품을 묶는 번호와 이름, 판매자관리코드 */
  product: number
  title: string
  masterCode: string
  name: string
  code: string
  shopCode: string
  shop: string
  account: string
  status: string
  price: number
  entity: Entity
}
/** rejected: 플토가 저장을 거절해 전송을 멈추게 한 상품. 뒤의 상품은 보내지 않았다. */
export interface PriceReport { verified: Set<string>; issues: string[]; rejected?: string }
export interface PriceIO {
  /** 권한과 계정을 다시 확인한다. 쓸 수 없으면 null. */
  context: () => ProductContext | null
  list: (query: Entity) => Promise<unknown>
  send: (payload: Entity) => Promise<void>
  /** 플토의 연속 요청 제한에 걸리지 않게 두는 간격 */
  wait: () => Promise<void>
}

const PAGE = 200
/** 분류를 고르지 않고 찾을 때 한 번에 보일 마스터상품 수 */
const BROWSE = 50
const CHUNK = 100
const isMaster = (e: Entity) => e.shop_cd === "Z000"

export function priceSelection(selected: Entity[]): PriceSelection {
  const rows = selected.filter(e => Number.isSafeInteger(e.sale_no) && Number(e.sale_no) > 0)
  const masters = new Set(rows.filter(isMaster).map(e => Number(e.sale_no)))
  return {
    masters: [...masters],
    items: rows.filter(e => !isMaster(e) && !masters.has(Number(e.sale_no)))
      .map(e => ({ product: Number(e.sale_no), id: String(e.ol_shop_no) })),
  }
}

function priceQuery(filter: Entity, start: number, now = new Date()): Entity {
  const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-")
  return {
    start, length: PAGE, orderby: "shop_sale_name asc", date_type: "wdate", sdate: "2000-01-01", edate: day,
    search_key: "all", search_type: "partial", search_word: "", multi_type: "", multi_search_word: "", multi_shop_id: "",
    onlyNormal: false, std_ol_type: "", wid: "", sale_status: "", ...filter,
  }
}

async function listPage(io: PriceIO, filter: Entity, start: number) {
  const data = await io.list(priceQuery(filter, start)) as { results?: unknown; recordsFiltered?: unknown } | null
  const total = Number(data?.recordsFiltered)
  if (!Array.isArray(data?.results) || !Number.isSafeInteger(total) || total < 0) throw new Error("상품 조회 결과를 확인할 수 없습니다.")
  return { rows: data.results as Entity[], total }
}

/** 조건에 맞는 상품을 끝까지 받는다. 도중에 목록이 달라져 빠지거나 겹치면 일부만 쓰지 않고 실패한다. */
async function listAll(io: PriceIO, filter: Entity): Promise<Entity[]> {
  const rows: Entity[] = []
  const masters = new Set<unknown>()
  for (let start = 0, total = 1; start < total; start += PAGE) {
    if (start) await io.wait()
    const page = await listPage(io, filter, start)
    total = page.total
    for (const e of page.rows) if (isMaster(e)) masters.add(e.sale_no)
    rows.push(...page.rows)
    if (start + PAGE >= total && masters.size !== total) throw new Error("조회하는 동안 상품 목록이 바뀌었습니다. 다시 시도해 주세요.")
  }
  if (new Set(rows.map(e => e.ol_shop_no)).size !== rows.length) throw new Error("조회하는 동안 상품 목록이 바뀌었습니다. 다시 시도해 주세요.")
  return rows
}

async function listProducts(io: PriceIO, products: number[]): Promise<Entity[]> {
  const rows: Entity[] = []
  for (let i = 0; i < products.length; i += CHUNK) {
    if (i) await io.wait()
    const wanted = new Set(products.slice(i, i + CHUNK))
    const found = await listAll(io, { multi_type: "sale_no", multi_search_word: [...wanted].join("\n") })
    // 플토가 이 조건을 무시하면 전체 상품이 온다. 대상이 넓어지지 않게 막는다.
    if (found.some(e => !wanted.has(Number(e.sale_no)))) throw new Error("고른 상품만 조회할 수 없습니다.")
    rows.push(...found)
  }
  return rows
}

/** 일반·단일 상품을 함께 다루므로 상품마다 저장 구분을 정한다. */
const contextFor = (ctx: ProductContext, single: boolean): ProductContext => ({ ...ctx, tab: single ? 1 : 0, single, global: false, sku: false })

function requireContext(io: PriceIO, account?: string) {
  const ctx = io.context()
  if (!ctx || ctx.sku || ctx.prices === false || (account && ctx.account !== account)) throw new Error("현재 계정과 가격 수정 권한을 확인할 수 없습니다.")
  return ctx
}

/** 가격을 고칠 수 있는 쇼핑몰 상품. 마스터상품, 원화가 아니거나 가격이 0원인 상품은 뺀다. */
function priceProducts(rows: Entity[], ctx: ProductContext): PriceProduct[] {
  const masters = new Map(rows.filter(isMaster).map(e => [e.sale_no, e]))
  return rows.filter(e => !isMaster(e) && Number.isSafeInteger(e.sale_price) && Number(e.sale_price) > 0 &&
    editableProduct(e, contextFor(ctx, Number(e.std_ol_yn) === 1), "sale_price"))
    .map(e => {
      const head = masters.get(e.sale_no) ?? e
      return {
        id: String(e.ol_shop_no), product: Number(e.sale_no), title: String(head.shop_sale_name ?? ""), masterCode: String(head.c_sale_cd ?? ""),
        name: String(e.shop_sale_name ?? ""), code: String(e.shop_sale_no || e.c_sale_cd || e.ol_shop_no),
        shopCode: String(e.shop_cd), shop: String(e.shop_name || e.shop_cd), account: String(e.shop_id),
        status: String(e.sale_status ?? ""), price: Number(e.sale_price), entity: e,
      }
    })
}

/** 표에서 고른 상품 */
export async function loadPriceProducts(io: PriceIO, { masters, items }: PriceSelection): Promise<PriceProduct[]> {
  const { account } = requireContext(io)
  const heads = new Set(masters), ids = new Set(items.map(i => i.id))
  const rows = await listProducts(io, [...new Set([...masters, ...items.map(i => i.product)])])
  return priceProducts(rows, requireContext(io, account)).filter(p => heads.has(p.product) || ids.has(p.id))
}

/** 상품명이나 코드, 분류로 찾는다. 분류를 고르면 「모두 선택」이 분류 전체를 뜻하도록 끝까지 받는다. */
export async function findPriceProducts(io: PriceIO, { word, categories, start }: PriceSearch): Promise<PriceFound> {
  const { account } = requireContext(io)
  const filter: Entity = { search_word: word.trim() }
  if (categories.length) {
    const rows = await listAll(io, { ...filter, ol_cate_no: categories })
    return { products: priceProducts(rows, requireContext(io, account)), total: rows.filter(isMaster).length, next: null }
  }
  const { rows, total } = await listPage(io, { ...filter, length: BROWSE }, start)
  return { products: priceProducts(rows, requireContext(io, account)), total, next: start + BROWSE < total ? start + BROWSE : null }
}

/** 보여 준 원래 가격 그대로인 상품만 새 가격으로 저장한다. 전송이 실패하거나 멈추면 남은 상품은 보내지 않는다. */
export async function savePriceProducts(
  io: PriceIO, items: { product: PriceProduct; price: number }[],
  { signal, onProgress }: { signal: AbortSignal; onProgress: (sent: number) => void },
): Promise<PriceReport> {
  const verified = new Set<string>()
  const issues: string[] = []
  const { account } = requireContext(io)
  let sent = 0
  let halted = false
  let rejected: string | undefined
  for (const single of [true, false]) {
    if (halted || signal.aborted) break
    const ctx = () => contextFor(requireContext(io, account), single)
    let drafts: ProductDrafts = new Map()
    const products = new Set<number>()
    for (const { product, price } of items) {
      const e = product.entity
      if ((Number(e.std_ol_yn) === 1) !== single) continue
      drafts = changeProduct(drafts, e, ctx(), "sale_price", String(price))
      if (drafts.has(productId(e, ctx()) + ":sale_price")) products.add(Number(e.sale_no))
    }
    if (!drafts.size) continue
    let rows: Entity[] = []
    try {
      const report = await saveProducts(drafts, {
        reload: async () => { rows = await listProducts(io, [...products]) },
        current: () => ({ rows, ctx: ctx() }),
        send: async payload => {
          try {
            if (sent) await io.wait()
            if (signal.aborted) throw new Error("저장을 멈췄습니다.")
            requireContext(io, account)
            try { await io.send(payload) } catch (error) {
              rejected = String((payload.ol_product_list as Entity[])[0].ol_shop_no)
              throw error
            }
            onProgress(++sent)
          } catch (error) {
            halted = true
            throw error
          }
        },
      })
      for (const id of report.verified) verified.add(id)
      issues.push(...report.issues)
    } catch (error) {
      halted = true
      issues.push((error instanceof Error ? error.message : "저장 결과를 확인할 수 없습니다.") +
        (sent ? " 이미 보낸 상품이 있으니 현재 판매가를 확인하세요." : ""))
    }
  }
  return { verified, issues, rejected }
}
