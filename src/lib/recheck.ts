/** 주문재확인 처리 흐름이 쓰는 규칙. 담당자와 처리 기록은 메모 서버(recheckBook)에, 주문 상태는 플토에 있다. */
import type { Claim, ClaimOrder } from "./claims"

export type RecheckOwner = { name: string; mine: boolean; /** 담당한 뒤 지난 분 */ minutes: number; /** 담당을 넘긴 직원 */ from?: string }
export type RecheckChange = { by: string; day: string; from: string; to: string }
export type Recheck = {
  id: string
  product: string
  shop: string
  account: string
  number: string
  days: number
  order?: ClaimOrder
  owner: RecheckOwner | null
  /** 담당자가 진행하지 않아 다시 풀린 건 */
  released?: boolean
  /** 플토 수동변경 내역. 최근 것이 앞 */
  changes: RecheckChange[]
  /** 나중에 처리하기로 한 사유 */
  later?: string
  /** 배송이 없는 주문. 플토가 바꿀 수 있는 상태가 적다 */
  noShip?: boolean
  /** SKU상품이 연결되어 상태를 바꾸면 재고가 움직인다 */
  stock?: boolean
}

/** 메모 서버가 주는 기록. 직원은 ID로, 시간은 지난 값으로 온다. */
export type RecheckRecord = {
  id: string
  owner?: { by: string; from?: string; minutes: number }
  released?: boolean
  later?: { by: string; reason: string }
  /** 처리한 뒤 지난 ms */
  done?: number
  log: { at: number; kind: "later" | "repeat" | "hand" | "done"; by: string; from?: string; to?: string; reason?: string }[]
}
export type RecheckFeed = { records: RecheckRecord[]; /** 받은 시각 */ at: number; me: string; staff: string[]; names: Record<string, string> }

/** 쇼핑몰에서 본 상태로 고를 수 있는 것. 플토의 클레임 화면에서 주문재확인을 직접 바꿀 수 있는 상태만 둔다(2026-12-29 확인). */
export const SHOP_STATUS: [string, string[]][] = [
  ["취소", ["취소요청", "취소완료"]],
  ["반품", ["반품요청", "반품회수완료", "반품완료"]],
  ["교환", ["교환요청", "교환회수완료", "교환완료"]],
  ["클레임 없음", ["신규주문", "배송중", "배송완료", "구매결정"]],
]
const NO_SHIP = ["취소요청", "취소완료", "반품요청", "반품완료", "신규주문", "구매결정"]
export const statusChoices = (item: Recheck): [string, string[]][] => !item.noShip ? SHOP_STATUS
  : SHOP_STATUS.flatMap(([group, list]) => { const left = list.filter(s => NO_SHIP.includes(s)); return left.length ? [[group, left]] : [] })

/** 바꾸기 전에 알릴 영향. 플토가 상태 수동변경 때 보이는 안내와 같은 내용이다. */
export function statusEffect(item: Recheck, status: string): string | undefined {
  if (status === "취소완료") return (item.stock ? "차감했던 SKU상품 재고가 복구됩니다. " : "") + "취소완료로 바꾸면 쇼핑몰 상태와 더 이상 동기화되지 않습니다."
  if (item.stock && ["배송중", "배송완료", "구매결정"].includes(status)) return "연결된 SKU상품 재고가 차감됩니다."
  if (status === "신규주문") return "출고할 주문으로 돌아갑니다. 이미 보낸 상품이 아닌지 확인하세요."
}

/** server/memos.mjs의 LATER와 같아야 한다. 다르면 npm test가 실패한다. */
export const LATER_REASONS = ["쇼핑몰 답변을 기다림", "구매자에게 확인 중", "플토에 맞는 상태가 없음"]

/** 이미 사람이 바꿨는데 다시 주문재확인이 된 주문. 가장 최근에 바꾼 기록을 돌려준다. */
export const returned = (item: Recheck): RecheckChange | undefined => item.changes[0]?.to === "주문재확인" ? undefined : item.changes[0]

/** 전에 바꾼 상태를 또 고르면 다시 되돌아올 수 있으므로 반복 건으로 남기게 한다. */
export const isRepeat = (item: Recheck, status: string) => returned(item)?.to === status

/** 아무도 맡지 않은 건. 나중에 처리하기로 한 건은 다시 알리지 않는다. 오래된 것부터 */
export const unowned = (items: Recheck[]) => items.filter(i => !i.owner && !i.later).sort((a, b) => b.days - a.days)
export const mine = (items: Recheck[]) => items.filter(i => i.owner?.mine && !i.later)

/** 한국 날짜로 「12월 23일」 */
export const dayOf = (at: number) => { const d = new Date(at + 9 * 3600000); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일` }

/**
 * 플토에서 조회한 주문재확인에 담당자와 기록을 붙인다.
 * 다른 직원이 방금 처리한 건은 내 목록이 옛것이라 남아 있을 뿐이므로, 처리한 뒤에 다시 조회할 때까지 뺀다.
 * history는 플토의 수동변경 내역이다. 권한이 없어 읽지 못한 주문은 메모 서버의 처리 기록을 쓴다.
 */
export function toRechecks(claims: Claim[], checkedAt: number, feed: RecheckFeed, history: Map<string, RecheckChange[]>): Recheck[] {
  const name = (id: string) => feed.names[id] ?? id
  return claims.filter(c => c.kind === "재확인").flatMap(c => {
    const r = feed.records.find(r => r.id === c.id)
    if (r?.done !== undefined && feed.at - r.done >= checkedAt) return []
    return [{
      id: c.id, product: c.product, shop: c.shop, account: c.account, number: c.number, days: c.days, order: c.order, noShip: c.noShip, stock: c.stock,
      owner: r?.owner ? { name: name(r.owner.by), mine: r.owner.by === feed.me, minutes: r.owner.minutes, from: r.owner.from && name(r.owner.from) } : null,
      released: r?.released, later: r?.later?.reason,
      changes: history.get(c.id) ?? (r?.log ?? []).filter(l => l.kind === "done").reverse()
        .map(l => ({ by: name(l.by), day: dayOf(l.at), from: l.from ?? "", to: l.to ?? "" })),
    }]
  })
}
