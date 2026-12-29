/*
 * 가격 조정 기록의 모양과 화면 문구. 기록은 사내 메모 서버(server/memos.mjs의 priceBook)에 있다.
 */
import type { PriceDirection } from "./price-adjust"

export type PriceItemState = "waiting" | "changed" | "failed" | "restored" | "kept" | "gone"
export interface PriceRunItem {
  id: string
  state: PriceItemState
  product: number
  title: string
  masterCode: string
  code: string
  shopCode: string
  shop: string
  account: string
  before: number
  after: number
  /** 원복할 때 본 가격. 다른 가격이라 그대로 뒀으면 그 값이다. */
  last?: number
}
export interface PriceLog {
  at: number
  by: string
  kind: "create" | "apply" | "due" | "restore" | "close" | "sent"
  due?: number | null
  auto?: boolean
  error?: string
  counts?: Partial<Record<PriceItemState, number>>
}
export interface PriceRun {
  id: string
  version: number
  at: number
  by: string
  direction: PriceDirection
  /** 0.01% 단위 */
  rate: number
  /** 원복할 시각. 없으면 직접 원복한다. */
  due: number | null
  state: "applying" | "active" | "restoring" | "done"
  /** 지금 어느 탭에서 저장하거나 원복하고 있는지 */
  busy: boolean
  title: string
  shops: string[]
  counts: Partial<Record<PriceItemState, number>>
  log: PriceLog[]
  error?: string
  ended?: number
  /** 원복한 가격을 쇼핑몰에 전송했는지 아직 확인하지 않음 */
  transfer?: boolean
}

const DAY = 86400000
const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0)
export const tomorrow = (now = Date.now()) => { const d = new Date(midnight(now)); d.setDate(d.getDate() + 1); return d }
/** 1월 5일(화). 반년 넘게 떨어진 날에만 해를 붙인다. */
export function dayText(at: number, now = Date.now()) {
  const d = new Date(at)
  return (Math.abs(at - now) > 183 * DAY ? d.getFullYear() + "년 " : "") + `${d.getMonth() + 1}월 ${d.getDate()}일(${"일월화수목금토"[d.getDay()]})`
}
export const timeText = (at: number) => dayText(at) + " " + new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false }).format(at)
export const daysLeft = (due: number, now = Date.now()) => Math.round((midnight(due) - midnight(now)) / DAY)

export const totalOf = (counts: PriceRun["counts"]) => Object.values(counts).reduce((sum, n) => sum + n, 0)
/** 아직 되돌리지 않은 상품 수 */
export const openOf = (run: Pick<PriceRun, "counts">) => (run.counts.changed ?? 0) + (run.counts.waiting ?? 0)
export const runTitle = (run: PriceRun) => (run.direction === "raise" ? "인상 " : "인하 ") + run.rate / 100 + "%"

export function runStatus(run: PriceRun, now = Date.now()): { text: string; tone: "info" | "danger" | "warning" | "success" | "muted" } {
  if (run.state === "done") {
    if (run.transfer) return { text: "상품전송 필요", tone: "warning" }
    if (run.log.at(-1)?.kind === "close" || run.log.some(e => e.kind === "close")) return { text: "원복하지 않고 끝냄", tone: "muted" }
    return run.counts.restored ? { text: "원복 완료", tone: "success" }
      : totalOf(run.counts) === (run.counts.failed ?? 0) ? { text: "저장된 상품 없음", tone: "muted" } : { text: "원복한 상품 없음", tone: "muted" }
  }
  if (run.busy) return { text: run.state === "applying" ? "가격 저장 중" : "원복 중", tone: "info" }
  if (run.state !== "active") return { text: run.state === "applying" ? "저장 중에 끊김" : "원복 중에 끊김", tone: "danger" }
  if (run.error) return { text: "원복 못 한 상품 있음", tone: "danger" }
  if (run.due == null) return { text: "직접 원복", tone: "info" }
  return run.due <= now ? { text: "자동 원복 대기", tone: "warning" } : { text: dayText(run.due, now) + " 원복", tone: "info" }
}

export function logText(entry: PriceLog): string {
  const n = entry.counts ?? {}
  const due = entry.due == null ? "직접 원복할 때까지 유지" : dayText(entry.due) + " 자동 원복"
  switch (entry.kind) {
    case "create": return "가격 조정 시작 · " + due
    case "due": return "원복일 변경 · " + due
    case "close": return "원복하지 않고 끝냄"
    case "sent": return "상품전송 완료로 표시"
    case "apply": return [`새 가격 ${n.changed ?? 0}개 저장`, n.failed && `저장 안 됨 ${n.failed}개`, n.waiting && `확인 못 함 ${n.waiting}개`].filter(Boolean).join(" · ")
    case "restore": return [(entry.auto ? "자동 원복" : "직접 원복") + ` ${n.restored ?? 0}개`, n.kept && `가격이 달라 그대로 둠 ${n.kept}개`,
      n.gone && `찾을 수 없음 ${n.gone}개`, (n.changed ?? 0) + (n.waiting ?? 0) > 0 && `남음 ${(n.changed ?? 0) + (n.waiting ?? 0)}개`].filter(Boolean).join(" · ")
  }
}
