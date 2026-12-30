import { createContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { ask } from "@/lib/ask"
import { overlapQuestion } from "@/lib/confirmation-questions"
import { Button } from "@/components/ui/button"
import { RefreshCw } from "@/components/icons"
import { formatCount } from "@/lib/utils"
import { actionsFor, changedStages, dispatchLimits, stageCounts, targets, type DispatchAction } from "@/lib/dispatch-job"
import { orderStatusChip } from "@/bridge/order-status"
import { StatusRow } from "./shell/StatusRow"
import { readJob, runAction } from "@/bridge/dispatch-job"
import type { DispatchGrid } from "@/bridge/dispatch"
import { Alert, AlertDescription } from "@/components/ui/alert"

type Rows = Awaited<ReturnType<typeof readJob>>
export const DispatchToolbarActions = createContext<ReactNode>(null)

export function DispatchFlow({ account, grid, update, filterStage }: {
  filterStage: (value: string) => void
  account:string; grid:DispatchGrid; update:(rows:Rows,selected:string[])=>void
}) {
  useSyncExternalStore(grid.subscribe,grid.getVersion)
  const [progress,setProgress] = useState<DispatchAction | "refresh" | null>(null)
  const busy = progress !== null
  const [message,setMessage] = useState("")
  const [failure,setFailure] = useState("")
  const running = useRef<AbortController|null>(null)
  const selected = grid.contextOnly() ? [] : grid.selectedEntities()
  const actions = actionsFor(selected)
  const storage = account + ":dispatch:sent"
  const [submitted,setSubmitted] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(sessionStorage.getItem(storage) || "[]")) }
    catch { return new Set() }
  })
  const { mixed, pending, blocks } = dispatchLimits(selected, submitted)
  useEffect(() => {
    setProgress(null)
    return () => { running.current?.abort(); running.current = null }
  },[grid])
  useEffect(() => {
    const submitted = () => setMessage("송장 등록 접수 · 작업 결과를 확인한 뒤 선택 상태를 갱신하세요.")
    window.addEventListener("whui:shipment-submitted",submitted)
    return () => window.removeEventListener("whui:shipment-submitted",submitted)
  },[])
  async function run(action?:DispatchAction) {
    if (running.current || !selected.length || (action && blocks(action))) return
    const ctrl = new AbortController()
    running.current = ctrl
    setProgress(action ?? "refresh")
    setMessage("")
    setFailure("")
    try {
      const orders = targets(selected)
      if (action) {
        const overlap = selected.filter(r => r.dispatch_overlap).length
        if (overlap && !await ask({ ...overlapQuestion(action, selected.length, overlap), signal:ctrl.signal })) return
        const result = await runAction(account,grid,selected,action,ctrl.signal,ids=>{
          const next = new Set([...submitted,...ids])
          sessionStorage.setItem(storage,JSON.stringify([...next]))
          setSubmitted(next)
        })
        if (ctrl.signal.aborted) return
        setMessage(result)
        if (action === "엑셀 다운로드" || action === "송장 등록" || result.includes("취소")) return
      }
      const data = await readJob(account,orders,ctrl.signal)
      if (ctrl.signal.aborted) return
      if (!action) {
        const changed = changedStages(selected, data)
        setMessage(`${formatCount(orders.length)}건 조회 · ` + (changed ? `상태 변경 ${formatCount(changed)}건` : "상태 변경 없음"))
      }
      update(data,grid.selectedIds())
    } catch(e) {
      if (!ctrl.signal.aborted) setFailure(e instanceof Error ? e.message : "작업 결과를 확인하지 못했습니다. 작업 관리에서 확인하세요.")
    } finally {
      if (running.current === ctrl) { running.current = null; setProgress(null) }
    }
  }
  return <>
    {!!selected.length && !actions.length && <div className="flex min-w-0 flex-wrap items-center gap-2 text-table">
      <span className="text-muted-foreground">선택한 주문 나눠 보기</span>
      <StatusRow inline disabled={busy} label="선택한 주문 상태" options={stageCounts(selected)
        .filter(item => item.count > 0)
        .map(({ stage, count }) => ({
          ...orderStatusChip(stage), label: stage, count: String(count), active: false,
          select: () => filterStage(stage),
        }))} />
    </div>}
    {actions.map(action => <Button key={action} size="sm" variant="outline" loading={progress === action}
      disabled={busy || blocks(action)} onClick={e=>{
        if (e.nativeEvent.isTrusted) void run(action)
      }}>{action}</Button>)}
    {!!selected.length && <Button variant="ghost" size="sm" disabled={busy} onClick={()=>void run()}>
      <RefreshCw className={progress === "refresh" ? "motion-safe:animate-spin" : ""}/>선택 상태 갱신
    </Button>}
    {mixed > 0 && actions.some(action => !action.includes("보류")) && <span className="text-table text-warning-fg">
      분류가 다른 묶음에 속한 주문 {formatCount(mixed)}건은 ‘묶음 확인’에서 분할 여부를 확인하세요.
    </span>}
    {pending > 0 && <span className="text-table text-warning-fg">전송을 요청한 주문 {formatCount(pending)}건은 작업 관리에서 결과를 확인하세요.</span>}
    {message && <span role="status" className="text-table text-muted-foreground">{message}</span>}
    {failure && <Alert variant="destructive" className="w-auto py-1"><AlertDescription>{failure}</AlertDescription></Alert>}
  </>
}
