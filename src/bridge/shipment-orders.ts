import { injector, workTabKey } from "./erp-shell"
import { nickOf, parseNick } from "@/lib/corp"
import type { ErpRow } from "./erp-grid"

export function bundleQuery(bundles:string[]) {
  if (!bundles.length || !bundles.every(o => /^\d{16}$/.test(o))) throw Error("묶음번호를 확인하세요.")
  return {
    page:"integrated", shopType:"domestic", status:["__ALL__"], date_type:"wdate", sdate:"", edate:"",
    selectDate:"ALL", multi_type:"bundle_no", multi_search_word:[...new Set(bundles)].join("\n"),
    orderby:[{key:"wdate",sort:"desc"},{key:"ord_time",sort:"desc"}],
  }
}

type Page = { recordsTotalCount: number; results: Record<string, unknown>[]
  results_prod?: Record<string, unknown>[]; suspiciousOrders?: {uniq:unknown}[] }

// ERP 열 함수가 참조하는 prodList는 원래 표의 한 페이지에만 존재한다.
function productFields(row: Record<string,unknown>, products: Record<string,unknown>[] = []) {
  const first = products[0]
  if (!first) return {}
  const main = row.set_no ? products.find(p => p.prod_no === row.main_prod_no) : first
  const more = products.length > 1 ? " 외 " + (products.length - 1) + "건" : ""
  const name = String(first.prod_name ?? "")
  return {
    sku_cd: row.set_no ? row.set_cd : String(first.sku_cd ?? "") + more,
    prod_name: row.set_no ? row.set_name : name + more,
    "prod_name,attri": row.set_no ? row.set_name : name + (first.attri ? "_" + String(first.attri).replaceAll("_",",") : "") + more,
    attri: products.map(p => p.attri).filter(Boolean).join(","),
    supp_name: products.filter(p => p.supp_no).map(p => p.supp_name).filter(Boolean).join(", "),
    stock_cd: main?.stock_cd, model: main?.model,
  }
}

export async function dispatchOrders(account: string, query: Record<string, unknown>, signal: AbortSignal) {
  const model = injector().get("shipmentModel")
  const rows: ({id:string;bundle:string;corp:string;product:string; entity: ErpRow["entity"] })[] = []
  const seen = new Set<string>()
  let total: number | undefined
  do {
    if (rows.length) await new Promise(resolve => setTimeout(resolve, 450))
    signal.throwIfAborted()
    if (account !== workTabKey()) throw Error("계정이 변경되었습니다.")
    const params = {
      ...query, start: rows.length, length: 500, bundle_yn: 0,
      delay_ship: String(query.delay_ship ?? ""),
    }
    const page = await new Promise<Page>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("주문 조회 시간이 초과되었습니다.")), 20000)
      model.list(params, (state: string, data: Page) => {
        clearTimeout(timer)
        if (state !== "success" || !Array.isArray(data?.results) || !Number.isSafeInteger(data.recordsTotalCount))
          reject(Error("주문을 조회하지 못했습니다. 조회 기간과 권한을 확인하세요."))
        else resolve(data)
      })
    })
    signal.throwIfAborted()
    const changed = Error("조회 중 주문 목록이 바뀌었습니다. 다시 조회하세요.")
    if (account !== workTabKey() || (total !== undefined && page.recordsTotalCount !== total)) throw changed
    total = page.recordsTotalCount
    if (!page.results.length && total || rows.length + page.results.length > total) throw changed
    const products = new Map<string, Record<string, unknown>[]>()
    for (const p of page.results_prod ?? []) {
      if (Number(p.add_opt_yn)) continue
      const id = String(p.uniq)
      const list = products.get(id) ?? []
      list.push(p)
      products.set(id,list)
    }
    const suspicious = new Set(page.suspiciousOrders?.map(r => String(r.uniq)))
    for (const r of page.results) {
      const id = String(r.uniq ?? "")
      if (!id || seen.has(id)) throw changed
      seen.add(id)
      rows.push({
        entity: {...r, ...productFields(r,products.get(id)), dispatch_suspicious:suspicious.has(id)},
        id, bundle: String(r.bundle_no || ""), corp: parseNick(nickOf(r)).corp ?? "",
        product: String(r.shop_sale_name ?? "").trim(),
      })
    }
  } while (rows.length < total)
  return rows
}
