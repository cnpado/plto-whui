import { cleanProduct, type Row } from "./shipment"
import { targets, type Entity } from "./dispatch-job"

// 로젠 사용자 양식의 "#온라인상품명 #옵션 - #주문수량 개# #추가구매옵션"만 처리한다.
// 전체 셀을 원래 주문으로 재현할 수 있을 때만 수량을 바꾼다.
function corrected(value: string, orders: Entity[]) {
  const products = new Map<string, { qty: number; count: number; code: string }>()
  for (const order of orders) {
    const { shop_sale_name: name, shop_opt_name: option, sale_cnt: qty } = order
    if (typeof name !== "string" || !name.trim() || (option != null && typeof option !== "string") ||
        order.shop_add_opt_name || order.add_opt_name || order.gift_dist_seq ||
        typeof qty !== "number" || !Number.isSafeInteger(qty) || qty < 1) return
    const prefix = name + " " + (option ?? "") + " - "
    if (prefix.includes(" 개#") || prefix.includes("\n")) return
    const code = JSON.stringify([order.shop_sale_no, name, option ?? ""])
    const prior = products.get(prefix)
    if (prior && (prior.qty !== qty || prior.code !== code)) return
    products.set(prefix, { qty, count: (prior?.count ?? 0) + 1, code })
  }
  const seen = new Map<string, number>()
  const parts = value.split(/(?<= 개# ),/)
  const output: string[] = []
  for (const [i, part] of parts.entries()) {
    const match = /^(.+ - )([1-9]\d*) 개# $/.exec(part)
    if (!match) return
    const prefix = match[1]
    const key = i === 0 && !products.has(prefix)
      ? [...products.keys()].find(k => cleanProduct(k) === prefix) ?? ""
      : prefix
    const product = products.get(key)
    if (!product) return
    const total = product.qty * product.count
    if (!Number.isSafeInteger(total)) return
    if (Number(match[2]) === total) {
      seen.set(key, (seen.get(key) ?? 0) + product.count)
      output.push(part)
    } else if (Number(match[2]) === product.qty) {
      seen.set(key, (seen.get(key) ?? 0) + 1)
      output.push(prefix + total + " 개# ")
    } else return
  }
  if ([...products].every(([key,p]) => seen.get(key) === p.count)) return value
  if (parts.length !== products.size || seen.size !== products.size) return
  return output.join(",")
}

export function logenQuantities(rows: Row[], orders: Entity[], selected: string[]) {
  const changes = new Map<Row,string>()
  const ids = new Set(selected)
  const fresh = targets(orders)
  const byBundle = new Map<string,Entity[]>()
  const sheet = new Set<string>()
  const multiple = new Set<string>()
  for (const row of rows) {
    if (sheet.has(row.묶음번호)) multiple.add(row.묶음번호)
    sheet.add(row.묶음번호)
  }
  if (sheet.size !== new Set(fresh.map(o => o.bundle)).size || ids.size !== selected.length || fresh.length !== ids.size ||
      fresh.some(o => !ids.has(o.id) || !sheet.has(o.bundle))) return { changes, skipped: rows.length }
  fresh.forEach(({bundle}, i) => {
    const list = byBundle.get(bundle) ?? []
    list.push(orders[i])
    byBundle.set(bundle, list)
  })
  let skipped = 0
  for (const row of rows) {
    const group = byBundle.get(row.묶음번호)
    if (!group || multiple.has(row.묶음번호)) { skipped++; continue }
    if (group.length === 1) continue
    if (group.some(o => /취소|반품|교환|삭제/.test(String(o.ord_status))) || row.추가구매옵션?.trim()) {
      skipped++
      continue
    }
    const result = corrected(row.온라인상품명, group)
    if (result === undefined) skipped++
    else if (result !== row.온라인상품명) changes.set(row, cleanProduct(result))
  }
  return { changes, skipped }
}
