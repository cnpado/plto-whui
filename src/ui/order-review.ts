import type { SaveOutcome } from "@/bridge/order-edit"

/** 미확인 주문을 다시 조회해도 먼저 확인한 주문과 이번에 빠진 내역은 결과에 남긴다. */
export function orderReport(latest: SaveOutcome[], previous: SaveOutcome[] = []) {
  const rows = new Map(previous.map(row => [row.uniq, row]))
  for (const row of latest) rows.set(row.uniq, row)
  const outcomes = [...rows.values()]
  return { outcomes, complete: outcomes.length > 0 && outcomes.every(row => row.status === "saved") }
}
