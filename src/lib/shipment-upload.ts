import { approvedBundles, cjPacks, type Bundle, type Label } from "./shipment"
import { ShipmentIssue } from "./shipment-issue"

// 플토는 한 행이라도 오류면 업로드 전체를 반영하지 않는다. 접수 전에 거절될 묶음을 찾는다.
type LiveOrder = { bundle: string; entity: Record<string, unknown> }
export type Blocker = { bundle: string; reason: string }

export function uploadBlockers(bundles: string[], orders: LiveOrder[], type: "delivery" | "unstoring") {
  const blockers: Blocker[] = []
  for (const bundle of bundles) {
    const found = orders.filter(o => o.bundle === bundle)
    const statuses = found.map(o => String(o.entity.ord_status ?? ""))
    const wrong = statuses.find(s => /취소|반품|교환|삭제|보류/.test(s) || (type === "unstoring" && s !== "출고대기" && s !== "운송장출력"))
    const reason = !found.length ? "플토에서 조회되지 않음" :
      found.some(o => String(o.entity.invoice_no ?? "").trim()) ? "이미 송장이 입력됨" :
      wrong !== undefined ? "주문 상태 " + (wrong || "확인 불가") : ""
    if (reason) blockers.push({ bundle, reason })
  }
  return blockers
}

export function blockedIssue(blockers: Blocker[], total: number) {
  const exclude = { label: blockers.length + "개 묶음 빼고 접수", skip: blockers.map(b => "bundle:" + b.bundle) }
  return new ShipmentIssue("플토가 거절할 수 있는 묶음이 있습니다",
    "한 건이라도 오류가 나면 전체가 반영되지 않을 수 있습니다. 플토에서 주문을 처리한 뒤 취소하고 다시 접수하거나, 아래 묶음을 빼고 접수하세요.",
    blockers.map(b => ({ name: "묶음 " + b.bundle, details: [b.reason] })),
    [...(blockers.length < total ? [exclude] : []), { label: "그대로 접수", skip: ["check:off"] }])
}

export function lookupIssue() {
  return new ShipmentIssue("주문 상태를 확인하지 못했습니다", "거절될 행이 있는지 점검하지 못했습니다. 다시 확인하거나 점검 없이 접수하세요.",
    [], [{ label: "다시 확인", skip: [] }, { label: "점검 없이 접수", skip: ["check:off"] }])
}

// 뺀 묶음을 송장 연결과 합포장 승인에서 함께 지운다. 화면의 연결 상태는 바꾸지 않는다.
export function withoutBundles(groups: Bundle[], rows: Label[], ids: string[], skip: ReadonlySet<string>) {
  const out = (id: string) => skip.has("bundle:" + id)
  const packs = rows.some(r => r.approved) ? cjPacks(groups, rows) : new Map<string, Bundle[]>()
  const result = { rows: [] as Label[], ids: [] as string[] }
  rows.forEach((row, i) => {
    const pack = packs.get(row.tracking)
    if (!pack) {
      result.rows.push(row)
      result.ids.push(out(ids[i]) ? "" : ids[i])
      return
    }
    const approved = approvedBundles(pack, row, ids[i])
    const kept = approved.filter(id => !out(id))
    if (approved.length && !kept.length) return
    result.rows.push(approved.length ? { ...row, approved: kept } : row)
    result.ids.push(kept[0] ?? ids[i])
  })
  return result
}
