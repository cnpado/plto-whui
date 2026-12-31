/**
 * 주문재확인의 담당자와 처리 기록. 메모 창(TeamMemos)이 15초마다 받은 값을 넣고, 클레임 버튼과 알림(shell/RecheckFlow)이 읽는다.
 * 메모 서버가 이 기능을 모르는 버전이거나 연결되지 않으면 null이다.
 */
import { useSyncExternalStore } from "react"
import type { RecheckFeed, RecheckRecord } from "@/lib/recheck"

let state: RecheckFeed | null = null
const listeners = new Set<() => void>()

export function setRecheckFeed(next: Omit<RecheckFeed, "at"> | null) {
  state = next && { ...next, at: Date.now() }
  listeners.forEach(l => l())
}
/** 내가 방금 바꾼 결과를 다음 조회를 기다리지 않고 보인다. */
export function setRecheckRecords(records: RecheckRecord[]) {
  if (state) setRecheckFeed({ ...state, records })
}

export const useRecheckFeed = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => state)
