import { useEffect, useMemo, useRef, useState } from "react"
import { notify } from "@/lib/ask"
import { createRoot } from "react-dom/client"
import { Loader2, X } from "@/components/icons"
import { formatCount } from "@/lib/utils"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { confirmFocus } from "./confirm-focus"
import { ShipmentReview } from "./ShipmentReview"
import { ShipmentDrop, ShipmentFiles, ShipmentItems, ShipmentNotice, ShipmentRounds } from "./ShipmentViews"
import { noSkip, ShipmentIssue, type Choice } from "@/lib/shipment-issue"
import { workTabKey } from "@/bridge/erp-shell"
import { erpDialogOpen } from "@/bridge/quick-actions"
import { isDispatchAccount } from "./dispatch-mode"
import { logenQuantityEnabled } from "@/lib/table-settings"
import { checkShipment, checkUpload, downloadFile, installShipments, shipmentType, submitShipment, type OrderBatch } from "@/bridge/shipment"
import { goodsDifferences, match, newCjLabels, reviewOrders, type Label, type Round } from "@/lib/shipment"
import { cjReprint, deliveryRows, prepareOrders, readLabels, readLogen } from "@/lib/shipment-xlsx"
import { withoutBundles } from "@/lib/shipment-upload"
import { assessRounds, fileTime, type Assessment } from "@/lib/logen"
import { parcels, shipmentPlan, type MemoJob, type Parcel } from "@/lib/split-shipment"
import { finishNotes, prepareNotes } from "@/bridge/split-shipment"

type ReceiptStatus = "waiting" | "unknown" | "checking" | "failed" | number
type Action = (skip:ReadonlySet<string>) => Promise<void>
type Problem = { issue:ShipmentIssue; skip:ReadonlySet<string>; retry:Action }

export function ShipmentPanel({ initial, warning, source, minimize, finish, expected, continueWith }: {
  source?: File
  expected?: string[]
  continueWith:(ids:string[])=>void
  initial?: OrderBatch; warning?: string; minimize: () => void; finish: () => void
}) {
  const [batch, setBatch] = useState(initial)
  const [used,setUsed] = useState(new Set<string>())
  const [results, setResults] = useState<Label[]>([])
  const [rounds,setRounds] = useState<Assessment[]>([])
  const [round,setRound] = useState<Round>()
  const [ids, setIds] = useState<string[]>([])
  const [preferred,setPreferred] = useState<Record<string,string>>({})
  const [notes,setNotes] = useState<MemoJob[]>([])
  const [noteCount,setNoteCount] = useState(0)
  const packages = parcels(results,ids,preferred)
  const extras = ids.filter(Boolean).length - packages.size
  const [auto, setAuto] = useState(!!initial && !expected)
  const [message, setMessage] = useState(warning)
  const [sent, setSent] = useState(0)
  // 실제로 업로드한 내용. 뺀 묶음이 있으면 화면의 연결 상태와 다르다.
  const [submitted,setSubmitted] = useState<{rows:Label[];ids:string[];bundles:number;removed:Set<string>;manual:Parcel[]}>()
  const [verified, setVerified] = useState(false)
  const [receipt, setReceipt] = useState<ReceiptStatus>()
  const [busy, setBusy] = useState(false)
  const [problem,setProblem] = useState<Problem>()
  const picker = useRef<HTMLInputElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [suspended,setSuspended] = useState(false)
  const lock = useRef(false)
  const groups = batch?.groups ?? []
  const review = useMemo(()=>reviewOrders(groups,results,ids),[groups,results,ids])
  const {pending,locked,undecided} = review
  const reprint = review.reprint.filter(g=>!submitted?.removed.has(g.id))
  const total = submitted?.bundles ?? review.selectedCount
  const separate = reprint.length > 0
  const canFinish = !!sent && !separate
  const reviewing = !!results.length && !sent && receipt===undefined && !problem
  const logen = batch?.carrier === "로젠택배"

  // showModal 상태에서는 뒤에 뜬 플토 확인 창을 조작할 수 없다. 같은 작업으로만 돌아온다.
  useEffect(()=>{
    if (receipt!=="waiting" && !suspended) return
    const el=panel.current
    const dialog=el?.closest("dialog")
    if (!el || !dialog) return
    const timer=window.setInterval(()=>{
      if (el.closest("[hidden]") || batch?.account!==workTabKey()) {
        setSuspended(false)
        clearInterval(timer)
        return
      }
      if (erpDialogOpen()) {
        if (dialog.open) {
          dialog.close()
          setSuspended(true)
        }
      } else if (suspended) {
        if (!dialog.open) dialog.showModal()
        setSuspended(false)
      }
    },250)
    return ()=>clearInterval(timer)
  },[receipt,suspended,batch])

  function resetResults(keepRounds = false) {
    setPreferred({})
    setIds([])
    setResults([])
    setRound(undefined)
    if (!keepRounds) setRounds([])
    setMessage("")
    setProblem(undefined)
    setAuto(false)
  }

  function downloadRemaining() {
    if (!batch?.cj || batch.account!==workTabKey()) return setMessage("로그인 계정과 주문 원본을 확인하세요.")
    try {
      const next = cjReprint(batch.cj, sent ? reprint : batch.groups)
      const name = sent ? "CJ대한통운 추가출력_"+Date.now()+".xlsx" : batch.name
      downloadFile(next.bytes,name)
      if (!sent) return
      setUsed(new Set([...used,...results.map(r=>r.tracking)]))
      if (expected) continueWith(next.groups.map(g=>g.id))
      setBatch({...batch,name,groups:next.groups,count:next.count,cj:next.cj})
      setSent(0)
      setSubmitted(undefined)
      setVerified(false)
      resetResults()
    } catch (error) { setMessage(error instanceof Error ? error.message : "CJ 양식을 만들지 못했습니다.") }
  }

  async function run(action: Action, skip = noSkip) {
    if (lock.current || sent || receipt!==undefined) return
    lock.current = true
    setBusy(true)
    setMessage("")
    setProblem(undefined)
    try { await action(skip) }
    catch (e) {
      if (e instanceof ShipmentIssue) setProblem({issue:e,skip,retry:action})
      else setMessage(e instanceof Error ? e.message : "파일과 엑셀 작업 내역을 확인하세요.")
    }
    finally { lock.current = false; setBusy(false) }
  }

  function resolve(choice:Choice) {
    if (problem) void run(problem.retry,new Set([...problem.skip,...choice.skip]))
  }

  async function send(order: OrderBatch, all: Label[], selected: string[], skip = noSkip) {
    if (expected && !sameBundles(order,expected)) throw Error("출고 작업의 묶음번호와 주문 파일이 다릅니다.")
    if (all.some(r=>used.has(r.tracking))) throw Error("이전 접수에 사용한 송장입니다.")
    const {rows,ids:choices} = withoutBundles(order.groups,all,selected,skip)
    const {pairs,splits} = shipmentPlan(order.carrier,rows,choices,preferred)
    if (!pairs.length) throw Error("접수할 송장이 없습니다.")
    const bundles = deliveryRows(pairs,order.carrier,{groups:order.groups,rows}).map(row=>row[2])
    const removed = new Set(order.groups.filter(g=>skip.has("bundle:"+g.id)).map(g=>g.id))
    let jobs:MemoJob[]
    try {
      if (!skip.has("check:off")) await checkUpload(order,bundles)
      jobs = await prepareNotes(order.account,splits,skip)
    } catch (e) {
      // 접수 단계의 문제는 파일을 다시 읽지 않고 접수만 이어 간다.
      if (!(e instanceof ShipmentIssue)) throw e
      setProblem({issue:e,skip,retry:next=>send(order,all,selected,next)})
      return
    }
    setSubmitted({rows,ids:choices,bundles:bundles.length,removed,manual:splits.filter(s=>skip.has("memo:"+s.bundle))})
    setReceipt("waiting")
    let accepted
    try { accepted = await submitShipment(order, pairs, rows) }
    catch (e) { setReceipt(undefined); setSubmitted(undefined); throw e }
    if (!accepted) {
      setNotes(jobs)
      setReceipt("unknown")
      return
    }
    setReceipt(undefined)
    setSent(pairs.length)
    window.dispatchEvent(new Event("whui:shipment-submitted"))
    setNoteCount(jobs.length)
    if (jobs.length) setNotes(await finishNotes(order.account,jobs))
  }

  async function checkReceipt() {
    if (lock.current || !batch || sent || receipt===undefined) return
    lock.current=true
    setReceipt("checking")
    try {
      if (!submitted) return
      const {pairs}=shipmentPlan(batch.carrier,submitted.rows,submitted.ids,preferred)
      const count=await checkShipment(batch,pairs,submitted.rows)
      if (count !== submitted.bundles) { setReceipt(count); return }
      setReceipt(undefined)
      setVerified(true)
      setSent(pairs.length)
      setNoteCount(notes.length)
      window.dispatchEvent(new Event("whui:shipment-submitted"))
    } catch { setReceipt("failed") }
    finally { lock.current=false }
  }

  async function retryNotes() {
    if (lock.current || !batch) return
    lock.current=true
    setBusy(true)
    try {setNotes(await finishNotes(batch.account,notes))}
    finally {lock.current=false;setBusy(false)}
  }

  async function compare(order: OrderBatch, rows: Label[], choices = match(order.groups, rows), added:number[] = [], resolved = false) {
    if (added.length) {
      const originalIds = choices.slice()
      added.forEach(i=>{originalIds[i]=""})
      const originals = parcels(rows,originalIds,{})
      setPreferred(Object.fromEntries(added.map(i=>[choices[i],originals.get(choices[i])!.primary])))
      setMessage("상품명이 다른 송장 "+added.length+"건을 분할 포장으로 연결했습니다. 접수 전에 상품과 대표 송장을 확인하세요.")
    }
    setResults(rows)
    setIds(choices)
    // 송장 하나가 여러 묶음에 연결된 경우에는 반드시 검토 화면을 거친다.
    // 문제를 골라 넘긴 파일도 바로 접수하지 않는다.
    if (!expected && auto && !resolved && !order.groups.some(g=>g.excluded) && choices.length === order.groups.length && choices.every(Boolean) &&
        new Set(choices).size === choices.length && rows.every((row,i)=>{
          const group = order.groups.find(g=>g.id===choices[i])
          return !!group && !goodsDifferences(group,row).length
        }))
      await send(order, rows, choices)
  }

  function load(files: FileList | null, trusted: boolean) {
    const file = files?.[0]
    if (!file || !trusted) return
    void run(async skip => {
      if (files.length !== 1 || !/\.xlsx$/i.test(file.name) || file.size > 16 * 1024 * 1024)
        throw Error("16MB 이하의 .xlsx 파일 하나를 선택하세요.")
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (!batch) {
        const account = workTabKey()
        if (!account) throw Error("로그인 계정을 확인하세요.")
        const {groups, count, carrier, created, cj} = prepareOrders(bytes, "detect", undefined, skip)
        if (!carrier) throw Error("택배사를 확인하세요.")
        const order = { name: file.name, groups, count, account, carrier, created, cj, type: shipmentType() }
        if (expected && !sameBundles(order,expected)) throw Error("출고 작업의 묶음번호와 주문 파일이 다릅니다.")
        setBatch(order)
        return
      }
      if (!logen) {
        const rows = readLabels(bytes,batch.groups,skip)
        const next = used.size ? newCjLabels(batch.groups,rows,used) : rows
        return compare(batch,next,undefined,undefined,skip.size>0)
      }
      const result = readLogen(bytes,skip)
      if (skip.size) setAuto(false)
      const {list,chosen} = assessRounds(batch,result.rounds,fileTime(file.name,result.created))
      setRounds(list)
      if (!chosen) return
      setRound(chosen.round)
      await compare(batch,chosen.round.rows,chosen.ids,chosen.added,skip.size>0)
    })
  }

  // 다운로드 도중 걸린 파일은 창이 열리자마자 다시 읽어 선택지를 보여 준다.
  const opened = useRef(false)
  useEffect(()=>{
    if (!source || opened.current) return
    opened.current = true
    const list = new DataTransfer()
    list.items.add(source)
    load(list.files,true)
  },[])

  const waiting = receipt==="waiting" || receipt==="checking"
  // 접수 버튼을 누르면 무엇이 빠지는지 한 줄로 알려 준다.
  const left = pending.length-review.reprint.length
  const summary = !reviewing ? "" : busy ? "주문 상태를 확인하는 중…" : undecided ? "묶음을 고르지 않은 송장이 "+undecided+"건 있습니다" : [
    review.selectedCount > packages.size && "묶음 "+review.selectedCount+"건에 등록",
    extras>0 && "추가 송장 "+extras+"개는 주문 메모에 기록",
    separate && "묶음 "+reprint.length+"건은 접수 후 새 송장 출력",
    left>0 && "송장 없는 묶음 "+left+"건 제외",
    locked>0 && "이미 송장이 있는 묶음 "+locked+"건 제외",
    review.excluded>0 && "빼기로 한 묶음 "+review.excluded+"건 제외",
  ].filter(Boolean).join(", ")

  function body() {
    if (problem) return <ShipmentNotice tone="warning" title={problem.issue.title} message={problem.issue.message}>
      {!!problem.issue.items.length && <ShipmentItems items={problem.issue.items}/>}
    </ShipmentNotice>
    if (receipt!==undefined) return <ShipmentNotice tone={waiting ? "loading" : "warning"}
      title={receipt==="waiting" ? "플토에 송장을 접수하고 있습니다" : receipt==="checking" ? "주문에 반영된 송장을 조회하고 있습니다" :
        receipt==="failed" ? "주문을 조회하지 못했습니다" : receipt==="unknown" ? "접수됐는지 확인하지 못했습니다" :
        "묶음 "+total+"건 중 "+receipt+"건만 송장이 반영됐습니다"}
      message={receipt==="waiting" ? "창을 최소화해도 계속됩니다. 플토 확인 창이 뜨면 내용을 확인하세요." :
        "같은 송장을 다시 접수하지 마세요. 처리 결과는 작업 관리의 엑셀 작업에도 나옵니다."}/>
    if (sent) return <ShipmentNotice tone="success"
      title={verified ? "묶음 "+total+"건에 송장이 반영됐습니다" : total > sent ? "송장 "+sent+"건을 묶음 "+total+"건에 접수했습니다" : "송장 "+sent+"건을 접수했습니다"}
      message={verified ? "플토 주문에서 송장번호가 일치하는 것을 확인했습니다." : "플토가 처리하는 중입니다. 작업 관리의 엑셀 작업에서 성공했는지 확인하세요."}>
      {separate && <ShipmentItems title="새 송장을 출력할 묶음" items={reprint.map(g=>({name:g.id,details:[g.name+", "+g.product]}))}/>}
      {!!submitted?.removed.size && <ShipmentItems title="접수하지 않은 묶음" items={[...submitted.removed].map(id=>({name:id,details:[review.byId.get(id)?.name ?? ""]}))}/>}
      {!!submitted?.manual.length && <ShipmentItems title="주문 메모에 직접 적을 추가 송장" items={submitted.manual.map(m=>({name:m.bundle,details:[m.extras.join(", ")]}))}/>}
      {!!noteCount && (busy || !notes.length) && <p className="text-muted-foreground">{busy ? "추가 송장을 주문 메모에 기록하고 있습니다" : "추가 송장을 주문 메모 "+noteCount+"건에 기록했습니다"}</p>}
      {!!notes.length && !busy && <ShipmentItems title="메모에 기록하지 못한 추가 송장" items={notes.map(n=>({name:n.bundle,details:["대표 "+n.primary,"추가 "+n.extras.join(", ")]}))}/>}
      {left>0 && <p className="text-muted-foreground">송장 없는 묶음 {left}건은 접수하지 않았습니다.</p>}
    </ShipmentNotice>
    if (results.length) return <ShipmentReview rows={results} {...review} ids={ids} round={round}
      packages={packages} choosePrimary={(id,n)=>setPreferred(prev=>({...prev,[id]:n}))}
      busy={busy} reset={()=>resetResults(logen)} change={(index,id,approved)=>{
        const current=packages.get(id)
        if (current) setPreferred(prev=>({...prev,[id]:current.primary}))
        setMessage("")
        if (review.packs.has(results[index].tracking))
          setResults(results.map((r,i)=>i===index ? {...r,approved} : r))
        setIds(ids.map((v,i)=>i===index ? id : v))
      }}/>
    return <>
      <ShipmentFiles order={batch && {name:batch.name,count:batch.count,bundles:groups.length}}>
        {!!used.size && <p className="mb-2 text-table text-muted-foreground">방금 받은 엑셀을 CJ에 올려 새 송장을 출력한 뒤, 새 상세내역을 넣으세요. <Button variant="link" className="h-auto p-0 text-table" onClick={e=>{if(e.nativeEvent.isTrusted) downloadRemaining()}}>엑셀 다시 받기</Button></p>}
        {batch && rounds.length ? <ShipmentRounds rounds={rounds} busy={busy}
          choose={({round:item,ids:choices,added},trusted)=>{if (trusted) void run(async()=>{setRound(item);await compare(batch,item.rows,choices,added,batch.groups.some(g=>g.excluded))})}}/>
        : <ShipmentDrop carrier={batch?.carrier} busy={busy} inputRef={picker} load={load}/>}
        {batch && !expected && <label className="mt-3 flex items-center gap-2">
          <Checkbox checked={auto} disabled={busy} onCheckedChange={v=>setAuto(v===true)}/>
          수령인·상품·수량이 모두 일치하면 검토 없이 바로 접수
        </label>}
      </ShipmentFiles>
    </>
  }

  /** 접수하지 않고 창을 나가는 동작. 접수 버튼과 떨어뜨려 왼쪽 끝에 둔다. */
  function leave() {
    if (problem) return null
    if (receipt!==undefined) return <>
      <Button variant="outline" onClick={minimize}>최소화</Button>
      {!waiting && <Button variant="ghost" onClick={finish}>작업 지우기</Button>}
    </>
    if (sent) return separate ? <Button variant="outline" disabled={busy} onClick={minimize}>나중에</Button> : null
    return batch && <>
      <Button variant="outline" disabled={busy} onClick={minimize}>나중에 등록</Button>
      <Button variant="ghost" disabled={busy} onClick={finish}>작업 지우기</Button>
    </>
  }

  function actions() {
    if (problem) return <>
      <Button variant="ghost" disabled={busy} onClick={()=>setProblem(undefined)}>취소</Button>
      {problem.issue.choices.map((choice,i)=><Button key={choice.label} variant={i ? "outline" : "default"} disabled={busy}
        onClick={e=>{if(e.nativeEvent.isTrusted) resolve(choice)}}>{choice.label}</Button>).reverse()}
    </>
    if (receipt!==undefined) return <>
      {receipt!=="waiting" && <Button {...(!waiting && confirmFocus)} disabled={waiting} onClick={()=>void checkReceipt()}>송장 반영 조회</Button>}
    </>
    if (sent) return <>
      {!!notes.length && !busy && <Button variant={separate ? "outline" : "default"} onClick={()=>void retryNotes()}>메모 다시 기록</Button>}
      {separate ? <>
        <Button disabled={busy} onClick={e=>{if(e.nativeEvent.isTrusted) downloadRemaining()}}>CJ 추가 출력용 엑셀 받기</Button>
      </> : <Button {...(!busy && !notes.length && confirmFocus)} disabled={busy} variant="outline" onClick={finish}>닫기</Button>}
    </>
    if (!batch) return <Button disabled={busy} variant="outline" onClick={finish}>닫기</Button>
    return <>
      {reviewing && <Button {...(!busy && !undecided && packages.size > 0 && confirmFocus)} disabled={busy || !!undecided || !packages.size}
        onClick={e=>{if(e.nativeEvent.isTrusted) void run(()=>send(batch,results,ids))}}>{busy && <Loader2 className="motion-safe:animate-spin"/>}송장 {formatCount(packages.size)}건 접수</Button>}
    </>
  }

  return <div ref={panel} className={`flex max-h-[88vh] max-w-[94vw] flex-col text-body text-foreground ${reviewing ? "w-[840px]" : "w-[600px]"}`}>
    <header className="flex items-center gap-3 py-3 pr-3 pl-5">
      <h2 className="min-w-0 flex-1 truncate text-title font-semibold">{batch ? batch.carrier+" 송장 등록" : "송장 등록"}</h2>
      <Button size="icon" variant="ghost" aria-label="닫기" disabled={busy && receipt===undefined} onClick={canFinish ? finish : minimize}><X /></Button>
    </header>
    {message && !problem && <p className="mx-5 mb-3 rounded-md bg-warning-bg px-3 py-2 text-warning-fg" role="alert">{message}</p>}
    <div className={reviewing ? "flex min-h-0 flex-col" : "min-h-0 overflow-auto px-5 pt-1 pb-6"}>{body()}</div>
    <footer className="face-panel flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-b-lg bg-background px-5 py-3">
      {leave()}
      <p className={`mr-auto min-w-0 text-table ${undecided ? "text-warning-fg" : "text-muted-foreground"}`} aria-live="polite">{summary}</p>
      {actions()}
    </footer>
  </div>
}

function sameBundles(order:OrderBatch, expected:string[]) {
  const ids = new Set(expected)
  return ids.size === order.groups.length && order.groups.every(g => ids.has(g.id))
}

export function setupShipments(css: string) {
  const host = document.createElement("div")
  const shadow = host.attachShadow({mode:"open"})
  const style = document.createElement("style")
  style.textContent = css
  const dialog = document.createElement("dialog")
  dialog.className = "m-auto w-fit max-w-[94vw] rounded-lg bg-background p-0 shadow-elev-3 enter-dialog backdrop:bg-overlay"
  dialog.setAttribute("aria-label","송장 등록")
  dialog.oncancel = e => { e.preventDefault(); dialog.close() }
  shadow.append(style,dialog)
  document.body.append(host)
  const tasks: {initial?:OrderBatch; warning?:string; source?:File; key:number; account:string|null; expected?:string[]}[] = []
  const downloads: OrderBatch[] = []
  let seq = 0
  const root = createRoot(dialog)
  function show(initial?:OrderBatch, warning?:string, expected?:string[], source?:File) {
    const account = workTabKey()
    if (tasks[0]?.account !== account) tasks.length = 0
    if (expected) {
      const index = tasks.findIndex(t => t.expected?.length === expected.length && expected.every(id=>t.expected?.includes(id)))
      if (index >= 0) tasks.unshift(...tasks.splice(index,1))
      else tasks.unshift({initial:downloads.find(b=>b.account===account && sameBundles(b,expected)),expected,key:++seq,account})
    } else if (initial || warning || !tasks.length) tasks.unshift({initial,warning,source,key:++seq,account})
    root.render(<>{tasks.map((task,i)=><div hidden={i!==0} key={task.key}>
      <ShipmentPanel {...{initial:task.initial,warning:task.warning,source:task.source,expected:task.expected}} continueWith={ids=>{
        // 통합 출고에서 남은 묶음만 다시 선택해도 같은 추가 출력 작업을 연다.
        task.expected=ids
        show()
      }} minimize={()=>dialog.close()} finish={()=>{
        tasks.splice(tasks.indexOf(task),1)
        if (tasks.length && !task.expected) show()
        else { dialog.close(); if (!tasks.length) root.render(null) }
      }} />
    </div>)}</>)
    if (!dialog.open) dialog.showModal()
  }
  installShipments((batch,warning,manual,source)=>{
    if (!manual || !batch) return show(batch,warning,undefined,source)
    // 통합 화면에서는 사용자가 송장 등록을 누를 때까지 파일만 보관한다.
    if (warning) notify("송장 파일을 확인하세요",warning)
    downloads.unshift(batch)
    downloads.splice(8)
    for (const t of [...tasks]) {
      if (t.expected && sameBundles(batch,t.expected)) tasks.splice(tasks.indexOf(t),1)
    }
  },isDispatchAccount,logenQuantityEnabled)
  window.addEventListener("whui:shipments",()=>show())
  window.addEventListener("whui:dispatch-shipments",event=>{
    const ids = (event as CustomEvent).detail
    if (Array.isArray(ids) && ids.length && ids.every(id=>/^\d{16}$/.test(id))) show(undefined,undefined,ids)
  })
}
