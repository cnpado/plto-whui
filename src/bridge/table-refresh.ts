/** ERP가 같은 표를 다시 보여주거나 선택만 바꿔도 조회 시각은 유지한다. */
export class ResultClock {
  private result: unknown
  at = 0

  observe(data: unknown, loading: boolean, now?: number) {
    if (!loading && Array.isArray(data) && data !== this.result) {
      this.result = data
      this.at = now ?? Date.now()
    }
    return this.at
  }
}

export function refreshAge(at: number, now: number) {
  const minutes = Math.floor((now - at) / 60_000)
  if (!at || minutes < 5) return null
  const duration = minutes < 60 ? minutes + "분" :
    minutes < 1440 ? Math.floor(minutes / 60) + "시간" : Math.floor(minutes / 1440) + "일"
  return { text: duration + " 전 갱신", urgent: minutes >= 30 }
}

export function isRefreshKey(e: KeyboardEvent) {
  return e.key === "F5" && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && !e.defaultPrevented
}

// 머리말과 표는 서로 다른 Shadow DOM에 붙기도 한다. 같은 ERP 화면에서만 갱신을 조율한다.
export const beforeRefresh = "whui:before-refresh"
export function manualRefresh(view: HTMLElement, run: () => void) {
  if (view.isConnected && view.dispatchEvent(new Event(beforeRefresh, { cancelable: true }))) run()
}
