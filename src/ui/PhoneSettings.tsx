import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { request, type Session } from "@/bridge/team-memos"
import { memoIdentity } from "@/bridge/erp-shell"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loading } from "@/components/ui/loading"
import { LoadFailed, ReloadWarning } from "@/components/ui/load-failed"
import { FieldError } from "@/components/ui/field-error"
import { refreshList, type Snapshot } from "@/lib/refresh"
import { phoneChanged, type SettingsEdit } from "@/lib/settings-edit"
import { RequestError } from "@/lib/submission"
import { timeText } from "@/lib/date"
import { LeaveDialog } from "./LeaveDialog"
import { ConfirmDialog } from "./ConfirmDialog"

const states = {
  off:"사용 중지", connecting:"연결 중", online:"연결됨", retry:"재연결 대기",
  auth:"로그인 거부 · 인증 정보 확인", locked:"복호화 실패 · 인증 정보 교체",
  module:"전화 모듈 확인 필요", storage:"회선 상태 저장 실패",
}
const events = {ring:"전화 수신",call:"통화 연결",end:"채널 종료"}
type Line = {
  slot:string; name:string; accounts:string[]; revision:number; enabled:boolean
  configured:boolean; blocked:boolean; state:keyof typeof states
  history?:{kind:keyof typeof events;at:number}[]
  last?:{kind:keyof typeof events;at:number}
}
type Phones = {ready:boolean;lines:Line[]}
type Staff = {account:string;id:string;login?:string;disabled:boolean}

export function PhoneSettings({session,staff,visible,onBusy,ref}:{
  session:Session;staff:Staff[];visible:boolean;onBusy:(busy:boolean)=>void;ref:Ref<SettingsEdit>
}) {
  const [lines,setLines]=useState<Snapshot<Phones>>({data:null,reading:false,error:""})
  const [reader]=useState(()=>refreshList<Phones>(setLines))
  const {data,reading,error:loadError}=lines
  const [original,setOriginal]=useState<Line>()
  const [leaving,setLeaving]=useState<"cancel"|"replace">()
  const [invalid,setInvalid]=useState<"login"|"password">()
  const hint=useId()
  const [draft,setDraft]=useState<Line>()
  const [replace,setReplace]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState("")
  const [notice,setNotice]=useState("")
  const [uncertain,setUncertain]=useState("")
  const login=useRef<HTMLInputElement>(null)
  const password=useRef<HTMLInputElement>(null)
  const pending=useRef(false)
  const sensitive=()=>!!login.current?.value || !!password.current?.value
  const clearSensitive=()=>{
    if (login.current) login.current.value=""
    if (password.current) password.current.value=""
    setInvalid(undefined)
  }
  const changed=()=>!!original && !!draft && phoneChanged(original,draft)
  useImperativeHandle(ref,()=>({changed,sensitive,clearSensitive}))
  const active=()=>{
    const identity=memoIdentity()
    return identity?.account===session.account && identity.login===session.profile?.login
  }
  const read=async(background=false)=>{
    if (!active() || !visible || draft || (background && (document.hidden || uncertain))) return
    const received=await reader.read(()=>request<Phones>(session,"admin.phones"),"회선 상태를 확인하지 못했습니다.",background)
    if (received) setUncertain("")
  }
  useEffect(()=>{
    if (!visible || draft || uncertain) return
    void read()
    const timer=setInterval(()=>void read(true),5000)
    return ()=>{reader.cancel();clearInterval(timer)}
  },[session,draft,visible,uncertain])
  function cancel() {
    setDraft(undefined)
    setInvalid(undefined)
    setLeaving(undefined)
    setError("")
  }
  const employees=staff.filter(u=>!u.disabled && u.login)
  async function save() {
    if (!draft || pending.current || !visible || !active()) return
    const credentials=replace ? {login:login.current?.value.trim(),password:password.current?.value} : {}
    if (replace && (!credentials.login || !credentials.password)) {
      setInvalid(!credentials.login?"login":"password")
      if (!credentials.login) login.current?.focus()
      else password.current?.focus()
      return
    }
    pending.current=true
    onBusy(true);setBusy(true);setError("");setInvalid(undefined)
    if (password.current) password.current.value=""
    try {
      const {slot,name,enabled,accounts,revision}=draft
      const next=await request<Phones>(session,"admin.phoneSave",{slot,name,enabled,accounts,revision,...credentials})
      if (!active()) return
      await reader.read(async()=>next,"회선 상태를 확인하지 못했습니다.")
      setDraft(undefined);setNotice(name+" 설정을 저장했습니다.")
    } catch (err) {
      if (err instanceof RequestError && err.result==="unknown") {
        setUncertain(draft.slot)
        setDraft(undefined)
      } else setError(err instanceof Error ? err.message : "회선 설정을 확인하세요.")
    }
    finally {pending.current=false;setBusy(false);onBusy(false)}
  }
  const reload=()=>void read()
  return <section hidden={!visible} className="space-y-4">
    <h3 className="panel-heading">센트릭스 전화 연동</h3>
    {uncertain && <ReloadWarning reading={reading} reload={reload}>전화기 {uncertain}의 저장 결과를 확인하지 못했습니다. {loadError?"다시 조회할 수 없습니다. 연결을 확인하세요.":"이전 목록입니다. 회선을 다시 불러와 확인하세요."}</ReloadWarning>}
    {!uncertain && data && loadError && <ReloadWarning reading={reading} reload={reload}>회선 상태를 갱신하지 못해 이전 목록을 표시합니다. 다시 불러온 뒤 설정할 수 있습니다.</ReloadWarning>}
    {notice && <Alert variant="success"><AlertDescription>{notice}</AlertDescription></Alert>}
    {!data ? loadError ? <LoadFailed reload={reload} reading={reading}>{loadError}</LoadFailed>
      : <Loading className="justify-start">회선을 불러오는 중…</Loading> : <>
      {!data.ready && <Alert variant="warning"><AlertDescription>서버 PC에서 LG 전화 모듈 설치와 서버 버전을 확인하세요.</AlertDescription></Alert>}
      {draft ? <fieldset className="space-y-4" disabled={busy} aria-busy={busy} onChange={()=>setError("")}>
        <label className="block space-y-1">전화기 {draft.slot} 이름
          <Input value={draft.name} maxLength={32} onChange={e=>setDraft({...draft,name:e.target.value})}/>
        </label>
        {draft.configured && <label className="flex items-center gap-2">
          <Checkbox checked={replace} onCheckedChange={v=>{
            if (!v && sensitive()) setLeaving("replace")
            else {setInvalid(undefined);setReplace(v===true)}
          }}/>로그인 정보 교체
        </label>}
        {replace && <div className="grid grid-cols-2 gap-3">
          <label className="grid content-start gap-1">전화기 ID
            <Input ref={login} maxLength={100} autoComplete="off" spellCheck={false}
              aria-invalid={invalid==="login"} aria-describedby={invalid==="login"?hint:undefined} onChange={()=>setInvalid(undefined)}/>
            {invalid==="login" && <FieldError id={hint}>전화기 ID를 입력하세요.</FieldError>}
          </label>
          <label className="grid content-start gap-1">비밀번호
            <Input ref={password} type="password" maxLength={128} autoComplete="new-password"
              aria-invalid={invalid==="password"} aria-describedby={invalid==="password"?hint:undefined} onChange={()=>setInvalid(undefined)}/>
            {invalid==="password" && <FieldError id={hint}>비밀번호를 입력하세요.</FieldError>}
          </label>
        </div>}
        <fieldset className="space-y-2">
          <legend className="font-medium">담당 직원</legend>
          {!employees.length && <p>배정 가능한 직원이 없습니다.</p>}
          <div className="grid grid-cols-2 gap-2">{employees.map(u=><label key={u.account} className="flex min-w-0 items-center gap-2">
            <Checkbox checked={draft.accounts.includes(u.account)} onCheckedChange={v=>setDraft({...draft,
              accounts:v===true ? [...draft.accounts,u.account] : draft.accounts.filter(k=>k!==u.account)})}/>
            <span className="truncate">@{u.id}</span>
          </label>)}</div>
        </fieldset>
        <label className="flex items-center gap-2"><Checkbox disabled={!data.ready && !draft.enabled}
          checked={draft.enabled} onCheckedChange={v=>setDraft({...draft,enabled:v===true})}/>상시 연결</label>
        <p className="text-label text-muted-foreground">로그인 정보는 서버 PC에 암호화해 저장합니다. 교체하면 이 회선만 다시 연결합니다.</p>
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={()=>{if(changed() || sensitive()) setLeaving("cancel");else cancel()}}>취소</Button>
          <Button loading={busy} disabled={!draft.name.trim() || (!data.ready && (replace || draft.enabled))}
            onClick={()=>void save()}>저장</Button>
        </div>
      </fieldset> : data.lines.map(line=><div key={line.slot} className="space-y-2 border-b border-table-line pb-4 last:border-b-0">
        <div className="flex items-center gap-2">
          <strong className="min-w-0 flex-1 truncate">{line.slot} · {line.name}</strong>
          <span className={line.blocked || line.state==="module" ? "text-danger-fg" : "text-muted-foreground"}>
            {line.configured ? states[line.state] : "미등록"}
          </span>
          <Button size="sm" variant="outline" disabled={!!uncertain || !!loadError || (!data.ready && !line.configured)} onClick={()=>{
            const start={...line,enabled:line.configured ? line.enabled : true,
              accounts:line.accounts.filter(k=>employees.some(u=>u.account===k))}
            setOriginal(start);setDraft(start)
            setReplace(!line.configured || (line.blocked && data.ready));setNotice("");setError("")
          }}>{line.configured ? "설정" : "등록"}</Button>
        </div>
        <p className="text-table">{employees.filter(u=>line.accounts.includes(u.account)).map(u=>"@"+u.id).join(", ") || "담당 직원 미배정"}</p>
        {line.last && <details className="text-label text-muted-foreground">
          <summary className="cursor-pointer">최근 신호 · {events[line.last.kind]} · {timeText(line.last.at)}</summary>
          {line.history?.slice(1).map((e,i)=><p key={i}>{events[e.kind]} · {timeText(e.at)}</p>)}
        </details>}
      </div>)}
    </>}
    {leaving==="cancel" && <LeaveDialog onLeave={cancel} onStay={()=>setLeaving(undefined)}/>}
    {leaving==="replace" && <ConfirmDialog title="입력한 로그인 정보를 지울까요?" body="기존 전화기 로그인 정보는 바뀌지 않습니다."
      destructive cancel="계속 수정" action="입력 지우기" onAnswer={yes=>{
        setLeaving(undefined)
        if (yes) {clearSensitive();setReplace(false)}
      }}/>}
  </section>
}
