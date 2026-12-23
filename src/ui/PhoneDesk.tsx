import {useEffect,useRef,useState} from "react"
import {ChevronDown,ChevronUp,Phone,X} from "lucide-react"
import {Popover,PopoverContent,PopoverTrigger} from "@/components/ui/popover"
import {Button} from "@/components/ui/button"
import {Input,Textarea} from "@/components/ui/input"
import {Checkbox} from "@/components/ui/checkbox"
import {ListButton} from "@/components/ui/list-button"
import {canDismiss,checkAccount,connectOrder,lookup,recentHistory,recentNotes,type Incoming} from "@/bridge/consultation"
import {request,saveMessage,type Feed,type Order,type Session} from "@/bridge/team-memos"
import {loadErpMemos} from "@/bridge/erp-grid"
import {injector} from "@/bridge/erp-shell"
import {OrderStatus} from "./StatusBadge"
import {MemoFooter, MemoHeader, MemoSheet} from "./MemoSheet"
import {cn} from "@/lib/utils"
import {MemoComposer} from "./MemoComposer"

const number=(phone:string)=>phone?.replace(/^(02|0\d{2,3}?)(\d{3,4})(\d{4})$/,"$1-$2-$3") || "발신번호 미표시"
const stamp=(at:number)=>new Date(at).toLocaleString("ko-KR",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"})
const value=(v:unknown)=>String(v??"").trim()
const errorText=(e:unknown)=>e instanceof Error?e.message:"연결 상태를 확인하세요."
type Props={session:Session;feed:Feed;history:boolean;setHistory:(show:boolean)=>void;hideMemo:()=>void;refresh:()=>void}
type Result={orders:Order[];problem?:string}
const find=(session:Session,key:string,manual=false):Promise<Result>=>lookup(session,key,manual)
  .then(orders=>({orders}),e=>({orders:[],problem:errorText(e)}))

export function PhoneDesk({session,feed,history,setHistory,hideMemo,refresh}:Props) {
  const [target,setTarget]=useState("")
  const [calls,setCalls]=useState<Incoming[]>([])
  const [hidden,hide]=useState<Record<string,string>>({})
  const [active,select]=useState<Incoming>()
  const [warning,warn]=useState("")
  const [claiming,claim]=useState(false)
  const [offline,flag]=useState(false)
  const cache=useRef(new Map<string,Promise<Result>>())
  const pending=useRef(false)
  const dirty=useRef(false)
  const prepare=(c:Incoming)=>{
    if(!cache.current.has(c.id)) cache.current.set(c.id,find(session,c.phone))
    return cache.current.get(c.id)!
  }
  const needHistory=history || !!active
  useEffect(()=>{
    let live=true,loading=false
    async function read(){
      if(loading || document.hidden) return
      loading=true
      try {
        const next=await request<Incoming[]>(session,needHistory?"phone.history":"phone.incoming",{},4000)
        if(!live) return
        flag(false)
        for(const id of cache.current.keys()) if(!next.some(c=>c.id===id && c.kind!=="end")) cache.current.delete(id)
        for(const c of next) if(c.kind==="ring") prepare(c)
        setCalls(next)
      } catch {if(live) flag(true)}
      finally {loading=false}
    }
    void read()
    const timer=window.setInterval(read,1000)
    document.addEventListener("visibilitychange",read)
    return ()=>{live=false;clearInterval(timer);document.removeEventListener("visibilitychange",read)}
  },[session,needHistory])
  const current=active && calls.find(c=>c.id===active.id)
  const visible=offline?[]:calls.filter(c=>!c.taken && c.kind!=="end" && hidden[c.slot]!==c.id)
  async function enter(c:Incoming) {
    if(pending.current) return
    if(active && active.id!==c.id && dirty.current) {warn("작성 중인 상담을 먼저 저장하거나 닫아 주세요.");return}
    pending.current=true;claim(true);warn("")
    try {
      checkAccount(session)
      if(c.kind!=="end" && !c.mine) await request(session,"phone.answer",{id:c.id})
      checkAccount(session)
      hide(prev=>({...prev,[c.slot]:c.id}))
      prepare(c)
      hideMemo()
      setHistory(false)
      select(c)
    } catch(e){warn(errorText(e))}
    finally {pending.current=false;claim(false)}
  }
  const close=()=>{select(undefined);dirty.current=false;warn("");setHistory(false)}
  return <>
    <div className="fixed bottom-4 right-4 z-(--z-toast) grid gap-2 text-body text-foreground" aria-live="polite">
      {warning && <Button variant="outline" onClick={()=>warn("")}>{warning}<X/></Button>}
      {visible.map(c=>{
        const dismiss=()=>hide(prev=>({...prev,[c.slot]:c.id}))
        return <section key={c.id} className="w-80 rounded-lg bg-background p-4 shadow-elev-3">
          <div className="flex items-center justify-between gap-2">
            <strong>{c.kind==="ring"?"전화 수신 중":"통화 중인가요?"}</strong>
            <Button variant="ghost" size="icon-sm" aria-label="전화 알림 닫기" onClick={dismiss}><X/></Button>
          </div>
          <p>{number(c.phone)} · {c.name}</p>
          {c.kind==="call" && <div className="mt-3 flex gap-2">
            <Button size="sm" disabled={claiming} onClick={()=>void enter(c)}>제가 통화 중</Button>
            <Button size="sm" variant="outline" onClick={dismiss}>다른 직원이 통화 중</Button>
          </div>}
        </section>
      })}
    </div>
    {(active || history) && <MemoSheet aria-label="전화 상담" data-whui-area="전화 상담" onKeyDown={e=>e.stopPropagation()}
      className="z-(--z-sheet)">
      {active ? <Consult key={active.id} call={current??active} initial={cache.current.get(active.id)}
        offline={offline || !current} session={session} feed={feed} close={close} refresh={refresh} dirty={dirty} /> : <>
        <MemoHeader>
          <strong className="panel-heading flex-1">전화 · 최근 통화</strong>
          <Button variant="ghost" size="icon-sm" aria-label="최근 통화 닫기" onClick={close}><X/></Button>
        </MemoHeader>
        <Dialer session={session} target={target} setTarget={setTarget}/>
        <div className="min-h-0 overflow-auto overscroll-contain px-4 pb-4">
          <p className="mb-2 text-label text-muted-foreground">{offline?"회선 확인 중입니다.":"최근 2시간 · 회선별 최대 20건"}</p>
          {!calls.length && !offline && <p>최근 통화가 없습니다.</p>}
          {calls.map(c=><div key={c.id} className="flex items-center gap-1"><ListButton className="min-w-0 flex-1 hover:bg-row-hover focus-visible:bg-row-hover" disabled={claiming || c.kind!=="end" && !c.mine} onClick={()=>void enter(c)}>
            <span className="min-w-0 flex-1 truncate text-left tabular-nums">{number(c.phone)}<span className="block truncate text-label text-muted-foreground">{stamp(c.started)} · {c.name}</span></span>
            <span>{c.mine?"내 통화":c.taken?"다른 직원":c.connected?"연결":c.kind==="end"?"연결 미확인":"수신 중"}</span>
          </ListButton>{c.phone && <Button size="xs" variant="ghost" onClick={()=>setTarget(c.phone)}>번호 가져오기</Button>}</div>)}
        </div>
      </>}
    </MemoSheet>}
  </>
}

type Sender={id:string,label:string}

function Sms({phone,session}:{phone:string,session:Session}) {
  const [open,toggle]=useState(false)
  const [senders,list]=useState<Sender[]>([])
  const [sender,choose]=useState("")
  const [text,edit]=useState("")
  const [notice,notify]=useState("")
  const [busy,wait]=useState(false)
  const [sent,done]=useState(false)
  async function run(send:boolean) {
    if(busy) return
    wait(true)
    notify("")
    try {
      checkAccount(session)
      if(send) {
        await request(session,"sms.send",{sender,phone,text:text.trim()},32000)
        done(true)
        notify("Beeper가 전송 요청을 접수했습니다. 전달 상태는 서버 PC에서 확인하세요.")
      } else {
        const items=await request<Sender[]>(session,"sms.accounts",{},12000)
        list(items)
        choose(items.length===1?items[0].id:"")
      }
    } catch(e){notify(errorText(e))}
    finally {wait(false)}
  }
  return <Popover open={open} onOpenChange={next=>{
    if(busy) return
    toggle(next)
    if(next) {
      if(sent) edit("")
      done(false)
      list([])
      choose("")
      void run(false)
    }
  }}>
    <PopoverTrigger asChild><Button variant="outline" size="sm" disabled={!/^010\d{8}$/.test(phone)} title="010 휴대전화로 문자 작성">문자</Button></PopoverTrigger>
    <PopoverContent align="end" collisionPadding={12} className="w-80 space-y-3 overflow-y-auto max-h-[var(--radix-popover-content-available-height)]" onKeyDown={e=>e.stopPropagation()}>
      <strong className="panel-heading">문자 작성 · {number(phone)}</strong>
      {!!senders.length && <>
        <p className="text-label text-muted-foreground">발신 계정 · Google Messages</p>
        {senders.map((s,i)=><Button key={s.id} className="w-full" variant={s.id===sender?"default":"outline"} disabled={busy||sent} aria-pressed={s.id===sender} onClick={()=>choose(s.id)}>
          <span className="truncate">{senders.length>1?i+1+". ":""}{s.label}</span>
        </Button>)}
        <Textarea className="h-32 w-full" aria-label="문자 내용" placeholder="보낼 내용을 입력하세요" value={text} maxLength={1000} disabled={busy||sent} onChange={e=>edit(e.target.value)}/>
        <p className="text-label text-muted-foreground">SMS 또는 RCS로 전송되며 요금이 발생할 수 있습니다.</p>
      </>}
      <p role="status" className="text-table">{busy?"서버 응답 대기 중…":notice}</p>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={()=>toggle(false)}>닫기</Button>
        {!senders.length?<Button disabled={busy} onClick={()=>run(false)}>다시 연결</Button>:
          !sent && <Button disabled={busy||!sender||!text.trim()} onClick={()=>run(true)}>문자 전송</Button>}
      </div>
    </PopoverContent>
  </Popover>
}

type Outlet={slot:string,name:string,available:boolean,revision:number}

function Dialer({session,target,setTarget}:{session:Session,target:string,setTarget:(value:string)=>void}) {
  const [lines,setLines]=useState<Outlet[]>()
  const [notice,notify]=useState("")
  const [busy,setBusy]=useState(false)
  const phone=target.replace(/[ ()-]/g,"")
  useEffect(()=>{setLines(undefined);notify("")},[target,session])
  async function choose() {
    setBusy(true)
    notify("")
    try {
      checkAccount(session)
      const list=await request<Outlet[]>(session,"phone.lines")
      setLines(list)
      if(!list.length) notify("계정에 배정된 회선이 없습니다.")
    } catch(e){notify(errorText(e))}
    finally {setBusy(false)}
  }
  async function dial(line:Outlet) {
    setBusy(true)
    setLines(undefined)
    try {
      checkAccount(session)
      await request(session,"phone.dial",{slot:line.slot,revision:line.revision,phone})
      notify(line.name+"에 발신을 요청했습니다. 전화기를 확인하세요.")
    } catch(e){notify(errorText(e))}
    finally {setBusy(false)}
  }
  return <div className="space-y-2 px-4 pb-4">
    <div className="flex items-center gap-2">
      <Input type="tel" aria-label="고객 전화번호" placeholder="고객 전화번호" className="min-w-0 flex-1" maxLength={20} value={target} disabled={busy} onChange={e=>setTarget(e.target.value)}/>
      <Button size="sm" variant="outline" disabled={busy||!/^0\d{8,11}$/.test(phone)} onClick={choose}>전화</Button>
      <Sms key={session.account+phone} phone={phone} session={session}/>
    </div>
    {!!lines?.length && <div className="space-y-1 rounded-lg bg-muted p-3">
      <p className="text-table">{number(phone)} 번호로 전화하시겠어요?</p>
      {lines.map(l=><Button key={l.slot} size="sm" className="w-full" disabled={busy||!l.available} onClick={()=>dial(l)}>{l.name} · {l.available?"발신":"사용 불가"}</Button>)}
      <Button size="xs" variant="ghost" onClick={()=>setLines(undefined)}>취소</Button>
    </div>}
    {notice && <p role="status" className="text-label text-muted-foreground">{notice}</p>}
  </div>
}

function Consult({session,call,feed,initial,close,refresh,offline,dirty}:Pick<Props,"session"|"feed"|"refresh">&{
  call:Incoming;initial?:Promise<Result>;close:()=>void;offline:boolean;dirty:{current:boolean}
}) {
  const [result,setResult]=useState<Result>()
  const [expanded,expand]=useState<Order>()
  const [selected,choose]=useState<Order>()
  const [reply,setReply]=useState("")
  const [auto,toggle]=useState(false)
  const [text,type]=useState("")
  const [manual,search]=useState(false)
  const [query,change]=useState("")
  const [busy,wait]=useState(false)
  const [problem,warn]=useState("")
  const [stored,mark]=useState(false)
  const [saved,finish]=useState(false)
  const [now,tick]=useState(Date.now)
  const [logs,setLogs]=useState<string[]>([])
  const [name,rename]=useState("")
  const seq=useRef(0)
  const lock=useRef(false)
  const recent=recentNotes(feed.notes,call.phone)
  const past=recentHistory(feed.notes,call.phone)
  const ended=call.kind==="end"
  const [historical]=useState(ended)
  const duration=Math.max(0,Math.floor(((ended?call.at:now)-(call.connected??call.started))/1000))
  const safe=canDismiss(text,manual,busy,problem) && !name && !auto && !reply && !selected
  dirty.current=!safe
  useEffect(()=>{
    if(ended) return
    const timer=window.setInterval(()=>tick(Date.now()),1000)
    return ()=>clearInterval(timer)
  },[ended])
  useEffect(()=>{
    if(!ended || historical || offline || !safe && !saved) return
    const timer=window.setTimeout(close,saved?1000:10000)
    return ()=>clearTimeout(timer)
  },[ended,historical,safe,saved,offline])
  async function load(job:Promise<Result>) {
    const id=++seq.current
    setResult(undefined);expand(undefined);choose(undefined)
    const data=await job
    if(id!==seq.current) return
    setResult(data)
    if(data.orders.length===1) expand(data.orders[0])
  }
  useEffect(()=>{void load(initial??find(session,call.phone))},[])
  useEffect(()=>{
    setLogs([])
    if(!expanded) return
    let live=true
    void loadErpMemos(injector(),expanded.uniq,"uniq").then(items=>{
      if(live) setLogs(items.slice(0,3).map(m=>m.content.replace(/<[^>]+>/g," ")))
    },()=>{if(live)setLogs(["주문 메모를 불러오지 못했습니다."])})
    return ()=>{live=false}
  },[expanded])
  async function save() {
    if(lock.current || stored || saved || !text.trim()) return
    lock.current=true;wait(true);warn("")
    let created=false
    try {
      const active=()=>{try{checkAccount(session);return true}catch{return false}}
      const target=recent.find(n=>n.id===reply)
      if(reply && !target) throw Error("상담 상태가 변경됐습니다. 저장 대상을 다시 선택하세요.")
      if(selected) {
        const rows=await lookup(session,value(selected.shop_ord_no),true)
        if(!rows.some(o=>String(o.uniq)===String(selected.uniq) && o.shop_id===selected.shop_id))
          throw Error("주문이 변경됐습니다. 다시 선택하세요.")
      }
      const note=await saveMessage(session,feed.me,target?"reply":"create",target?
        {text,source:"phone",id:target.id,version:target.version}:{text,source:"phone",name:name.trim()||value(selected?.order_name)||"전화 상담",phone:call.phone,compare:auto,auto},active)
      created=true;mark(true)
      if(selected) await connectOrder(session,note,selected)
      refresh();finish(true);type("");dirty.current=false
    } catch(e) {
      if(created) refresh()
      warn(created?"공동 메모는 저장됐습니다. 메모 목록에서 주문 접수 여부를 확인하세요.":errorText(e))
    } finally {lock.current=false;wait(false)}
  }
  function dismiss() {
    if(!lock.current && (stored || !text.trim() || window.confirm("작성 중인 상담 내용을 지우고 닫을까요?"))) close()
  }
  const disabled=busy||stored
  return <>
    <MemoHeader>
      <Phone className="size-4"/><strong className="panel-heading min-w-0 flex-1 truncate tabular-nums">{number(call.phone)}</strong>
      <span className="text-label text-muted-foreground tabular-nums">{offline?"연결 확인 중":ended?"수신 종료":"통화 중"} {call.connected && Math.floor(duration/60)+":"+String(duration%60).padStart(2,"0")}</span>
      <Sms key={session.account+call.id} phone={call.phone} session={session}/>
      <Button variant="ghost" size="icon-sm" aria-label="상담 닫기" disabled={busy} onClick={dismiss}><X/></Button>
    </MemoHeader>
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-4">
      {(!!recent.length || !!past.length) && <section aria-label="같은 번호의 최근 메모" className="space-y-1 text-table">
        <p className="text-label text-muted-foreground">같은 번호의 최근 메모</p>
        {recent.map(n=><ListButton key={n.id} className="block w-full whitespace-normal aria-pressed:bg-row-selected aria-pressed:hover:bg-row-selected-hover" disabled={disabled} aria-pressed={reply===n.id}
          onClick={()=>{setReply(reply===n.id?"":n.id);choose(undefined);toggle(false)}}>
          <span className="block truncate text-label text-muted-foreground">{stamp(n.updated)} · {n.name || n.messages.at(-1)?.author} · {reply===n.id?"답글 선택됨":"답글 쓰기"}</span>
          <span className="line-clamp-2">{n.messages.at(-1)?.text}</span>
        </ListButton>)}
        {!!past.length && <details className="text-muted-foreground">
          <summary className="cursor-pointer py-1">주문 연결·완료 이력 {past.length}건</summary>
          {past.map(n=><div key={n.id} className="border-t border-table-line py-2">
            <span className="text-label">{stamp(n.updated)} · {n.link?"주문 "+n.link.number:n.pending?"접수 확인 필요":"완료됨"}</span>
            <p className="line-clamp-2">{n.messages.at(-1)?.text}</p>
          </div>)}
        </details>}
      </section>}
      <div className="flex items-center justify-between">
        <strong className="panel-heading">관련 주문 <span className="text-muted-foreground tabular-nums">{result?.orders.length??""}</span></strong>
        <Button variant="ghost" size="xs" disabled={disabled} onClick={()=>{
          search(!manual)
          if(manual) void load(find(session,call.phone))
        }}>{manual?"번호로 다시 조회":"주문 직접 찾기"}</Button>
      </div>
      {manual && <form className="flex items-center gap-2" onSubmit={e=>{e.preventDefault();if(!disabled && query.trim())void load(find(session,query.trim(),true))}}>
        <Input aria-label="쇼핑몰 주문번호" placeholder="쇼핑몰 주문번호" value={query} onChange={e=>change(e.target.value)}/>
        <Button type="submit" size="sm" disabled={disabled || !query.trim()}>조회</Button>
      </form>}
      {!result?<p>주문 조회 중…</p>:result.problem?<p role="status">{result.problem}</p>:!result.orders.length &&
        <p className="text-table text-muted-foreground">{manual?"일치하는 주문이 없습니다.":"최근 90일에 일치하는 주문이 없습니다."}</p>}
      {result?.orders.map(o=><div key={value(o.uniq)} className={cn("face-panel rounded-lg", selected===o ? "bg-row-selected" : "bg-background")}>
        <ListButton className={cn("block w-full rounded-lg p-3 text-left whitespace-normal aria-expanded:bg-transparent", selected===o ? "hover:bg-row-selected-hover" : "hover:bg-accent")} aria-expanded={expanded===o} onClick={()=>expand(expanded===o?undefined:o)}>
          <span className="flex items-center gap-2">
            <strong className="flex-1 truncate">{[...new Set([o.order_name,o.to_name].map(value).filter(Boolean))].join(" / ")}</strong>
            <OrderStatus status={value(o.ord_status)}/>
            {expanded===o?<ChevronUp className="size-4"/>:<ChevronDown className="size-4"/>}
          </span>
          <span className="block truncate">{value(o.shop_sale_name)}</span>
          <span className="text-label text-muted-foreground">{value(o.shop_name)||value(o.shop_id)} · {value(o.wdate).slice(0,10)} · {value(o.shop_ord_no)}</span>
        </ListButton>
        {expanded===o && <div className="space-y-2 px-3 pb-3 text-table">
          <p>{value(o.shop_opt_name)} · {value(o.invoice_no)||"송장 미등록"}</p>
          <p className="text-label text-muted-foreground">관리번호 {value(o.uniq)}</p>
          {logs.map((line,i)=><p key={i} className="line-clamp-2 text-muted-foreground">{line}</p>)}
          <Button variant={selected===o?"outline":"default"} size="sm" disabled={disabled||!o.shop_ord_no}
            onClick={()=>{choose(selected===o?undefined:o);setReply("");toggle(false)}}>{selected===o?"주문 연결 해제":"이 주문에 메모"}</Button>
        </div>}
      </div>)}
      {!reply && !selected && !stored && <>
        <Input aria-label="상담 이름" disabled={busy} placeholder="이름 또는 거래처 (선택)" maxLength={60} value={name} onChange={e=>rename(e.target.value)}/>
        {call.phone && <label className="flex items-center gap-2 text-table">
          <Checkbox checked={auto} disabled={busy} onCheckedChange={v=>toggle(v===true)}/>새 주문 접수 시 자동 연결
        </label>}
      </>}
    </div>
    <MemoFooter>
      {problem && <p role="alert" className="text-danger-fg">{problem}</p>}
      {saved?<p role="status">{selected?"주문 메모를 접수했습니다.":reply?"상담에 답글을 남겼습니다.":"메모를 저장했습니다."}</p>:!stored && <>
        <div className="flex items-center justify-between gap-2 text-table">
          <span className="truncate">{selected?"주문 · "+value(selected.shop_ord_no):reply?"기존 상담에 답글":auto?"주문 연결 예정":feed.consultationNotes?"전화상담":"일반 메모"}</span>
          {(reply||selected) && <Button variant="ghost" size="xs" disabled={busy} onClick={()=>{choose(undefined);setReply("")}}>선택 해제</Button>}
        </div>
        <MemoComposer feed={feed} text={text} type={type} busy={busy} save={()=>void save()}/>
      </>}
      <Button variant="ghost" size="sm" disabled={busy} onClick={dismiss}>{stored||text?"닫기":"메모 없이 닫기"}</Button>
    </MemoFooter>
  </>
}
