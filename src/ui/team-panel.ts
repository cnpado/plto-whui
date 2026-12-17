import { useSyncExternalStore } from "react"

// 업무 탭과 표가 서로 다른 React 루트에 있으므로 레이아웃과 같은 값을 구독한다.
const event = "whui:team-panel"
const attribute = "data-whui-team"
const isOpen = () => document.documentElement.hasAttribute(attribute)

function subscribe(update: () => void) {
  window.addEventListener(event, update)
  return () => window.removeEventListener(event, update)
}

export function useTeamPanel() {
  return useSyncExternalStore(subscribe, isOpen)
}

export function setTeamPanel(open: boolean) {
  if (open === isOpen()) return
  document.documentElement.toggleAttribute(attribute, open)
  window.dispatchEvent(new Event(event))
}

export const closeTeamPanel = () => setTeamPanel(false)
