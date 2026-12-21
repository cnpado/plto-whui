import { useSyncExternalStore } from "react"

export const dispatchTitle = "통합 출고 관리"
export const dispatchSource = "main.order_shipment_integrated_list"
export const dispatchId = "whui.dispatch"

// 셸과 주문 프레임은 서로 다른 React 루트다. 조회 화면을 공유하되 업무 탭은 별개로 둔다.
let account: string | null = null
export function isDispatchAccount(key:string) { return account === key }
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export function setDispatchAccount(next: string | null) {
  if (account === next) return
  account = next
  listeners.forEach(fn => fn())
}
export function useDispatchAccount() {
  return useSyncExternalStore(subscribe, () => account)
}
