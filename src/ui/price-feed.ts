/**
 * 가격 조정 기록의 요약. 메모 창(TeamMemos)이 15초마다 받은 값을 넣고, 상품 목록의 버튼과 자동 원복(PriceRestorer)이 읽는다.
 */
import { useSyncExternalStore } from "react"

export type PriceFeed = {
  /** 메모 서버가 가격 조정 기록을 지원하고 연결돼 있는지 */
  ready: boolean
  /** 원복하지 않은 조정 수 */
  active: number
  /** 지금 자동으로 원복할 기록 번호 */
  due: string[]
  /** 사람이 확인해야 하는 기록 수 */
  alert: number
}

const EMPTY: PriceFeed = { ready: false, active: 0, due: [], alert: 0 }
let state = EMPTY
const listeners = new Set<() => void>()

/** 같은 값이어도 새로 받을 때마다 알린다. 원복하지 못한 기록을 다음 조회 때 다시 확인하기 위해서다. */
export function setPriceFeed(next?: Omit<PriceFeed, "ready">) {
  state = next ? { ...next, ready: true } : EMPTY
  listeners.forEach(l => l())
}

export const usePriceFeed = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => state)
