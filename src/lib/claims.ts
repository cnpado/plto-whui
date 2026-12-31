/** 「알림」의 클레임 탭이 쓰는 규칙: 무엇을 세고, 무엇이 급하고, 무엇이 새로 들어왔는지. */
import { ORDER_STATUS } from "@/bridge/order-status"
import { erpTimeText } from "./date"
import { fallbackPhone } from "./orderer-phone"

export type ClaimKind = "취소" | "반품" | "교환" | "재확인"
type Person = { name: string; phone: string }
/** 쇼핑몰의 주문과 맞춰 볼 정보. 없는 값은 빈 글이다. 고객 정보가 있으므로 화면에만 보이고 저장하거나 서버로 보내지 않는다. */
export type ClaimOrder = {
  option: string
  count: string
  price: string
  /** 플토가 주문을 수집한 시각 */
  collected: string
  /** 출고한 시각. 출고 전이면 비어 있다 */
  shipped: string
  orderer: Person
  receiver: Person
  address: string
  message: string
  carrier: string
  invoice: string
  returnInvoice: string
}
export type Claim = {
  order: ClaimOrder
  id: string
  /** 묶음번호. 함께 포장하는 주문을 찾는다 */
  bundle: string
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
  /** 출고 전 취소요청. 물건이 나가기 전에 멈춰야 한다 */
  stop: boolean
  /** 플토 쇼핑몰 코드와 쇼핑몰 계정. 판매자센터를 찾을 때 쓴다 */
  shopCode: string
  account: string
  noShip: boolean
  /** SKU상품이 연결된 주문 */
  stock: boolean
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

function toOrder(row: Record<string, unknown>, now: number): ClaimOrder {
  const time = (v: unknown) => daysSince(v, now) === null ? "" : erpTimeText(text(v))
  const phone = (mobile: unknown, tel: unknown) => fallbackPhone("", mobile) ?? fallbackPhone("", tel) ?? ""
  const currency = text(row.ord_curr_cd) || "KRW"
  const sales = text(row.sales) ? Number(row.sales) : NaN
  return {
    option: [text(row.shop_opt_name), text(row.shop_add_opt_name)].filter(Boolean).join(" / "),
    count: text(row.sale_cnt),
    price: Number.isFinite(sales) ? sales.toLocaleString("ko-KR") + (currency === "KRW" ? "원" : " " + currency) : "",
    collected: time(row.wdate), shipped: time(row.out_time),
    orderer: { name: text(row.order_name), phone: phone(row.order_htel, row.order_tel) },
    receiver: { name: text(row.to_name), phone: phone(row.to_htel, row.to_tel) },
    address: [text(row.to_zipcd) && `[${text(row.to_zipcd)}]`, text(row.to_addr1), text(row.to_addr2)].filter(Boolean).join(" "),
    message: text(row.ship_msg), carrier: text(row.carr_name), invoice: text(row.invoice_no), returnInvoice: text(row.return_invoice_no),
  }
}

export function toClaim(row: Record<string, unknown>, now = Date.now()): Claim | null {
  const status = text(row.ord_status).replace(/\s+/g, "")
  const id = text(row.uniq)
  if (!id || !OPEN_CLAIMS.includes(status)) return null
  const kind: ClaimKind = status === RECHECK ? "재확인" : status.includes("교환") ? "교환" : status.startsWith("취소") ? "취소" : "반품"
  const days = daysSince(row.claim_time, now) ?? daysSince(row.ord_status_mdate, now) ?? 0
  const stop = kind === "취소" && daysSince(row.out_time, now) === null
  return {
    id, kind, status, days, stop, order: toOrder(row, now),
    bundle: text(row.bundle_no),
    product: text(row.shop_sale_name) || "상품명 없음",
    shop: text(row.shop_name),
    shopCode: text(row.shop_cd),
    account: text(row.shop_id),
    noShip: text(row.notice_msg) === "배송없음",
    stock: !!Number(row.map_yn),
    number: text(row.shop_ord_no),
    ordered: text(row.wdate).slice(0, 10),
    urgent: kind !== "재확인" && (ORDER_STATUS[status].level === "danger" || days >= LATE_DAYS || stop),
  }
}

export type StopMark = "self" | "mate"
/**
 * 표에 떠 있는 주문을 멈춰야 하는지. 취소된 주문은 self, 같은 묶음의 다른 주문은 mate.
 * 이미 나갔거나 끝난 주문, 표에 클레임 상태가 이미 보이는 주문에는 표시하지 않는다.
 */
export function stopMark(entity: Record<string, unknown>, stops: Claim[]): StopMark | undefined {
  if (!stops.length || daysSince(entity.out_time, Date.now()) !== null) return
  const status = text(entity.ord_status).replace(/\s+/g, "")
  if (ORDER_STATUS[status]?.level === "closed" || (status !== RECHECK && OPEN_CLAIMS.includes(status))) return
  const id = text(entity.uniq), bundle = text(entity.bundle_no)
  if (stops.some(c => c.id === id)) return "self"
  if (Number(bundle) > 0 && stops.some(c => c.bundle === bundle)) return "mate"
}

/** stop: 지금 멈출 주문, pinned: 고정(지연·보류·7일 이상), open: 순서대로 처리, waiting: 회수를 기다리는 중 */
export type ClaimGroups = { stop: Claim[]; pinned: Claim[]; open: Claim[]; recheck: Claim[]; waiting: Claim[] }

/** 숫자에는 stop과 pinned만 센다. 나머지까지 세면 늘 떠 있어 급한 건이 묻힌다(2026-12-31 사용자 요청). */
export function groupClaims(claims: Claim[]): ClaimGroups {
  const sorted = [...claims].sort((a, b) => Number(b.kind === "취소") - Number(a.kind === "취소") || b.days - a.days)
  const calm = sorted.filter(c => !c.urgent && c.kind !== "재확인")
  const waits = (c: Claim) => ORDER_STATUS[c.status]?.level === "progress"
  return {
    stop: sorted.filter(c => c.stop),
    pinned: sorted.filter(c => c.urgent && !c.stop),
    open: calm.filter(c => !waits(c)),
    recheck: sorted.filter(c => c.kind === "재확인"),
    waiting: calm.filter(waits),
  }
}

/** hold: 「확인」을 누를 때까지 알림을 남길 출고 전 취소요청 */
export type SeenClaims = { known: string[]; fresh: string[]; hold: string[] }
const keyOf = (c: Claim) => c.id + ":" + c.kind

export function parseSeen(raw: string | null): SeenClaims | null {
  try {
    const v = JSON.parse(raw ?? "null")
    const list = (a: unknown) => Array.isArray(a) && a.every(x => typeof x === "string")
    return list(v?.known) && list(v?.fresh) ? { known: v.known, fresh: v.fresh, hold: list(v.hold) ? v.hold : [] } : null
  } catch { return null }
}

/**
 * 지난번 목록과 견줘 새로 들어온 클레임을 찾는다. 처음 쓰는 PC에서는 쌓여 있던 것을 새 소식으로 알리지 않는다.
 * 새 소식 점은 목록을 열 때까지 남고, 처리된 건은 빠진다.
 */
export function compareClaims(claims: Claim[], seen: SeenClaims | null) {
  const counted = claims.filter(c => c.kind !== "재확인")
  const keys = counted.map(keyOf)
  const added = seen ? counted.filter(c => !seen.known.includes(keyOf(c))) : []
  const fresh = [...new Set([...(seen?.fresh ?? []), ...added.map(keyOf)])].filter(k => keys.includes(k))
  const stops = counted.filter(c => c.stop).map(keyOf)
  const hold = [...new Set([...(seen?.hold ?? []), ...added.map(keyOf)])].filter(k => stops.includes(k))
  return { added, seen: { known: keys, fresh, hold } satisfies SeenClaims }
}

export const heldClaims = (claims: Claim[], seen: SeenClaims | null) => claims.filter(c => c.stop && !!seen?.hold.includes(keyOf(c)))
/** 확인한 취소요청의 알림을 내린다. */
export const releaseClaims = (seen: SeenClaims, claims: Claim[]): SeenClaims => ({ ...seen, hold: seen.hold.filter(k => !claims.some(c => keyOf(c) === k)) })
export const isFresh = (c: Claim, seen: SeenClaims | null) => !!seen?.fresh.includes(keyOf(c))

export function claimCounts(claims: Claim[]) {
  return (["취소", "반품", "교환"] as const).map(kind => ({ kind, count: claims.filter(c => c.kind === kind).length })).filter(c => c.count)
}

export const daysLabel = (days: number) => days ? days + "일째" : "오늘"
