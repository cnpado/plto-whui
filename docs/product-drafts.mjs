// 가상 행의 개별 식별자로만 초안을 관리한다. 체크박스와 상품 그룹은 수정 범위를 결정하지 않는다.
export const fields = new Map([
  ["shop_sale_name", "상품명"], ["sale_price", "판매가"], ["cost_price", "원가"],
  ["supply_price", "공급가"], ["street_price", "시중가"],
])
const amount = text => Number(text.replaceAll(",", ""))
export function validateField(key, text) {
  if (!fields.has(key)) return "수정할 수 없는 항목입니다."
  const value = text.trim()
  if (key === "shop_sale_name") {
    if (!value) return "상품명을 입력하세요."
    if ([...value].length > 100) return "상품명은 100자까지 입력할 수 있습니다."
    if (/[|#\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(value)) return "|, #, 이모지는 사용할 수 없습니다."
  } else if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value) || !Number.isSafeInteger(amount(value))) {
    return "원 단위의 정수를 입력하세요."
  }
  return null
}

export function edit(drafts, row, key, text) {
  const error = validateField(key, text)
  if (error) throw new Error(error)
  const value = key === "shop_sale_name" ? text.trim() : amount(text).toLocaleString("ko-KR")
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
    const warning = key === "sale_price" && (amount(value) === 0 || Math.abs(amount(value) - amount(original)) >= amount(original) / 2)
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
