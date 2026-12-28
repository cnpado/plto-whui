import type { ErpRow } from "./erp-grid"

export interface ProductBranch {
  id: string
  head: boolean
  last: boolean
  count: number
  selected: number
  summary: string
  attention: boolean
}

const productId = (r: ErpRow) => String(r.entity.sale_no ?? "").trim()
const master = (r: ErpRow) => r.entity.shop_cd === "Z000"

// 현재 페이지에서 상위 행이 하나로 확정된 상품만 묶는다. 원본 행과 선택 상태는 변경하지 않는다.
function productGroups(rows: ErpRow[]) {
  const buckets = new Map<string, ErpRow[]>()
  for (const row of rows) {
    const id = productId(row)
    if (!id || id === "0") continue
    if (!buckets.has(id)) buckets.set(id, [])
    buckets.get(id)!.push(row)
  }
  for (const [id, group] of buckets) {
    if (group.filter(master).length !== 1) buckets.delete(id)
  }
  return buckets
}

export function productSelection(rows: ErpRow[], targets: ErpRow[]) {
  const groups = productGroups(rows)
  const result = new Set(targets)
  for (const row of targets) {
    if (!master(row)) continue
    const group = groups.get(productId(row))
    if (group?.includes(row)) for (const child of group) result.add(child)
  }
  return [...result]
}

/** 이 행들이 속한 마스터상품. 이 페이지에서 마스터상품을 찾을 수 없는 행은 뺀다. */
export function selectionMasters(rows: ErpRow[], targets: ErpRow[]): ErpRow[] {
  const groups = productGroups(rows)
  const heads = targets.map(row => master(row) ? row : groups.get(productId(row))?.find(master))
  return [...new Set(heads.filter(row => !!row))]
}

/** 선택이 한 마스터상품과 그 하위 상품으로만 이뤄졌으면 그 마스터상품. 마스터가 빠졌거나 다른 상품이 섞이면 없다. */
export function selectedMaster(rows: ErpRow[]): ErpRow | undefined {
  const selected = rows.filter(r => r.isSelected)
  const heads = selected.filter(master)
  if (heads.length !== 1) return
  const group = new Set(productSelection(rows, heads))
  return selected.every(r => group.has(r)) ? heads[0] : undefined
}

export function productTree(rows: ErpRow[], word: string, field: string, exact: boolean) {
  const buckets = productGroups(rows)
  const needle = word.toLowerCase()
  const fields = !field || field === "all"
    ? ["shop_sale_name", "shop_sale_no", "c_sale_cd", "sale_no", "sku_cd", "brand", "model_name", "prod_name"]
    : field.split(",").map(k => k.trim())
  const hit = (r: ErpRow) => fields.some(k => {
    const text = String(r.entity[k] ?? "").toLowerCase()
    return exact ? text === needle : text.includes(needle)
  })
  const branches = new Map<string, ProductBranch>()
  const ordered: ErpRow[] = []
  const ids: string[] = []
  const alternate = new Set<string>()
  let stripe = false
  for (const row of rows) {
    if (branches.has(row.uid)) continue
    const shaded = stripe
    stripe = !stripe
    if (shaded) alternate.add(row.uid)
    const id = productId(row)
    const group = buckets.get(id)
    const head = group?.find(master)
    if (!group || !head) {
      ordered.push(row)
      continue
    }
    const children = group.filter(r => !master(r))
    if (shaded) for (const member of group) alternate.add(member.uid)
    if (needle) children.sort((a,b) => Number(hit(b)) - Number(hit(a)))
    const counts = new Map<string, number>()
    for (const child of children) {
      const label = String(child.entity.sale_status || "상태 미표시")
      counts.set(label, (counts.get(label) ?? 0) + 1)
    }
    const summary = [...counts].map(([label,n]) => label + " " + n).join(" · ")
    const common = { id, count: children.length, selected: 0, summary, alternate: ids.length % 2 === 1,
      attention: [...counts.keys()].some(s => /오류|실패|품절|대기/.test(s)) }
    if (children.length) ids.push(id)
    branches.set(head.uid, { ...common, head: true, last: false, get selected() { return children.filter(r => r.isSelected).length } })
    children.forEach((child,i) => branches.set(child.uid, { ...common, head: false, last: i === children.length - 1 }))
    ordered.push(head, ...children)
  }
  return { ids, branches, ordered, alternate }
}

export function visibleProducts(tree: ReturnType<typeof productTree>, collapsed: Set<string>) {
  return tree.ordered.filter(row => {
    const branch = tree.branches.get(row.uid)
    return !branch || branch.head || !collapsed.has(branch.id)
  })
}
