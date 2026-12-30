import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { DispatchTabs, type DispatchTab } from "./DispatchTabs"
import { classify, dispatchScope, readSettings, rememberDispatch, validDispatchPicks, type DispatchPicks, type Settings, type Template } from "@/lib/dispatch"
import { DispatchGrid, dispatchOrders } from "@/bridge/dispatch"
import type { ErpGrid } from "@/bridge/erp-grid"
import { orderStatusChip } from "@/bridge/order-status"
import { DispatchEditor, type Edit } from "./DispatchEditor"
import { DispatchFlow, DispatchToolbarActions } from "./DispatchFlow"
import { PageHeader } from "./shell/PageHeader"
import type { ErpSearch } from "@/bridge/erp-search"
import { dispatchTitle } from "./dispatch-mode"
import { stageCounts, stages, isDispatchOrder } from "@/lib/dispatch-job"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { formatCount } from "@/lib/utils"

// 그룹을 쓰던 설정(:1)은 지우지 않고 남겨 둔다.
function load(account: string): Settings {
  try { return readSettings(localStorage.getItem(account + ":dispatch:2"), localStorage.getItem(account + ":dispatch:1")) }
  catch { return { templates: [], tab: "" } }
}

export function Dispatch({ account, source, search, children }: {
  account: string; source: ErpGrid; search: ErpSearch; children: (grid: DispatchGrid, tabs: ReactNode) => ReactNode
}) {
  const [{ templates, tab }, setSettings] = useState(() => load(account))
  const [edit, setEdit] = useState<Edit>()
  const [warning, warn] = useState("")
  const [all, setRows] = useState<Awaited<ReturnType<typeof dispatchOrders>>>([])
  const [status, setStatus] = useState("")
  const [picks, setPicks] = useState<DispatchPicks>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [round, setRound] = useState(0)
  const version = useSyncExternalStore(source.subscribe, source.getVersion)
  const busy = useMemo(() => source.snapshot().loading, [source,version])
  const result = source.resultData
  const query = source.orderQuery
  function save(next: Template[], tab: string) {
    // 탭의 분류 조건이 달라졌을 때는 이전 분류로 고른 주문을 넘기지 않는다.
    if (next !== templates) setPicks(new Map())
    const settings = { templates: next, tab }
    try { localStorage.setItem(account + ":dispatch:2", JSON.stringify(settings)); warn("") }
    catch { warn("설정을 저장하지 못했습니다. 이 화면에서만 유지됩니다.") }
    setSettings(settings)
    setEdit(undefined)
  }
  useEffect(() => {
    const ctrl = new AbortController()
    setPicks(new Map())
    setLoading(true)
    setRows([])
    setError("")
    if (busy) return
    if (!query) {
      setError("주문 검색 조건을 확인하지 못했습니다. 위에서 다시 검색하세요.")
      setLoading(false)
      return
    }
    const timer = setTimeout(() => dispatchOrders(account, {...query,status:[...stages]}, ctrl.signal).then(data => {
      if (!ctrl.signal.aborted) setRows(data.filter(isDispatchOrder))
    }).catch(e => {
      if (!ctrl.signal.aborted) setError(e.message || "주문을 조회할 수 없습니다.")
    }).finally(() => { if (!ctrl.signal.aborted) setLoading(false) }), 150)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [query, result, busy, account, round])
  // 묶음의 상품이 서로 다른 상태여도 분류가 갈리지 않게 전체에서 나눈 뒤 상태로 거른다.
  const totals = useMemo(() => [{ stage:"", count:all.length }, ...stageCounts(all.map(row => row.entity))], [all])
  const classified = useMemo(() => classify(all, templates).items, [all, templates])
  const items = useMemo(() => status ? classified.filter(i => i.row.entity.ord_status === status) : classified, [classified, status])
  const overlap = items.filter(i => i.matches.length > 1).length
  const mixed = items.filter(i => i.mixed).length
  const tabs: DispatchTab[] = [{ id:"", name:"전체", count:items.length },
    ...templates.map(t => ({ id:t.id, name:t.name, count:items.filter(i => i.matches.includes(t)).length, saved:true }))]
  if (templates.length) {
    tabs.push({ id:"other", name:"미분류", count:items.filter(i => !i.matches.length).length })
    if (overlap || tab === "overlap") tabs.push({ id:"overlap", name:"중복", count:overlap, alert:true })
    if (mixed || tab === "mixed") tabs.push({ id:"mixed", name:"묶음 확인", count:mixed, alert:true })
  }
  const subset = useMemo(() => items.filter(i => !tab || (tab === "other" ? !i.matches.length : tab === "overlap" ? i.matches.length > 1
    : tab === "mixed" ? i.mixed : i.matches.some(m => m.id === tab))), [items, tab])
  const scope = useMemo(() => subset.map(i => i.row), [subset])
  const {selected, excluded} = useMemo(() => dispatchScope(picks, tab, scope), [picks, tab, scope])
  const publish = useCallback((fresh: typeof all, ids: string[]) => {
    setPicks(prev => validDispatchPicks(rememberDispatch(prev,tab,scope,ids), all, fresh))
    setRows(fresh)
  }, [all, tab, scope])
  const update = useCallback((fresh: typeof all, ids: string[]) => {
    const byId = new Map(fresh.map(r=>[r.id,r]))
    publish(all.map(r=>byId.get(r.id) ?? r).filter(isDispatchOrder), ids)
  }, [all, publish])
  const grid = useMemo(() => {
    return new DispatchGrid(source, subset.map(({row,matches,mixed}) => ({
      dispatch_mixed:mixed, dispatch_overlap:matches.length > 1,
      ...row.entity, dispatch_templates: matches.map(m => m.name).join(" · ") || (templates.length ? "미분류" : "—"),
    })), loading || busy,selected,{account,publish},
      error ? {message:error,reload:query ? ()=>setRound(n=>n+1) : undefined} : undefined)
  }, [subset, source, loading, busy, templates, selected, account, publish, error, query])
  useEffect(() => {
    grid.attach()
    return () => grid.detach()
  }, [grid])
  // 체크는 표 안에서 바로 바뀐다. 이동 직전 한 번만 읽고, 우클릭 때문에 잠시 선택한 행은 기억하지 않는다.
  const remember = () => {
    const ids = grid.contextOnly() ? [] : grid.selectedIds()
    setPicks(prev => rememberDispatch(prev, tab, scope, ids))
  }
  const open = (next: string) => { remember(); save(templates,next) }
  const filterStage = (value: string) => { remember(); setStatus(value) }
  const current = templates.find(t => t.id === tab)
  const pending = loading || !!error
  return <>
    <PageHeader search={search} title={dispatchTitle + " β"} total={error ? null : grid.snapshot().totalItems}
      statuses={totals.map(({ stage: value, count }) => ({
        label:value || "전체", active:status === value,
        ...orderStatusChip(value),
        count:pending ? "–" : String(count),
        select:()=>filterStage(value),
      }))} onReset={()=>{setPicks(new Map());setStatus("")}}/>
    <DispatchToolbarActions.Provider value={<DispatchFlow key={JSON.stringify([account, tab, status])} account={account} grid={grid} update={update} filterStage={filterStage}/>}>
      {children(grid, <div className="shrink-0">
        <DispatchTabs tabs={tabs} value={tab} pending={pending} select={open} add={()=>setEdit({})}
          edit={current && (()=>setEdit({template:current}))} remove={current && (()=>setEdit({template:current,removing:true}))}/>
        {excluded > 0 && !pending && <p role="status" className="mt-1 flex flex-wrap items-center gap-x-2 text-label text-muted-foreground">
          이 탭에서 선택한 {formatCount(excluded)}건은 현재 조건과 달라 처리에서 제외됩니다.
          {status && <Button variant="link" size="xs" onClick={() => filterStage("")}>전체 상태 보기</Button>}
        </p>}
        {warning && <Alert variant="warning" className="mt-2"><AlertDescription>{warning}</AlertDescription></Alert>}
        {!!(overlap || mixed) && <div className="mt-2 flex flex-wrap items-center gap-2">
          <Alert variant="warning" className="w-auto min-w-60 flex-1 py-2"><AlertDescription>
            {[overlap && `주문 ${formatCount(overlap)}건이 여러 탭에 표시됩니다.`, mixed && `한 묶음인데 분류가 다른 주문이 ${formatCount(mixed)}건 있습니다.`].filter(Boolean).join(" ")}
          </AlertDescription></Alert>
          {!!overlap && <Button variant="outline" size="sm" onClick={() => open("overlap")}>중복 보기</Button>}
          {!!mixed && <Button variant="outline" size="sm" onClick={() => open("mixed")}>묶음 확인</Button>}
        </div>}
      </div>)}
    </DispatchToolbarActions.Provider>
    {edit && <DispatchEditor edit={edit} rows={all} pending={pending} templates={templates} save={save} close={() => setEdit(undefined)}/>}
  </>
}
