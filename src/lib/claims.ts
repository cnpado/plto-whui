/** 업무 탭 줄의 「클레임」 버튼이 쓰는 규칙: 무엇을 세고, 무엇이 급하고, 무엇이 새로 들어왔는지. */
import { ORDER_STATUS } from "@/bridge/order-status"

export type ClaimKind = "취소" | "반품" | "교환" | "재확인"
export type Claim = {
  id: string
  kind: ClaimKind
  status: string
  product: string
  shop: string
  /** 전체 주문번호. 클레임 화면에서 찾을 때 쓴다 */
  number: string
  /** 주문 수집일(YYYY-MM-DD) */
  ordered: string
  /** 클레임이 들어온 뒤 지난 날(한국 날짜 기준) */
  days: number
  urgent: boolean
}

/** 이만큼 지나면 급한 클레임으로 올린다. */
export const LATE_DAYS = 7

const RECHECK = "주문재확인"
/** 아직 끝나지 않은 클레임 상태. 취소·반품·교환이 끝난 상태(회색)는 뺀다. */
export const OPEN_CLAIMS = Object.keys(ORDER_STATUS).filter(s =>
  s === RECHECK || (/^(취소|반품|교환|맞교환)/.test(s) && ORDER_STATUS[s].level !== "closed"))

export function claimQuery(now = Date.now()) {
  const day = (ago: number) => new Date(now + 9 * 3600000 - ago * 86400000).toISOString().slice(0, 10)
  return {
    page: "integrated", shopType: "domestic", status: OPEN_CLAIMS, date_type: "wdate", sdate: day(364), edate: day(0),
    search_key: "", search_type: "partial", search_word: "", multi_type: "", multi_search_word: "", multi_shop_id: "",
    orderby: "wdate desc",
  }
}

const text = (v: unknown) => String(v ?? "").trim()
/** 플토 시각(한국 시간)이 며칠 전인지. 비었거나 0000-00-00이면 null */
function daysSince(v: unknown, now: number) {
  const date = text(v).slice(0, 10)
  if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(date)) return null
  const today = new Date(now + 9 * 3600000).toISOString().slice(0, 10)
  return Math.max(0, Math.round((Date.parse(today) - Date.parse(date)) / 86400000))
}

export function toClaim(row: Record<string, unknown>, now = Date.now()): Claim | null {
  const status = text(row.ord_status).replace(/\s+/g, "")
  const id = text(row.uniq)
  if (!id || !OPEN_CLAIMS.includes(status)) return null
  const kind: ClaimKind = status === RECHECK ? "재확인" : status.includes("교환") ? "교환" : status.startsWith("취소") ? "취소" : "반품"
  const days = daysSince(row.claim_time, now) ?? daysSince(row.ord_status_mdate, now) ?? 0
  return {
    id, kind, status, days,
    product: text(row.shop_sale_name) || "상품명 없음",
    shop: text(row.shop_name),
    number: text(row.shop_ord_no),
    ordered: text(row.wdate).slice(0, 10),
    // 출고 전 취소요청은 물건이 나가기 전에 멈춰야 한다.
    urgent: kind !== "재확인" && (ORDER_STATUS[status].level === "danger" || days >= LATE_DAYS ||
      (kind === "취소" && daysSince(row.out_time, now) === null)),
  }
}

export type ClaimGroups = { urgent: Claim[]; open: Claim[]; recheck: Claim[] }

/** 건수에는 주문재확인을 넣지 않는다. 오래 남는 건이 많아 새 클레임이 묻힌다. */
export function groupClaims(claims: Claim[]): ClaimGroups {
  const sorted = [...claims].sort((a, b) => Number(b.kind === "취소") - Number(a.kind === "취소") || b.days - a.days)
  return {
    urgent: sorted.filter(c => c.urgent),
    open: sorted.filter(c => !c.urgent && c.kind !== "재확인"),
    recheck: sorted.filter(c => c.kind === "재확인"),
  }
}

export type SeenClaims = { known: string[]; fresh: string[] }
const keyOf = (c: Claim) => c.id + ":" + c.kind

export function parseSeen(raw: string | null): SeenClaims | null {
  try {
    const v = JSON.parse(raw ?? "null")
    const list = (a: unknown) => Array.isArray(a) && a.every(x => typeof x === "string")
    return list(v?.known) && list(v?.fresh) ? { known: v.known, fresh: v.fresh } : null
  } catch { return null }
}

/**
 * 지난번 목록과 견줘 새로 들어온 클레임을 찾는다. 처음 쓰는 PC에서는 쌓여 있던 것을 새 소식으로 알리지 않는다.
 * 「새」 표시는 목록을 열 때까지 남고, 처리된 건은 빠진다.
 */
export function compareClaims(claims: Claim[], seen: SeenClaims | null) {
  const counted = claims.filter(c => c.kind !== "재확인")
  const keys = counted.map(keyOf)
  const added = seen ? counted.filter(c => !seen.known.includes(keyOf(c))) : []
  const fresh = [...new Set([...(seen?.fresh ?? []), ...added.map(keyOf)])].filter(k => keys.includes(k))
  return { added, seen: { known: keys, fresh } satisfies SeenClaims }
}

export const isFresh = (c: Claim, seen: SeenClaims | null) => !!seen?.fresh.includes(keyOf(c))

export function claimCounts(claims: Claim[]) {
  return (["취소", "반품", "교환"] as const).map(kind => ({ kind, count: claims.filter(c => c.kind === kind).length })).filter(c => c.count)
}

export const daysLabel = (days: number) => days ? days + "일째" : "오늘"
