import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { request, type Session } from "@/bridge/team-memos"
import { memoIdentity } from "@/bridge/erp-shell"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loading } from "@/components/ui/loading"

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

export function PhoneSettings({session,staff}:{session:Session;staff:Staff[]}) {
  const [data,setData]=useState<Phones>()
  const [draft,setDraft]=useState<Line>()
  const [replace,setReplace]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState("")
  const [notice,setNotice]=useState("")
  const login=useRef<HTMLInputElement>(null)
  const password=useRef<HTMLInputElement>(null)
  const sequence=useRef(0)
  const active=()=>{
    const identity=memoIdentity()
    return identity?.account===session.account && identity.login===session.profile?.login
  }
  useEffect(()=>{
    let pending=false
    async function read() {
      if (pending || !active() || document.hidden) return
      const version=sequence.current
      pending=true
      try {
        const next=await request<Phones>(session,"admin.phones")
        if (active() && version===sequence.current) {setData(next);setError("")}
      } catch {
        if (version===sequence.current) setError("회선 상태를 확인하지 못했습니다. 서버 버전과 관리 권한을 확인하세요.")
      } finally {pending=false}
    }
    if (draft) return
    void read()
    const timer=setInterval(read,5000)
    return ()=>{sequence.current++;clearInterval(timer)}
  },[session,draft])
  const employees=staff.filter(u=>!u.disabled && u.login)
  async function save() {
    if (!draft || busy || !active()) return
    const credentials=replace ? {login:login.current?.value.trim(),password:password.current?.value} : {}
    if (replace && (!credentials.login || !credentials.password)) {
      setError("전화기 ID와 비밀번호를 모두 입력하세요.")
      return
    }
    setBusy(true);setError("")
    if (password.current) password.current.value=""
    try {
      const {slot,name,enabled,accounts,revision}=draft
      const next=await request<Phones>(session,"admin.phoneSave",{slot,name,enabled,accounts,revision,...credentials})
      if (!active()) return
      setData(next);setDraft(undefined);setNotice(name+" 설정을 저장했습니다.")
    } catch (err) {setError(err instanceof Error ? err.message : "회선 설정을 확인하세요.")}
    finally {setBusy(false)}
  }
  return <section className="space-y-4">
    <h3 className="panel-heading">센트릭스 전화 연동</h3>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {notice && <Alert variant="success"><AlertDescription>{notice}</AlertDescription></Alert>}
    {!data ? !error && <Loading className="justify-start">회선을 불러오는 중…</Loading> : <>
      {!data.ready && <Alert variant="warning"><AlertDescription>서버 PC에서 LG 전화 모듈 설치와 서버 버전을 확인하세요.</AlertDescription></Alert>}
      {draft ? <div className="space-y-4">
        <label className="block space-y-1">전화기 {draft.slot} 이름
          <Input value={draft.name} maxLength={32} onChange={e=>setDraft({...draft,name:e.target.value})}/>
        </label>
        {draft.configured && <label className="flex items-center gap-2">
          <Checkbox checked={replace} onCheckedChange={v=>setReplace(v===true)}/>로그인 정보 교체
        </label>}
        {replace && <div className="grid grid-cols-2 gap-3">
          <label>전화기 ID<Input ref={login} maxLength={100} autoComplete="off" spellCheck={false}/></label>
          <label>비밀번호<Input ref={password} type="password" maxLength={128} autoComplete="new-password"/></label>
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
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={()=>{setDraft(undefined);setError("")}}>취소</Button>
          <Button disabled={busy || !draft.name.trim() || (!data.ready && (replace || draft.enabled))}
            onClick={()=>void save()}>{busy ? "저장 중…" : "저장"}</Button>
        </div>
      </div> : data.lines.map(line=><div key={line.slot} className="space-y-2 rounded-lg border p-3">
        <div className="flex items-center gap-2">
          <strong className="min-w-0 flex-1 truncate">{line.slot} · {line.name}</strong>
          <span className={line.blocked || line.state==="module" ? "text-danger-fg" : "text-muted-foreground"}>
            {line.configured ? states[line.state] : "미등록"}
          </span>
          <Button size="sm" variant="outline" disabled={!data.ready && !line.configured} onClick={()=>{
            setDraft({...line,enabled:line.configured ? line.enabled : true,
              accounts:line.accounts.filter(k=>employees.some(u=>u.account===k))})
            setReplace(!line.configured || (line.blocked && data.ready));setNotice("");setError("")
          }}>{line.configured ? "설정" : "등록"}</Button>
        </div>
        <p className="text-table">{employees.filter(u=>line.accounts.includes(u.account)).map(u=>"@"+u.id).join(", ") || "담당 직원 미배정"}</p>
        {line.last && <details className="text-label text-muted-foreground">
          <summary className="cursor-pointer">최근 신호 · {events[line.last.kind]} · {new Date(line.last.at).toLocaleString("ko-KR")}</summary>
          {line.history?.slice(1).map((e,i)=><p key={i}>{events[e.kind]} · {new Date(e.at).toLocaleString("ko-KR")}</p>)}
        </details>}
      </div>)}
    </>}
  </section>
}
