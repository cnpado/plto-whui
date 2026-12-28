export const fields = {
  corp:"법인", product:"쇼핑몰상품명", shop_opt_name:"옵션명", shop_add_opt_name:"추가옵션",
  shop_name:"쇼핑몰", shop_id:"쇼핑몰 계정", depot_name:"배송처", ord_status:"주문상태",
  carr_name:"택배사", invoice_no:"운송장번호", ship_ser_name:"배송속성", c_sale_cd:"판매자관리코드",
  shop_sale_no:"쇼핑몰상품번호", shop_ord_no:"주문번호", bundle_no:"묶음번호",
  supp_name:"매입처", stock_cd:"재고관리코드",
}
export const operators = {
  include:"하나라도 포함", exclude:"모두 제외", equal:"일치", unequal:"불일치", empty:"값 없음", present:"값 있음",
}
export type Field = keyof typeof fields
export type Condition = { field:Field; op:keyof typeof operators; values:string[] }
export type Template = {
  id: string
  name: string
  corps: string[]
  phrases: string[]
  mode: "include" | "exclude" | "rest"
  conditions?: Condition[]
}
export type DispatchRow = {
  id: string; bundle: string; corp: string; product: string
  entity?: Record<string, unknown>
}

export type Settings = { templates: Template[]; tab: string }
/** 저장한 출고 탭. 그룹을 쓰던 때의 설정(previous)만 있으면 마지막으로 보던 그룹의 탭을 이어받는다. */
export function readSettings(saved: string | null, previous: string | null): Settings {
  const parse = (text: string | null) => {
    try { return JSON.parse(text || "null") } catch { return null }
  }
  const value = parse(saved)
  if (Array.isArray(value?.templates)) return { templates: value.templates, tab: String(value.tab ?? "") }
  const old = parse(previous)
  const groups: { id: string; templates: Template[] }[] = Array.isArray(old?.groups) ? old.groups : []
  const group = groups.find(g => g.id === old.group) ?? groups[0]
  return Array.isArray(group?.templates) ? { templates: group.templates, tab: String(old.tab ?? "") } : { templates: [], tab: "" }
}

export function splitValues(value: string) {
  return [...new Set(value.split(/[,\n]/).map(v => v.trim()).filter(Boolean))]
}
const normalize = (v: string) => v.normalize("NFKC").toLowerCase().trim()

export function conditionsOf(t: Template): Condition[] {
  if (t.conditions) return t.conditions
  const rules: Condition[] = []
  if (t.corps.length) rules.push({field:"corp",op:"equal",values:t.corps})
  if (t.phrases.length && t.mode !== "rest") rules.push({field:"product",op:t.mode,values:t.phrases})
  return rules
}

export function valueOf(row: DispatchRow, key: Field) {
  if (key === "corp" || key === "product") return row[key]
  if (key === "bundle_no") return row.bundle
  return String(row.entity?.[key] ?? "").trim()
}

function predicate({ field, op, values }: Condition) {
  const words = values.map(normalize).filter(Boolean)
  return (row: DispatchRow) => {
    const value = normalize(valueOf(row,field))
    if (op === "empty") return !value
    if (op === "present") return !!value
    if (!value || !words.length) return false
    const found = op === "equal" || op === "unequal" ? words.includes(value) : words.some(w => value.includes(w))
    return op === "exclude" || op === "unequal" ? !found : found
  }
}

export function classify<T extends DispatchRow>(rows: T[], templates: Template[]) {
  const rules = templates.map(t => ({ template:t, tests:conditionsOf(t).map(predicate) }))
  const counts = new Map(templates.map(t => [t.id, 0]))
  const bundles = new Map<string, Set<string>>()
  const results = rows.map(row => {
    const candidates = rules.filter(r => r.tests.every(test => test(row))).map(r => r.template)
    let matches = candidates.filter(t => t.mode !== "rest")
    if (row.product.trim() && !matches.length) matches = candidates.filter(t => t.mode === "rest")
    for (const t of matches) counts.set(t.id, counts.get(t.id)! + 1)
    if (row.bundle) {
      const ids = bundles.get(row.bundle) ?? new Set<string>()
      if (!matches.length) ids.add("")
      for (const t of matches) ids.add(t.id)
      bundles.set(row.bundle, ids)
    }
    return { row, matches }
  })
  const seen = new Set<string>()
  const resultsPerBundle = new Set<string>()
  for (const { bundle } of rows) {
    if (bundle && seen.has(bundle)) resultsPerBundle.add(bundle)
    seen.add(bundle)
  }
  const items = results.map(item => ({ ...item, mixed: (bundles.get(item.row.bundle)?.size ?? 0) > 1 &&
    resultsPerBundle.has(item.row.bundle) }))
  return { items, counts }
}
