import { useEffect, useMemo, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { FileSpreadsheet, X, CheckCircle2, Truck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { confirmFocus } from "./confirm-focus"
import { Checkbox } from "@/components/ui/checkbox"
import { CjReprint, ShipmentReview } from "./ShipmentReview"
import { ShipmentReceipt, type ReceiptStatus } from "./ShipmentReceipt"
import { ShipmentProblem } from "./ShipmentProblem"
import { carriers } from "@/lib/carriers"
import { noSkip, ShipmentIssue, type Choice } from "@/lib/shipment-issue"
import { workTabKey } from "@/bridge/erp-shell"
import { erpDialogOpen } from "@/bridge/quick-actions"
import { isDispatchAccount } from "./dispatch-mode"
import { logenQuantityEnabled } from "@/lib/table-settings"
import { checkShipment, checkUpload, downloadFile, installShipments, shipmentType, submitShipment, type OrderBatch } from "@/bridge/shipment"
import { match, newCjLabels, reviewOrders, type Label, type Round } from "@/lib/shipment"
import { cjReprint, deliveryRows, prepareOrders, readLabels, readLogen } from "@/lib/shipment-xlsx"
import { withoutBundles } from "@/lib/shipment-upload"
import { assessRounds, fileTime, type Assessment } from "@/lib/logen"
import { parcels, shipmentPlan, type MemoJob } from "@/lib/split-shipment"
import { finishNotes, prepareNotes } from "@/bridge/split-shipment"

type Action = (skip:ReadonlySet<string>) => Promise<void>
type Problem = { issue:ShipmentIssue; skip:ReadonlySet<string>; retry:Action }

function Panel({ initial, warning, source, minimize, finish, expected, continueWith }: {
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
  const [submitted,setSubmitted] = useState<{rows:Label[];ids:string[];bundles:number;removed:Set<string>}>()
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
  const reviewing = !!results.length && !sent && receipt===undefined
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
    setSubmitted({rows,ids:choices,bundles:bundles.length,removed})
    const manual = splits.filter(s=>skip.has("memo:"+s.bundle))
    setMessage([removed.size ? "뺀 묶음 "+[...removed].join(", ")+"은 따로 처리하세요." : "",
      manual.length ? "추가 송장은 직접 기록하세요. "+manual.map(s=>"묶음 "+s.bundle+" · "+s.extras.join(", ")).join(" / ") : ""].filter(Boolean).join(" "))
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
        new Set(choices).size === choices.length)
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
      if (chosen) {
        setRound(chosen.round)
        await compare(batch,chosen.round.rows,chosen.ids,chosen.added,skip.size>0)
      } else {
        setMessage("출력 시각이나 주문 내용만으로 차수를 확정하기 어렵습니다. 출력 내역을 확인하세요.")
      }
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

  return <div ref={panel} className={`flex max-h-[88vh] max-w-[94vw] flex-col text-body text-foreground ${reviewing ? "w-[960px]" : "w-[648px]"}`}>
    <header className="flex items-center gap-3 px-5 py-4">
      <Truck className="size-5" />
      <div className="min-w-0 flex-1">
        <h2 className="text-title font-semibold">{batch?.carrier} 송장 등록{sent > 0 && round && " · " + round.number + "차"}</h2>
        {batch && <p className="truncate text-table text-muted-foreground" title={batch.name}>주문 {batch.count}행 · 묶음 {groups.length}건　{batch.name}</p>}
      </div>
      <Button size="icon-sm" variant="ghost" aria-label="닫기" disabled={busy && receipt===undefined} onClick={canFinish ? finish : minimize}><X /></Button>
    </header>
    <div className={reviewing ? "flex min-h-0 flex-col" : "min-h-0 overflow-auto px-5 pb-5"}>
      {message && <p className="m-3 rounded-md bg-warning-bg p-3 text-warning-fg" role="alert">{message}</p>}
      {problem && <div className={reviewing ? "m-3" : "mb-3"}><ShipmentProblem issue={problem.issue} busy={busy} choose={resolve} cancel={()=>setProblem(undefined)}/></div>}
      {receipt!==undefined ? <ShipmentReceipt status={receipt} total={total} check={()=>void checkReceipt()}/> :
      sent ? <div className="space-y-3 py-6 text-center" role="status">
        <CheckCircle2 className="mx-auto size-8 text-success-fg" />
        <h3 className="text-title font-semibold">{verified ? "묶음 "+total+"건의 송장 반영을 확인했습니다" :
          total > sent ? "송장 "+sent+"건을 묶음 "+total+"건에 접수했습니다"
            : "배송정보 "+sent+"건을 접수했습니다"}</h3>
        {!!noteCount && (busy ? <p>대표 송장 반영을 확인하고 추가 송장을 주문 메모에 기록하고 있습니다.</p>
          : <p>분할 포장 메모 {noteCount-notes.length} / {noteCount}건 저장 확인</p>)}
        {!!notes.length && !busy && <div className="space-y-2 rounded-md bg-warning-bg p-3 text-warning-fg">
          <p>대표 송장 반영 또는 메모 저장을 확인하지 못했습니다.</p>
          {notes.map(n=><p key={n.bundle}>대표 {n.primary} · 추가 {n.extras.join(", ")}</p>)}
          <Button {...confirmFocus} variant="outline" onClick={()=>void retryNotes()}>송장 재접수 없이 메모 다시 확인</Button>
        </div>}
        <p>작업 관리 → 엑셀 작업에서 최종 성공 여부를 확인하세요.</p>
        {separate && <CjReprint count={reprint.length} download={downloadRemaining}/>}
        {pending.length > reprint.length && <p className="text-warning-fg">그 밖의 미연결 묶음 {pending.length-reprint.length}건은 따로 처리하세요.</p>}
      </div> : <>
        <input ref={picker} type="file" accept=".xlsx" className="hidden" disabled={busy}
          onChange={e => { load(e.currentTarget.files, e.nativeEvent.isTrusted); e.currentTarget.value = "" }} />
        {!results.length ? <>
          {!!used.size && <div className="mb-4"><CjReprint ready count={groups.length} download={downloadRemaining}/></div>}
          {batch && rounds.length ? <>
            <div className="mb-3 flex items-center justify-between">
              <b>이번 주문을 출력한 차수를 선택하세요</b>
              <Button size="sm" variant="outline" disabled={busy} onClick={()=>resetResults()}>파일 변경</Button>
            </div>
            <div className="space-y-2">
              {rounds.map(({round:item,ids:choices,delay,added},i)=>{
                const blocked = item.rows.filter(r=>r.problem).length
                const exact = choices.filter(Boolean).length
                return <Button key={i} variant="outline" disabled={busy} className="h-auto w-full justify-between gap-3 py-3 text-left"
                  onClick={e=>{if (e.nativeEvent.isTrusted) void run(async()=>{setRound(item);await compare(batch,item.rows,choices,added,batch.groups.some(g=>g.excluded))})}}>
                  <strong>{item.number}차</strong>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{item.file || "파일명 없음"}</span>
                    <span className="text-table text-muted-foreground">{item.time} · 출력 {item.rows.length}건 · 일치 {exact}건
                      {Number.isFinite(delay) && (delay < 0 ? " · 주문 파일 생성 전" : " · 생성 후 "+Math.floor(delay/60000)+"분")}
                    </span>
                  </span>
                  {!!blocked && <span className="text-warning-fg">접수 제외 {blocked}건</span>}
                  <span>선택</span>
                </Button>
              })}
            </div>
          </> : <Button variant="outline" type="button" disabled={busy} className="h-auto w-full flex-col rounded-lg bg-field px-4 py-9"
            onClick={() => picker.current?.click()} onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); load(e.dataTransfer.files, e.nativeEvent.isTrusted) }}>
            <FileSpreadsheet className="mb-1 size-7 text-success-fg" />
            <strong>{batch ? carriers[batch.carrier].resultName : "플레이오토 CJ·로젠 주문 파일"}을 놓으세요</strong>
            <span className="text-muted-foreground">또는 클릭해서 엑셀 파일 선택 (.xlsx)</span>
          </Button>}
          {batch && !expected && <label className="mt-4 flex items-center gap-2">
            <Checkbox checked={auto} disabled={busy} onCheckedChange={v => setAuto(v === true)} />
            {logen ? "모든 묶음이 정확히 일치하면 바로 접수" : "송장과 묶음이 모두 일대일로 일치하면 바로 접수"}
          </label>}
          <p className="mt-2 text-table text-muted-foreground">{batch
            ? "이름·전화번호·주소를 함께 비교합니다. 기존 송장은 덮어쓰지 않습니다."
            : "원본 주문 파일을 먼저 선택한 뒤 택배사 결과 파일을 불러오세요."}</p>
        </> : <ShipmentReview rows={results} {...review} ids={ids} round={round}
          packages={packages} choosePrimary={(id,n)=>{setProblem(undefined);setPreferred(prev=>({...prev,[id]:n}))}}
          busy={busy} reset={()=>resetResults(logen)} change={(index,id,approved)=>{
            const current=packages.get(id)
            if (current) setPreferred(prev=>({...prev,[id]:current.primary}))
            setMessage("")
            setProblem(undefined)
            if (review.packs.has(results[index].tracking))
              setResults(results.map((r,i)=>i===index ? {...r,approved} : r))
            setIds(ids.map((v,i)=>i===index ? id : v))
          }} />}
      </>}
    </div>
    <footer className="face-panel flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-b-lg bg-background px-5 py-3">
      {busy && receipt===undefined && <span role="status">{sent ? "메모 확인 중…" : results.length ? "송장 검증 중…" : "엑셀 읽는 중…"}</span>}
      {!sent && batch && <Button variant="ghost" disabled={busy || receipt==="checking"} className="text-muted-foreground" onClick={finish}>작업 지우기</Button>}
      <div className="mr-auto text-table text-muted-foreground" aria-live="polite">
        {reviewing && review.selectedCount > packages.size && <p className="text-info-fg">합포장 포함 · 묶음 {review.selectedCount}건에 등록합니다.</p>}
        {reviewing && extras>0 && <p className="text-info-fg">대표 송장만 접수하고 추가 송장 {extras}개는 주문 메모에 남깁니다.</p>}
        {reviewing && !!undecided && <span className="text-warning-fg">배송 방식을 선택하고 승인하세요. </span>}
        {reviewing && separate && <span>별도 발송 {reprint.length}묶음은 접수 후 추가 출력합니다. </span>}
        {reviewing && !undecided && pending.length>reprint.length && <span>미연결 주문 {pending.length-reprint.length}건은 접수에서 제외됩니다.</span>}
        {reviewing && locked > 0 && <span> 기존 송장 {locked}건 제외</span>}
        {reviewing && review.excluded > 0 && <span> 문제가 있어 뺀 묶음 {review.excluded}건</span>}
      </div>
      <Button {...(canFinish && !busy && !notes.length && confirmFocus)}
        disabled={busy && receipt===undefined} variant="outline" onClick={canFinish || !batch ? finish : minimize}>{canFinish || !batch ? "닫기" : receipt!==undefined ? "최소화" : "나중에 등록"}</Button>
      {reviewing && batch && <Button {...(!busy && !undecided && packages.size > 0 && confirmFocus)} disabled={busy || !!undecided || !packages.size}
        onClick={e=>{if(e.nativeEvent.isTrusted) void run(()=>send(batch,results,ids))}}>송장 {packages.size}건 접수</Button>}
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
  dialog.className = "m-auto w-fit max-w-[94vw] rounded-lg bg-background p-0 shadow-elev-3 backdrop:bg-overlay"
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
      <Panel {...{initial:task.initial,warning:task.warning,source:task.source,expected:task.expected}} continueWith={ids=>{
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
    if (warning) window.alert(warning)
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
