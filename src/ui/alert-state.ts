/**
 * 「알림」 버튼과 패널의 공유 상태. 버튼은 업무 탭 줄에 있고, 패널의 클레임 탭은 shell/ClaimCenter, 메모 탭은 TeamMemos가 그린다.
 * 둘은 한 번에 하나만 같은 자리에 보인다. 한쪽을 쓸 수 없는 계정이면 null이고 나머지 한쪽만 보인다.
 */
import { useSyncExternalStore } from "react"

export type AlertTab = "claim" | "memo"
/** count: 멈출 주문과 고정한 클레임. urgent: 출고 전 취소요청이 있음 */
export type ClaimSummary = { count: number; urgent: boolean; fresh: boolean; failed: boolean }
/** count: 고정한 메모(lib/memo-work.ts). tagged·dismiss: 말풍선으로 알릴 수와 닫는 함수. alert: 서버 연결 문제 */
export type MemoSummary = { count: number; fresh: boolean; tagged: number; dismiss: () => void; alert: boolean }
export type AlertState = {
  open: boolean
  tab: AlertTab
  /** 열어 둔 채 탭을 바꿨는지. 패널이 다시 미끄러져 들어오지 않고 포커스가 탭에 남는다 */
  switched: boolean
  /** 전화 상담 창이 같은 자리를 쓰는 중 */
  phone: boolean
  claim: ClaimSummary | null
  memo: MemoSummary | null
}

let state: AlertState = { open: false, tab: "claim", switched: false, phone: false, claim: null, memo: null }
const listeners = new Set<() => void>()

function set(next: Partial<AlertState>) {
  const merged = { ...state, ...next }
  if ((Object.keys(merged) as (keyof AlertState)[]).every(k => merged[k] === state[k])) return
  state = merged
  listeners.forEach(l => l())
}
const same = (a: object | null, b: object | null) => a === b || !!a && !!b && Object.entries(b).every(([k, v]) => (a as Record<string, unknown>)[k] === v)

export const setClaimSummary = (next: ClaimSummary | null) => { if (!same(state.claim, next)) set({ claim: next }) }
export const setMemoSummary = (next: MemoSummary | null) => { if (!same(state.memo, next)) set({ memo: next }) }
export const setPhoneDesk = (phone: boolean) => set({ phone })

type Sides = Pick<AlertState, "tab" | "claim" | "memo">
/** 쓸 수 있는 탭만 보인다. */
export const shownTab = ({ tab, claim, memo }: Sides): AlertTab => !claim ? "memo" : !memo ? "claim" : tab
/** 버튼을 눌렀을 때 먼저 볼 탭: 나를 태그한 메모, 한쪽에만 있는 새 소식, 마지막에 보던 탭 순서 */
export function startTab(s: Sides): AlertTab {
  if (s.memo?.tagged) return "memo"
  if (!!s.claim?.fresh !== !!s.memo?.fresh) return s.claim?.fresh ? "claim" : "memo"
  return shownTab(s)
}

export function openAlerts(tab: AlertTab = startTab(state)) {
  set({ open: true, tab, switched: state.open && shownTab(state) !== tab })
}
export const closeAlerts = () => set({ open: false, switched: false })

/** 이 탭이 지금 화면에 보이는지. 전화 상담 창에 가린 메모는 초안을 지키려고 열린 것으로 친다. */
export const tabOpen = (s: AlertState, tab: AlertTab) => s.open && shownTab(s) === tab
export const alertState = () => state
export const useAlerts = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, alertState)
