import {useEffect,useRef,useState,useSyncExternalStore,type ReactNode} from "react"
import {Popover,PopoverContent,PopoverTrigger} from "@/components/ui/popover"
import {CircleAlert,Info,Loader2,X} from "lucide-react"
import {Alert,AlertDescription,AlertTitle} from "@/components/ui/alert"
import {StatusBadge} from "./StatusBadge"
import {Select,SelectTrigger,SelectValue,SelectItem,SelectContent} from "@/components/ui/select"
import {CellLink} from "@/components/ui/cell-button"
import {Button} from "@/components/ui/button"
import {Input,Textarea} from "@/components/ui/input"
import {checkAccount} from "@/bridge/consultation"
import {request,type Session} from "@/bridge/team-memos"
import {contactNumber} from "@/lib/contact-number"

const errorText=(e:unknown)=>e instanceof Error?e.message:"연결 상태를 확인하세요."
// 표와 메모는 서로 다른 React 루트에 있다. 전화 담당자의 세션만 공유한다.
let current:Session|undefined
const listeners=new Set<()=>void>()
function subscribe(fn:()=>void) {
  listeners.add(fn)
  return ()=>{listeners.delete(fn)}
}
function publish(value?:Session) {
  current=value
  listeners.forEach(fn=>fn())
}
export function usePhoneSession(session?:Session) {
  useEffect(()=>{
    publish(session)
    return ()=>{if(current===session)publish()}
  },[session])
}

export function PhoneLink({value,children}:{value:string;children?:ReactNode}) {
  const session=useSyncExternalStore(subscribe,()=>current)
  const phone=contactNumber(value)
  if(!phone || !session) return <>{children??value}</>
  return <Contact key={session.account+phone} session={session} phone={phone}>{children??value}</Contact>
}

function Contact({phone,session,children}:{phone:string;session:Session;children:ReactNode}) {
  const [open,toggle]=useState(false)
  const timer=useRef<number|undefined>(undefined)
  useEffect(()=>()=>window.clearTimeout(timer.current),[])
  return <Popover open={open} onOpenChange={toggle}>
    <PopoverTrigger asChild>
      <CellLink data-contact="" title={phone.startsWith("010")?"전화 및 문자":"전화하기"} className="truncate underline"
        onClick={e=>{
          if(e.ctrlKey || e.metaKey || e.shiftKey) {e.preventDefault();return}
          e.preventDefault()
          e.stopPropagation()
          window.clearTimeout(timer.current)
          if(e.detail===0 || open) toggle(!open)
          else if(e.detail===1) timer.current=window.setTimeout(()=>toggle(true),240)
        }}
        onDoubleClick={()=>{window.clearTimeout(timer.current);toggle(false)}}>
        {children}
      </CellLink>
    </PopoverTrigger>
    <PopoverContent align="start" collisionPadding={12} className="w-72 max-h-[var(--radix-popover-content-available-height)] overflow-auto"
      onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
      <Dialer session={session} target={phone}/>
    </PopoverContent>
  </Popover>
}

const number=(phone:string)=>phone.replace(/^(02|050[2-8]|0\d{2})(\d{3,4})(\d{4})$/,"$1-$2-$3")
type Sender={id:string,label:string}

type SendResult={at:number;state:"pending"|"sent"|"delivered"|"retryable"|"failed"|"unreported"|"unknown";reason?:string}
const states={
  pending:["info","전송 대기 중",""],
  sent:["success","전송 성공","수신자에게 전달됐는지는 아직 확인되지 않았습니다."],
  delivered:["success","수신자 전달 확인",""],
  retryable:["warning","일시적인 전송 실패","잠시 후 다시 시도하세요."],
  failed:["danger","전송 실패","수신 번호와 발신 계정을 확인하세요."],
  unreported:["warning","접수 완료","Google Messages에서 전송 결과를 받지 못했습니다."],
  unknown:["warning","접수 여부 미확인","중복 전송에 주의하세요."]
} as const

function SmsResult({result,recent}:{result:SendResult;recent:boolean}) {
  const [tone,label,hint]=states[result.state]??states.unknown
  const when=new Date(result.at).toTimeString().slice(0,8)
  if(tone==="warning" || tone==="danger") return <Alert variant={tone==="danger"?"destructive":"warning"}>
    <CircleAlert aria-hidden/>
    <AlertTitle className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <span>{label}</span>
      <span className="text-label font-normal tabular-nums text-muted-foreground">{recent?"최근 요청":"요청"} {when}</span>
    </AlertTitle>
    <AlertDescription>{result.reason||hint}</AlertDescription>
  </Alert>
  return <div role="status" className="space-y-1">
    <div className="flex items-center justify-between gap-2">
      <StatusBadge tone={tone} className="font-medium">{label}</StatusBadge>
      <span className="text-label tabular-nums text-muted-foreground">{recent?"최근 요청":"요청"} {when}</span>
    </div>
    {(result.reason||hint) && <p className="break-words text-label text-muted-foreground">{result.reason||hint}</p>}
  </div>
}

export function Sms({phone,session,label="문자"}:{phone:string,session:Session,label?:string}) {
  const [open,toggle]=useState(false)
  const [senders,list]=useState<Sender[]>([])
  const [sender,choose]=useState("")
  const [text,edit]=useState("")
  const [notice,notify]=useState("")
  const [busy,wait]=useState(false)
  const [sent,done]=useState(false)
  const [error,fail]=useState(false)
  const [status,show]=useState<SendResult>()
  const [lookup,inspect]=useState<{receipt?:string}>()
  const [checking,check]=useState(false)
  useEffect(()=>{
    if(!open || !lookup) {check(false);return}
    let live=true,timer:number|undefined
    async function query(attempt:number) {
      check(true)
      const delay=[1000,2000,4000,8000,12000][attempt]
      let again=false
      try {
        checkAccount(session)
        const result=await request<SendResult>(session,"sms.status",{phone,receipt:lookup?.receipt},12000)
        if(!live) return
        checkAccount(session)
        again=!!lookup?.receipt && !!delay && (result.state==="pending" || result.state==="unreported")
        fail(false)
        show(result)
        notify("")
      } catch(e) {
        if(!live) return
        again=!!lookup?.receipt && !!delay
        fail(!again && !errorText(e).startsWith("최근 30분 내"))
        notify(again?"전송 결과를 다시 확인하고 있습니다…":lookup?.receipt?"결과 조회가 지연되고 있습니다. ‘결과 다시 확인’을 눌러 주세요.":errorText(e))
      }
      if(again) timer=window.setTimeout(()=>void query(attempt+1),delay)
      else check(false)
    }
    void query(0)
    return ()=>{live=false;window.clearTimeout(timer)}
  },[lookup,open,phone,session])
  async function run(send:boolean) {
    if(busy||checking) return
    wait(true)
    show(undefined)
    fail(false)
    notify("")
    try {
      checkAccount(session)
      if(send) {
        const result=await request<{requested:boolean;receipt?:string}>(session,"sms.send",{sender,phone,text:text.trim()},32000)
        done(true)
        if(result.receipt) {
          notify("전송 결과를 확인하고 있습니다…")
          inspect({receipt:result.receipt})
        } else notify("발송 요청 접수 · 결과 조회는 메모 서버 업데이트 후 지원됩니다.")
      } else {
        const items=await request<Sender[]>(session,"sms.accounts",{},12000)
        list(items)
        choose(items.length===1?items[0].id:"")
      }
    } catch(e){fail(true);notify(errorText(e))}
    finally {wait(false)}
  }
  const failed=status?.state==="failed"||status?.state==="retryable"
  function compose() {
    if(!failed) edit("")
    done(false)
    show(undefined)
    inspect(undefined)
    fail(false)
    notify("")
  }
  return <Popover open={open} onOpenChange={next=>{
    if(busy) return
    toggle(next)
    if(next) {
      if(sent && !failed) edit("")
      done(false)
      inspect(undefined)
      list([])
      choose("")
      void run(false)
    }
  }}>
    <PopoverTrigger asChild><Button variant="outline" size="sm" disabled={!/^010\d{8}$/.test(phone)} title="010 휴대전화로 문자 작성">{label}</Button></PopoverTrigger>
    <PopoverContent aria-label="문자 작성" align="end" collisionPadding={12} className="w-80 max-h-[var(--radix-popover-content-available-height)] space-y-4 overflow-y-auto p-4" onKeyDown={e=>e.stopPropagation()}>
      <div className="flex items-center gap-2">
        <span className="text-label text-muted-foreground">받는 번호</span>
        <strong className="panel-heading tabular-nums">{number(phone)}</strong>
        <Button className="ml-auto" variant="ghost" size="icon-xs" aria-label="문자 창 닫기" disabled={busy} onClick={()=>toggle(false)}><X/></Button>
      </div>
      {!!senders.length && <div className="space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-label">
            <span className="font-medium">발신 계정</span>
            <span className="text-muted-foreground">Google Messages</span>
          </div>
          <Select value={sender} onValueChange={choose} disabled={senders.length===1 || busy || sent}>
            <SelectTrigger className="w-full min-w-0 disabled:text-muted-foreground disabled:opacity-100 disabled:[&>svg]:text-subtle-foreground" aria-label="발신 계정">
              <SelectValue placeholder="계정 선택"/>
            </SelectTrigger>
            <SelectContent>{senders.map(s=><SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-label">
            <span className="font-medium">{sent?"요청한 내용":"문자 내용"}</span>
            {!sent && <span className="tabular-nums text-muted-foreground">{text.length} / 1,000</span>}
          </div>
          {sent ? <p className="max-h-32 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-3">{text.trim()}</p> :
            <Textarea className="block h-28 w-full" aria-label="문자 내용" placeholder="보낼 내용을 입력하세요" value={text} maxLength={1000} readOnly={busy} onChange={e=>edit(e.target.value)}/>}
          {!sent && <p className="pt-1 text-label text-muted-foreground">SMS·RCS 전송 시 요금이 발생할 수 있습니다.</p>}
        </div>
      </div>}
      {status && !busy && <SmsResult result={status} recent={!sent}/>}
      {busy ? <div role="status" className="flex items-center gap-2 text-table text-muted-foreground">
        <Loader2 aria-hidden className="size-4 motion-safe:animate-spin"/>{senders.length?"문자 전송 중…":"발신 계정 확인 중…"}
      </div> : notice && <Alert variant={error?"destructive":"default"}>
        {error?<CircleAlert aria-hidden/>:<Info aria-hidden/>}
        {error && <AlertTitle>{!senders.length?"발신 계정 확인 필요":lookup?"전송 결과 조회 실패":"문자 전송 확인 필요"}</AlertTitle>}
        <AlertDescription>{notice}</AlertDescription>
      </Alert>}
      {!busy && <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="ghost" disabled={checking} title="최근 30분 내 이 번호로 내가 보낸 마지막 문자" onClick={()=>inspect({receipt:lookup?.receipt})}>
          {checking?"확인 중…":sent?"결과 다시 확인":"최근 전송 결과"}
        </Button>
        {!senders.length?<Button size="sm" variant="outline" onClick={()=>run(false)}>다시 연결</Button>:
          sent?<Button size="sm" variant="outline" onClick={compose}>{failed?"내용 수정":"새 문자"}</Button>:
          <Button size="sm" disabled={checking||!sender||!text.trim()} onClick={()=>run(true)}>문자 전송</Button>}
      </div>}
    </PopoverContent>
  </Popover>
}

type Outlet={slot:string,name:string,available:boolean,revision:number}

export function Dialer({session,target,setTarget}:{session:Session,target:string,setTarget?:(value:string)=>void}) {
  const [lines,setLines]=useState<Outlet[]>()
  const [notice,notify]=useState("")
  const [busy,setBusy]=useState(false)
  const phone=contactNumber(target)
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
  return <div className={setTarget?"space-y-2 px-4 pb-4":"space-y-2"}>
    {!setTarget && <strong className="panel-heading tabular-nums">{number(phone)}</strong>}
    <div className="flex items-center gap-2">
      {setTarget && <Input type="tel" aria-label="고객 전화번호" placeholder="고객 전화번호" className="min-w-0 flex-1" maxLength={20} value={target} disabled={busy} onChange={e=>setTarget(e.target.value)}/>}
      <Button size="sm" variant="outline" disabled={busy||!phone} onClick={choose}>{setTarget?"전화":"전화하기"}</Button>
      {(setTarget||/^010\d{8}$/.test(phone)) && <Sms key={session.account+phone} phone={phone} session={session} label={setTarget?"문자":"문자하기"}/>}
    </div>
    {!!lines?.length && <div className="space-y-1 rounded-lg bg-muted p-3">
      <p className="text-table">{number(phone)} 번호로 전화하시겠어요?</p>
      {lines.map(l=><Button key={l.slot} size="sm" className="w-full" disabled={busy||!l.available} onClick={()=>dial(l)}>{l.name} · {l.available?"발신":"사용 불가"}</Button>)}
      <Button size="xs" variant="ghost" onClick={()=>setLines(undefined)}>취소</Button>
    </div>}
    {notice && <p role="status" className="text-label text-muted-foreground">{notice}</p>}
  </div>
}
