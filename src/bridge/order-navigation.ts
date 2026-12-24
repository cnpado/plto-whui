import { currentState, menuLinkFor, openErpTab, transitioning, workTabKey, type NavigationPhase } from "./erp-shell"
import { dialogOpen } from "./quick-actions"

export const orderListStates = new Set([
  "main.order_shipment_payment_list",
  "main.order_shipment_order_list",
  "main.order_shipment_unstoring_list",
  "main.order_shipment_delivery_list",
  "main.order_shipment_fulfillment_order_list",
  "main.order_shipment_integrated_list",
  "main.order_shipment_claim_list",
])

const transient = new Set([-1, 0, 408, 500, 502, 503, 504])

// 플토가 라우터에 HTTP 상태를 전달하지 않을 때는 이번 전환 중 공통 설정 요청이
// 실패한 경우만 인정한다. 리소스 목록이 가득 차도 동작하도록 전환 동안만 관찰한다.
function observeSettings() {
  let status: number | undefined
  const read = (entries: PerformanceEntry[]) => {
    for (const entry of entries as PerformanceResourceTiming[]) {
      if (entry.initiatorType !== "xmlhttprequest" || !Number.isInteger(entry.responseStatus)) continue
      const url = new URL(entry.name)
      if (!url.hostname.endsWith(".playauto.io") || url.pathname !== "/app/common/data-table") continue
      if (entry.responseStatus === 0 || entry.responseStatus >= 400) status = entry.responseStatus
    }
  }
  const observer = new PerformanceObserver(list => read(list.getEntries()))
  observer.observe({ type: "resource" })
  return () => {
    read(observer.takeRecords())
    observer.disconnect()
    return status
  }
}

// 사용자 메뉴 선택 한 번에 한 번만 재시도한다. 화면이 느리거나 요청이 진행 중이면 기다린다.
export class OrderNavigation {
  private visit?: {
    target: string
    from: string
    owner: string
    notify: () => void
    stop?: () => number | undefined
    timer?: number
    retried: boolean
    interaction?: AbortController
  }

  cancel() {
    const visit = this.visit
    if (!visit) return
    this.visit = undefined
    visit.interaction?.abort()
    window.clearTimeout(visit.timer)
    visit.stop?.()
  }

  select(target: string | null, notify: () => void) {
    this.cancel()
    if (!target || !orderListStates.has(target)) return
    const from = currentState().name
    const owner = workTabKey()
    if (!owner || !from || from === target) return
    this.visit = { target, from, owner, notify, retried: false }
    this.visit.timer = window.setTimeout(() => this.cancel(), 30000)
    try {
      if (typeof PerformanceObserver !== "undefined") this.visit.stop = observeSettings()
    } catch {
      // 측정 API를 지원하지 않는 환경에서는 라우터가 제공한 상태만 쓴다.
    }
  }

  change(phase: NavigationPhase, target: string, status: number | undefined, log: (text: string) => void) {
    const visit = this.visit
    if (!visit) return
    if (phase === "end" || phase === "start" && target !== visit.target) return this.cancel()
    if (phase === "start" || target !== visit.target) return
    if (phase === "cancel") return this.cancel()
    window.clearTimeout(visit.timer)
    visit.interaction?.abort()
    visit.interaction = new AbortController()
    for (const event of ["pointerdown", "keydown", "visibilitychange"]) {
      document.addEventListener(event, () => this.cancel(), { capture: true, signal: visit.interaction.signal })
    }
    // PerformanceObserver의 마지막 통지가 라우터 오류보다 늦게 올 수 있다.
    visit.timer = window.setTimeout(() => {
      if (this.visit !== visit) return
      visit.interaction?.abort()
      const observed = visit.stop?.()
      visit.stop = undefined
      const code = status ?? observed
      if (document.hidden || transitioning() || currentState().name !== visit.from ||
          workTabKey() !== visit.owner || dialogOpen()) return this.cancel()
      const link = menuLinkFor(target)
      if (phase === "error" && !visit.retried && code !== undefined && transient.has(code) &&
          link?.isConnected && !link.closest(".ng-hide, .disabled, [disabled], [aria-disabled=true]") && !openErpTab(target)) {
        visit.retried = true
        visit.timer = window.setTimeout(() => this.cancel(), 30000)
        log(`목록 전환 재시도 ${target} · 상태 ${code}`)
        link.click()
        return
      }
      this.cancel()
      visit.notify()
    }, 600)
  }
}

export const orderNavigation = new OrderNavigation()
