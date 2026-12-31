import type { ProductChange, ProductGroup } from "@/bridge/product-edits"
import { amount, fields as labels, priceWarning } from "@/bridge/product-fields"

function changeReason({ key, original, value }: ProductChange) {
  if (!priceWarning(key, original, value)) return ""
  if (!amount(value)) return "판매가 0원"
  if (!original.trim()) return "기존 판매가 미입력"
  if (!amount(original)) return "기존 판매가 0원"
  return amount(value) > amount(original) ? "50% 이상 인상" : "50% 이상 인하"
}

/** 검토 목록에서만 주의할 상품과 판매가를 앞으로 보낸다. 실제 요청 순서는 유지한다. */
export function productReview(groups: ProductGroup[]) {
  let cells = 0, warnings = 0, pending = 0
  const rows = groups.map(({id, items}) => {
    cells += items.length
    if (["판매중", "종료대기"].includes(items[0].status)) pending++
    const fields = items.map(item => ({
      key: item.key, label: labels.get(item.key) ?? item.key,
      before: item.original, after: item.value, warning: changeReason(item),
    }))
      .sort((a, b) => Number(!!b.warning) - Number(!!a.warning))
    const warning = !!fields[0].warning
    if (warning) warnings++
    const first = items[0]
    const caption = `${first.code} · 상품 ID ${id} ${first.status}`
    return { id, title: `${first.account} · ${first.name}`, parts: [{ caption, fields }], warning }
  }).sort((a, b) => Number(b.warning) - Number(a.warning))
  // 확인한 뒤 상품·원래 값·새 값이 바뀌면 앞선 확인을 재사용하지 않는다.
  const review = warnings ? JSON.stringify(groups.map(({id, items}) =>
    [id, items.map(item => [item.identity, item.status, item.key, item.original, item.value])])) : ""
  return { rows, cells, warnings, pending, review }
}
