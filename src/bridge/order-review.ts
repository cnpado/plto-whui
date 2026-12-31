import { formatCount } from "@/lib/utils"
import { EDIT_FIELDS, draftGroups, raw, type Draft, type DraftError, type SaveHold, type SaveOutcome } from "@/bridge/order-edit"

/** 미확인 주문을 다시 조회해도 먼저 확인한 주문과 이번에 빠진 내역은 결과에 남긴다. */
export function orderReport(latest: SaveOutcome[], previous: SaveOutcome[] = []) {
  const rows = new Map(previous.map(row => [row.uniq, row]))
  for (const row of latest) rows.set(row.uniq, row)
  const outcomes = [...rows.values()]
  return { outcomes, complete: outcomes.length > 0 && outcomes.every(row => row.status === "saved") }
}

/** 같은 합포장 안에서는 다른 페이지로 이동하기 전에 미확인 주문을 먼저 안내한다. */
export function holdHint(held: SaveHold[]) {
  if (held.some(row => row.cause === "pending")) return "표에서 합포장 주문의 저장 결과를 먼저 확인하세요."
  if (held.some(row => row.cause === "bundle")) return "같은 합포장에서 수정한 주문이 모두 보이는 페이지에서 저장하세요."
  return held.length ? "제외한 주문은 해당 주문이 보이는 페이지에서 저장하세요." : ""
}

/** 함께 저장할 값이 같으면 한 번만 쓴다. 이전 값이나 오류가 다르면 그 주문번호를 붙여 나눈다. */
export function orderReview(drafts: Draft[], errors: DraftError[], held: SaveHold[]) {
  const byOrder = new Map<string, DraftError[]>()
  for (const error of errors) {
    const list = byOrder.get(error.uniq) ?? []
    list.push(error)
    byOrder.set(error.uniq, list)
  }
  const skipped = new Map(held.map(row => [row.uniq, row.cause]))
  return draftGroups(drafts).map(({ scope, rows }) => {
    const parts = rows.map(({ draft, keys }) => {
      const issues = byOrder.get(draft.uniq)
      return {
        title: draft.title,
        blocked: issues?.find(e => !e.key)?.message,
        fields: keys.map(key => ({
          key, label: EDIT_FIELDS[key].label, before: raw(draft.base, key), after: draft.changes[key]!,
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
    const causes = rows.map(row => skipped.get(row.draft.uniq))
    const excluded = causes.includes("pending") ? "합포장 저장 미확인"
      : causes.includes("bundle") ? "합포장 일부가 페이지 밖에 있음"
      : causes.includes("page") ? "현재 페이지 밖" : causes.includes("review") ? "이번 저장 제외" : null
    const titles = parts.map(p => p.title)
    const bundle = scope === "bundle"
    return {
      scope, uniq: rows[0].draft.uniq, titles, warning, excluded,
      title: bundle ? `합포장 ${formatCount(titles.length)}건 · 수령 정보` : titles[0],
      undoLabel: bundle ? "수령 정보 되돌리기" : undefined,
      parts: (same ? [first] : parts).map(({ title, ...part }) => ({
        ...part, caption: bundle ? (same ? titles.join(" · ") : title) : undefined,
      })),
    }
  }).sort((a, b) => Number(b.warning) - Number(a.warning) || Number(!!b.excluded) - Number(!!a.excluded))
}
