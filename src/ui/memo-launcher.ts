/**
 * 공동 메모 시트를 여닫는 버튼(업무 탭 줄)과 시트(TeamMemos) 사이의 작은 상태.
 * 버튼은 화면 오른쪽 위 업무 탭 줄에 두고, 시트는 그 아래로 펼친다(표·상세 패널 위에 떠 있는 버튼을 두지 않는다).
 */
import { useSyncExternalStore } from "react"

export type MemoLauncher = {
  /** 메모를 쓸 수 있는 계정인지(아니면 버튼을 숨긴다) */
  available: boolean
  open: boolean
  /** 처리할 메모 수(lib/memo-work.ts) */
  count: number
  /** 중요 메모나 확인하지 않은 태그가 있는지 */
  urgent: boolean
  /** 메모를 연 뒤 새로 들어온 것이 있는지 */
  fresh: boolean
  /** 말풍선으로 알릴 태그 수와, 말풍선을 닫는 함수 */
  tagged: number
  dismiss: () => void
  /** 서버 연결 문제 */
  alert: boolean
}

export const EMPTY_LAUNCHER: MemoLauncher = { available: false, open: false, count: 0, urgent: false, fresh: false, tagged: 0, dismiss: () => {}, alert: false }
let state = EMPTY_LAUNCHER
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
