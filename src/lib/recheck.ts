/** 주문재확인 처리 흐름이 쓰는 규칙. 시안이며 아직 실제 화면과 메모 서버에 연결하지 않았다. */

export type RecheckOwner = { name: string; mine: boolean; /** 담당한 뒤 지난 분 */ minutes: number }
export type RecheckChange = { by: string; day: string; from: string; to: string }
export type Recheck = {
  id: string
  product: string
  shop: string
  account: string
  number: string
  days: number
  owner: RecheckOwner | null
  /** 플토 수동변경 내역. 최근 것이 앞 */
  changes: RecheckChange[]
  /** 나중에 처리하기로 한 사유 */
  later?: string
}

/** 담당자가 이만큼 진행하지 않으면 담당을 풀고 모두에게 다시 알린다. */
export const RELEASE_MINUTES = 30

/** 쇼핑몰에서 본 상태로 고를 수 있는 것. 플토에서 실제로 수동변경할 수 있는 상태는 연결할 때 다시 맞춘다. */
export const SHOP_STATUS: [string, string[]][] = [
  ["취소", ["취소요청", "취소완료"]],
  ["반품", ["반품요청", "반품회수완료", "반품완료"]],
  ["교환", ["교환요청", "교환회수완료", "교환완료"]],
  ["클레임 없음", ["신규주문", "배송중", "배송완료"]],
]

export const LATER_REASONS = ["쇼핑몰 답변을 기다림", "구매자에게 확인 중", "플토에 맞는 상태가 없음"]

/** 이미 사람이 바꿨는데 다시 주문재확인이 된 주문. 가장 최근에 바꾼 기록을 돌려준다. */
export const returned = (item: Recheck): RecheckChange | undefined => item.changes[0]

/** 전에 바꾼 상태를 또 고르면 다시 되돌아올 수 있으므로 반복 건으로 남기게 한다. */
export const isRepeat = (item: Recheck, status: string) => returned(item)?.to === status

/** 아무도 맡지 않은 건. 나중에 처리하기로 한 건은 다시 알리지 않는다. 오래된 것부터 */
export const unowned = (items: Recheck[]) => items.filter(i => !i.owner && !i.later).sort((a, b) => b.days - a.days)
export const mine = (items: Recheck[]) => items.filter(i => i.owner?.mine && !i.later)
