import { formatProductField, priceWarning, validateField } from "../src/bridge/product-fields.ts"
export { fields, validateField } from "../src/bridge/product-fields.ts"

export function edit(drafts, row, key, text) {
  const error = validateField(key, text)
  if (error) throw new Error(error)
  const value = formatProductField(key, text)
  const id = row.entity.ol_shop_no + ":" + key
  const original = drafts.get(id)?.original ?? row.entity[key]
  const next = new Map(drafts)
  if (original === value) next.delete(id)
  else next.set(id, { rowId: row.entity.ol_shop_no, key, original, value })
  return next
}

export function review(rows, drafts) {
  const byId = new Map(rows.map(row => [row.entity.ol_shop_no, row.entity]))
  const groups = new Map()
  for (const item of drafts.values()) {
    const { rowId, key, original, value } = item
    const entity = byId.get(rowId)
    if (!entity || entity[key] !== original || validateField(key, value)) throw new Error("상품이 갱신되었습니다. 변경 내용을 확인하고 다시 입력하세요.")
    if (!groups.has(rowId)) groups.set(rowId, {
      entity, changes: [], pending: ["판매중", "종료대기"].includes(entity.sale_status),
    })
    const warning = priceWarning(key, original, value)
    groups.get(rowId).changes.push({ ...item, warning })
  }
  return [...groups.values()]
}

export function saveDemo(rows, drafts) {
  const changes = review(rows, drafts)
  for (const { entity, changes: items, pending } of changes) {
    for (const { key, value } of items) entity[key] = value
    if (pending) entity.sale_status = "수정대기"
  }
  return changes.length
}
