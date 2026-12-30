import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { DispatchTabs, type DispatchTab } from "./DispatchTabs"
import { classify, readSettings, type Settings, type Template } from "@/lib/dispatch"
import { DispatchGrid, dispatchOrders } from "@/bridge/dispatch"
import type { ErpGrid } from "@/bridge/erp-grid"
import { orderStatus } from "@/bridge/order-status"
import { DispatchEditor, type Edit } from "./DispatchEditor"
import { DispatchFlow, DispatchToolbarActions } from "./DispatchFlow"
import { PageHeader } from "./shell/PageHeader"
import type { ErpSearch } from "@/bridge/erp-search"
import { dispatchTitle } from "./dispatch-mode"
import { stages, isDispatchOrder } from "@/lib/dispatch-job"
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
  const [selection, setSelection] = useState<string[]>([])
  const update = useCallback((fresh:typeof all, selected:string[]) => {
    const byId = new Map(fresh.map(r=>[r.id,r]))
    setSelection(selected)
    setRows(prev=>prev.map(r=>byId.get(r.id) ?? r).filter(isDispatchOrder))
  },[])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [round, setRound] = useState(0)
  const version = useSyncExternalStore(source.subscribe, source.getVersion)
  const busy = useMemo(() => source.snapshot().loading, [source,version])
  const result = source.resultData
  const query = source.orderQuery
  function save(templates: Template[], tab: string) {
    setSelection([])
    const settings = { templates, tab }
    try { localStorage.setItem(account + ":dispatch:2", JSON.stringify(settings)); warn("") }
    catch { warn("설정을 저장하지 못했습니다. 이 화면에서만 유지됩니다.") }
    setSettings(settings)
    setEdit(undefined)
  }
  useEffect(() => {
    const ctrl = new AbortController()
    setSelection([])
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
  const grid = useMemo(() => {
    const subset = items.filter(i => !tab || (tab === "other" ? !i.matches.length : tab === "overlap" ? i.matches.length > 1
      : tab === "mixed" ? i.mixed : i.matches.some(m => m.id === tab)))
    return new DispatchGrid(source, subset.map(({row,matches,mixed}) => ({
      dispatch_mixed:mixed, dispatch_overlap:matches.length > 1,
      ...row.entity, dispatch_templates: matches.map(m => m.name).join(" · ") || (templates.length ? "미분류" : "—"),
    })), loading || busy,selection,{account,publish:(fresh,ids)=>{setRows(fresh);setSelection(ids)}},
      error ? {message:error,reload:query ? ()=>setRound(n=>n+1) : undefined} : undefined)
  }, [items, tab, source, loading, busy, templates,selection,account,error,query])
  useEffect(() => {
    grid.attach()
    return () => grid.detach()
  }, [grid])
  const open = (tab: string) => save(templates,tab)
  const current = templates.find(t => t.id === tab)
  const pending = loading || !!error
  return <>
    <PageHeader search={search} title={dispatchTitle + " β"} total={error ? null : grid.snapshot().totalItems}
      statuses={["",...stages].map(value=>({
        label:value || "전체", active:status === value,
        tone:orderStatus(value)?.tone, hint:orderStatus(value)?.meaning,
        urgent:/보류/.test(value),
        count:pending ? "–" : String(all.filter(r=>!value || r.entity.ord_status === value).length),
        select:()=>{setSelection([]);setStatus(value)},
      }))} onReset={()=>{setSelection([]);setStatus("")}}/>
    <DispatchToolbarActions.Provider value={<DispatchFlow account={account} grid={grid} update={update}/>}>
      {children(grid, <div className="shrink-0">
        <DispatchTabs tabs={tabs} value={tab} pending={pending} select={open} add={()=>setEdit({})}
          edit={current && (()=>setEdit({template:current}))} remove={current && (()=>setEdit({template:current,removing:true}))}/>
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
