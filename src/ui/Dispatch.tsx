import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SearchTemplateBar } from "./SearchTemplateBar"
import { classify, type Group } from "@/lib/dispatch"
import { DispatchGrid, dispatchOrders } from "@/bridge/dispatch"
import type { ErpGrid } from "@/bridge/erp-grid"
import { orderStatus } from "@/bridge/order-status"
import { DispatchEditor, type Edit } from "./DispatchEditor"
import { DispatchFlow, DispatchToolbarActions } from "./DispatchFlow"
import { PageHeader } from "./shell/PageHeader"
import type { ErpSearch } from "@/bridge/erp-search"
import { dispatchTitle } from "./dispatch-mode"
import { stages, isDispatchOrder } from "@/lib/dispatch-job"

type Settings = { groups: Group[]; group: string; tab: string }
function load(key: string): Settings {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null")
    if (Array.isArray(value?.groups)) return value
  } catch { /* 새 그룹으로 시작 */ }
  return { groups: [], group: "", tab: "" }
}

export function Dispatch({ account, source, search, children }: {
  account: string; source: ErpGrid; search: ErpSearch; children: (grid: DispatchGrid) => ReactNode
}) {
  const key = account + ":dispatch:1"
  const [{ groups, group, tab }, setSettings] = useState(() => load(key))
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
  const rows = useMemo(() => status ? all.filter(r=>r.entity.ord_status === status) : all,[all,status])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const version = useSyncExternalStore(source.subscribe, source.getVersion)
  const busy = useMemo(() => source.snapshot().loading, [source,version])
  const result = source.resultData
  const query = source.orderQuery
  const active = groups.find(g => g.id === group)
  function save(groups: Group[], group: string, tab: string) {
    setSelection([])
    const settings = { groups, group, tab }
    try { localStorage.setItem(key, JSON.stringify(settings)); warn("") }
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
      setError("주문 검색 조건을 확인하지 못했습니다. 다시 검색하세요.")
      setLoading(false)
      return
    }
    const timer = setTimeout(() => dispatchOrders(account, {...query,status:[...stages]}, ctrl.signal).then(data => {
      if (!ctrl.signal.aborted) setRows(data.filter(isDispatchOrder))
    }).catch(e => {
      if (!ctrl.signal.aborted) setError(e.message || "주문을 조회할 수 없습니다.")
    }).finally(() => { if (!ctrl.signal.aborted) setLoading(false) }), 150)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [query, result, busy, account])
  const { items, counts } = useMemo(() => classify(rows, active?.templates ?? []), [rows, active])
  const overlap = items.filter(i => i.matches.length > 1).length
  const mixed = items.filter(i => i.mixed).length
  const tabs: [string,string,number][] = [["", "전체", rows.length]]
  if (active) {
    for (const t of active.templates) tabs.push([t.id,t.name,counts.get(t.id) ?? 0])
    tabs.push(["other","미분류", items.filter(i => !i.matches.length).length])
    if (overlap || tab === "overlap") tabs.push(["overlap","중복",overlap])
    if (mixed || tab === "mixed") tabs.push(["mixed","묶음 확인",mixed])
  }
  const grid = useMemo(() => {
    const subset = items.filter(i => !tab || (tab === "other" ? !i.matches.length : tab === "overlap" ? i.matches.length > 1
      : tab === "mixed" ? i.mixed : i.matches.some(m => m.id === tab)))
    return new DispatchGrid(source, subset.map(({row,matches,mixed}) => ({
      dispatch_mixed:mixed, dispatch_overlap:matches.length > 1,
      ...row.entity, dispatch_templates: matches.map(m => m.name).join(" · ") || (active ? "미분류" : "—"),
    })), loading || busy,selection,{account,publish:(fresh,ids)=>{setRows(fresh);setSelection(ids)}})
  }, [items, tab, source, loading, busy, active,selection,account])
  useEffect(() => {
    grid.attach()
    return () => grid.detach()
  }, [grid])
  const open = (tab: string) => save(groups,group,tab)
  return <>
    <PageHeader search={search} title={dispatchTitle + " β"} total={grid.snapshot().totalItems}
      statuses={["",...stages].map(value=>({
        label:value || "전체", active:status === value,
        tone:orderStatus(value)?.tone, hint:orderStatus(value)?.meaning,
        urgent:orderStatus(value)?.level === "hold",
        count:String(all.filter(r=>!value || r.entity.ord_status === value).length),
        select:()=>{setSelection([]);setStatus(value)},
      }))} onReset={()=>{setSelection([]);setStatus("")}}>
      <SearchTemplateBar groups={groups} active={active} value={tab} pending={loading || !!error}
        choices={tabs.map(([id,name,count])=>({id,name,count}))}
        selectGroup={id=>save(groups,id,"")} select={open}
        editGroup={group=>setEdit({kind:"group",group})}
        add={group=>setEdit({kind:"template",group})}
        edit={(group,id)=>setEdit({kind:"template",group,template:group.templates.find(t=>t.id===id)})}/>
      {error && <p role="alert" className="px-5 py-2 text-warning-fg">{error}</p>}
    {warning && <p role="alert" className="px-5 py-2 text-warning-fg">{warning}</p>}
    {!!(overlap || mixed) && <div role="status" className="flex items-center gap-3 bg-warning-bg px-5 py-2 text-table text-warning-fg">
      <AlertTriangle className="size-4"/>
      {!!overlap && <>주문 {overlap}건이 여러 탭에 표시됩니다.<Button variant="outline" size="xs" onClick={() => open("overlap")}>중복 보기</Button></>}
      {!!mixed && <Button variant="outline" size="xs" onClick={() => open("mixed")}>분류가 다른 묶음 확인 · {mixed}행</Button>}
    </div>}
    </PageHeader>
    <DispatchToolbarActions.Provider value={<DispatchFlow account={account} grid={grid} update={update}/>}>
      {children(grid)}
    </DispatchToolbarActions.Provider>
    {edit && <DispatchEditor edit={edit} rows={rows} groups={groups} save={save} close={() => setEdit(undefined)}/>}
  </>
}
