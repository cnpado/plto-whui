import { draftGroups, raw, type Draft, type DraftError, type SaveHold, type SaveOutcome } from "@/bridge/order-edit"

/** 미확인 주문을 다시 조회해도 먼저 확인한 주문과 이번에 빠진 내역은 결과에 남긴다. */
export function orderReport(latest: SaveOutcome[], previous: SaveOutcome[] = []) {
  const rows = new Map(previous.map(row => [row.uniq, row]))
  for (const row of latest) rows.set(row.uniq, row)
  const outcomes = [...rows.values()]
  return { outcomes, complete: outcomes.length > 0 && outcomes.every(row => row.status === "saved") }
}

/** 함께 저장할 값이 같으면 한 번만 쓴다. 이전 값이나 오류가 다르면 그 주문번호를 붙여 나눈다. */
export function orderReview(drafts: Draft[], errors: DraftError[], held: SaveHold[]) {
  const byOrder = new Map<string, DraftError[]>()
  for (const error of errors) {
    const list = byOrder.get(error.uniq) ?? []
    list.push(error)
    byOrder.set(error.uniq, list)
  }
  const skipped = new Set(held.map(row => row.uniq))
  return draftGroups(drafts).map(({ scope, rows }) => {
    const parts = rows.map(({ draft, keys }) => {
      const issues = byOrder.get(draft.uniq)
      return {
        title: draft.title,
        blocked: issues?.find(e => !e.key)?.message,
        fields: keys.map(key => ({
          key, before: raw(draft.base, key), after: draft.changes[key]!,
          error: issues?.find(e => e.key === key)?.message,
        })),
      }
    })
    const first = parts[0]
    const same = parts.every(row => row.blocked === first.blocked && row.fields.length === first.fields.length &&
      row.fields.every((field, i) => {
        const other = first.fields[i]
        return field.key === other.key && field.before === other.before && field.after === other.after && field.error === other.error
      }))
    const warning = parts.some(part => part.blocked || part.fields.some(f => f.error))
    const excluded = rows.some(row => skipped.has(row.draft.uniq))
    return {
      scope, uniq: rows[0].draft.uniq, titles: parts.map(p => p.title),
      parts: same ? [first] : parts, warning, excluded,
    }
  }).sort((a, b) => Number(b.warning) - Number(a.warning) || Number(b.excluded) - Number(a.excluded))
}
