/**
 * 공동 메모 시트를 여닫는 버튼(업무 탭 줄)과 시트(TeamMemos) 사이의 작은 상태.
 * 버튼은 화면 오른쪽 위 업무 탭 줄에 두고, 시트는 그 아래로 펼친다(표·상세 패널 위에 떠 있는 버튼을 두지 않는다).
 */
import { useSyncExternalStore } from "react"

export type MemoLauncher = {
  /** 메모를 쓸 수 있는 계정인지(아니면 버튼을 숨긴다) */
  available: boolean
  open: boolean
  /** 나에게 확인 요청된 메모 수 */
  count: number
  /** 완료되지 않은 일반 메모 또는 주문 연결 대기 */
  attention: boolean
  /** 완료되지 않은 중요(고정) 메모가 있는지 */
  pinned: boolean
  /** 서버 연결 문제 */
  alert: boolean
}

let state: MemoLauncher = { available: false, open: false, count: 0, attention:false, pinned: false, alert: false }
const listeners = new Set<() => void>()

export function setMemoLauncher(next: Partial<MemoLauncher>) {
  const merged = { ...state, ...next }
  if ((Object.keys(merged) as (keyof MemoLauncher)[]).every(k => merged[k] === state[k])) return
  state = merged
  listeners.forEach(l => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function useMemoLauncher(): MemoLauncher {
  return useSyncExternalStore(subscribe, () => state)
}
