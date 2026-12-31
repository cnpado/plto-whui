import { bundleKey } from "@/lib/order-bundle"

export const fields = {
  corp:"법인", product:"쇼핑몰상품명", shop_opt_name:"옵션명", shop_add_opt_name:"추가옵션",
  shop_name:"쇼핑몰", shop_id:"쇼핑몰 계정", depot_name:"배송처", ord_status:"주문상태",
  carr_name:"택배사", invoice_no:"운송장번호", ship_ser_name:"배송속성", c_sale_cd:"판매자관리코드",
  shop_sale_no:"쇼핑몰상품번호", shop_ord_no:"주문번호", bundle_no:"묶음번호",
  supp_name:"매입처", stock_cd:"재고관리코드",
}
export const operators = {
  include:"포함", exclude:"제외", equal:"일치", unequal:"불일치", empty:"값 없음", present:"값 있음",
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
  /** 조건에 맞는 주문과 같은 묶음(합포장)의 나머지 주문도 넣는다. 정하지 않은 탭은 넣는다. */
  bundle?: boolean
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

/**
 * 주문마다 들어갈 탭을 정한다. joined는 조건에는 맞지 않지만 합포장이라 함께 들어간 탭이다.
 * mixed는 한 묶음의 주문들이 서로 다른 탭에 놓인 경우다. 묶음 전체가 같은 여러 탭에 들면 중복이지 mixed가 아니다.
 */
export function classify<T extends DispatchRow>(rows: T[], templates: Template[]) {
  const rules = templates.map(t => ({ template:t, tests:conditionsOf(t).map(predicate) }))
  const bundles = new Map<string, number[]>()
  rows.forEach((row,i) => {
    const id = bundleKey(row.bundle)
    if (id) bundles.set(id, [...bundles.get(id) ?? [],i])
  })
  const found = rows.map(() => new Set<string>())
  const joined = rows.map(() => new Set<string>())
  function place(mode: "normal" | "rest") {
    const free = found.map(ids => !ids.size)
    for (const { template:t, tests } of rules) {
      if ((t.mode === "rest") !== (mode === "rest")) continue
      const direct = rows.flatMap((row,i) => tests.every(test => test(row)) &&
        (mode === "normal" || (free[i] && row.product.trim())) ? [i] : [])
      for (const i of direct) found[i].add(t.id)
      if (t.bundle === false) continue
      for (const i of direct) for (const mate of bundles.get(bundleKey(rows[i].bundle)) ?? []) {
        // 나머지 탭은 묶음이라도 다른 탭에 들어간 주문을 데려오지 않는다.
        if (found[mate].has(t.id) || (mode === "rest" && !free[mate])) continue
        found[mate].add(t.id)
        joined[mate].add(t.id)
      }
    }
  }
  place("normal")
  place("rest")
  const counts = new Map(templates.map(t => [t.id, found.filter(ids => ids.has(t.id)).length]))
  const placed = found.map(ids => templates.filter(t => ids.has(t.id)))
  const mixed = new Set<string>()
  for (const [bundle, members] of bundles)
    if (new Set(members.map(i => placed[i].map(t => t.id).join("|"))).size > 1) mixed.add(bundle)
  const items = rows.map((row,i) => ({ row, matches:placed[i], joined:joined[i], mixed:mixed.has(bundleKey(row.bundle)) }))
  return { items, counts }
}

/** 같은 조회 안에서만 보관한다. 한 주문이 여러 탭에 걸쳐도 탭마다 별개로 선택한다. */
export type DispatchPicks = ReadonlyMap<string, ReadonlySet<string>>

/** 스크롤·페이지와 상관없이 현재 탭과 상태 조건에 들어오는 행만 작업 표에 넘긴다. */
export function dispatchScope(picks: DispatchPicks, tab: string, rows: readonly { id: string }[]) {
  const saved = picks.get(tab)
  const selected = rows.filter(r => saved?.has(r.id)).map(r => r.id)
  return { selected, excluded: (saved?.size ?? 0) - selected.length }
}

/** 방금까지 보던 조건의 체크만 교체한다. 다른 상태에서 한 선택은 그대로 둔다. */
export function rememberDispatch(picks: DispatchPicks, tab: string, rows: readonly { id: string }[], checked: readonly string[]): DispatchPicks {
  const next = new Map(picks)
  const selected = new Set(picks.get(tab))
  const found = new Set(checked)
  for (const row of rows) {
    if (found.has(row.id)) selected.add(row.id)
    else selected.delete(row.id)
  }
  if (selected.size) next.set(tab, selected)
  else next.delete(tab)
  return next
}

/** 처리 결과·저장 결과에서 사라졌거나 묶음 또는 상태가 바뀐 주문은 모든 탭의 기억에서 제외한다. */
export function validDispatchPicks(picks: DispatchPicks, before: DispatchRow[], after: DispatchRow[]): DispatchPicks {
  const old = new Map(before.map(r => [r.id, r]))
  const valid = new Set(after.filter(r => {
    const prev = old.get(r.id)
    return prev && prev.bundle === r.bundle && prev.entity?.ord_status === r.entity?.ord_status
  }).map(r => r.id))
  const next = new Map<string, Set<string>>()
  for (const [tab, ids] of picks) {
    const kept = new Set([...ids].filter(id => valid.has(id)))
    if (kept.size) next.set(tab, kept)
  }
  return next
}
