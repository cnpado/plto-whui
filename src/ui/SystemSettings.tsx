import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { timeText } from "@/lib/date"
import { ask } from "@/lib/ask"
import { Deployments, type Deployment } from "./Deployments"
import { ImageStoreSettings, type ImageStore, type ImageStoreInput } from "./ImageStoreSettings"
import { PhoneSettings } from "./PhoneSettings"
import { RefreshCw } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { confirmFocus } from "./confirm-focus"
import { Input } from "@/components/ui/input"
import { memoIdentity } from "@/bridge/erp-shell"
import { request, SessionExpired, type Session } from "@/bridge/team-memos"
import type { FallbackEvent } from "@/lib/fallback-log"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { LoadFailed, ReloadWarning } from "@/components/ui/load-failed"
import { RequestError } from "@/lib/submission"
import { settingsLeave, type SettingsEdit } from "@/lib/settings-edit"
import { LeaveDialog } from "./LeaveDialog"
import { ConfirmDialog } from "./ConfirmDialog"
import { Loading } from "@/components/ui/loading"
import { DialogFrame } from "./DialogFrame"
import { DialogTitle } from "./DialogTitle"

type System = {
  deployment?:Deployment
  images?:ImageStore
  local:boolean; rolesOnly?:boolean; phoneAlerts?:string[]
  uptime: number; pending: number; version: string; backup?: string
  update: null | {state: string; available: string|null; checked: number|null}
  staff: {account:string; id:string; login?:string; name?:string; last?:number; admin:boolean; legacy:boolean; protected:boolean; disabled:boolean}[]
  fallbacks?: (FallbackEvent & {at:number; who:string})[]
}
const Access = createContext<{session?: Session; set:(session?:Session)=>void}>({set:()=>{}})
export function AccessProvider({children}:{children:ReactNode}) {
  const [session,set] = useState<Session>()
  return <Access.Provider value={{session,set}}>{children}</Access.Provider>
}
export function useAdminSession(session?:Session) {
  const {set} = useContext(Access)
  useEffect(()=>{ set(session); return ()=>set(undefined) },[session,set])
}
export function useAdmin() {
  const {session} = useContext(Access)
  return session && matches(session) ? session : undefined
}
function matches(session:Session) {
  const current = memoIdentity()
  return current?.account === session.account && current.login === session.profile?.login
}

const CONFIRM: Record<string,string> = { grant:"관리자 지정", revoke:"권한 해제", disable:"접근 중지", enable:"접근 허용" }
const labels = ["서버 상태","직원과 권한","백업과 복구","배포","원래 화면","전화 연동","이미지 저장소"]
const time = timeText
export function SystemSettings({session,close}:{session:Session;close:()=>void}) {
  // 계정이나 서버가 바뀌면 이전 화면의 초안과 비밀 입력을 모두 제거한다.
  return <Settings key={JSON.stringify([session.url,session.account,session.profile?.login])} session={session} close={close}/>
}

function Settings({session,close}:{session:Session;close:()=>void}) {
  const [page, select] = useState(0)
  const [data, display] = useState<System>()
  const [requesting, wait] = useState(false)
  const [phoneBusy,setPhoneBusy]=useState(false)
  const busy=requesting || phoneBusy
  const [loadError,setLoadError]=useState("")
  const [unknown,setUnknown]=useState(false)
  const [storeRevision,resetStore]=useState(0)
  const [pending,setPending]=useState<"close"|"name"|number>()
  const phone=useRef<SettingsEdit>(null)
  const images=useRef<SettingsEdit>(null)
  const [message, setMessage] = useState<{text:string; variant:"default"|"success"|"warning"|"destructive"}>()
  const tell = (text:string, variant:"default"|"success"|"warning"|"destructive"="default") => setMessage(text ? {text,variant} : undefined)
  const [target, account] = useState("")
  const [id, name] = useState("")
  const [confirm, setConfirm] = useState<{op:string;target:string;text:string}>()
  const beeperKey=useRef<HTMLInputElement>(null)
  const locked = useRef(false)
  const editingName=!!target && id!==data?.staff.find(u=>u.account===target)?.id
  function changePage(next:number) {
    select(next)
    setConfirm(undefined)
    tell("")
  }
  function navigate(next:"close"|number) {
    if (busy || next===page) return
    const check=settingsLeave(next==="close",editingName,!!beeperKey.current?.value,[phone.current,images.current])
    if (check!=="allow") setPending(next)
    else if (next==="close") close()
    else changePage(next)
  }
  const leave=()=>navigate("close")
  async function run(op="status", employee="", version?:string) {
    if (locked.current || phoneBusy || !matches(session)) return
    locked.current = true
    wait(true)
    tell("")
    setConfirm(undefined)
    try {
      const login = data?.staff.find(u=>u.account===employee)?.login
      const savingKey=op==="beeperSave"
      const payload=savingKey?{apiKey:beeperKey.current?.value.trim()}:{target:employee,id,version,login}
      if(savingKey && beeperKey.current) beeperKey.current.value=""
      const result = await request<System>(session, "admin."+op, payload,savingKey?20000:10000)
      if(savingKey && matches(session)) tell("Google Messages 연결을 확인하고 서버 PC에 API 키를 저장했습니다.","success")
      if (!matches(session)) return
      if (result.rolesOnly) select(1)
      if (op==="grant" || op==="revoke") tell((login || employee)+" 계정의 관리자 권한을 "+(op==="grant"?"지정":"해제")+"했습니다.","success")
      display(result)
      setLoadError("")
      setUnknown(false)
      if (op==="rename") account("")
      if (op==="backup") tell("백업을 저장했습니다.","success")
      if (op==="check" || op==="apply") tell("요청을 보냈습니다. 잠시 후 새로고침하세요.")
      return true
    } catch (err) {
      if (err instanceof SessionExpired) display(undefined)
      const reason=err instanceof Error ? err.message : "연결을 확인하세요."
      if (err instanceof RequestError && err.result==="unknown") setUnknown(true)
      else if (op==="status" || err instanceof SessionExpired) setLoadError(reason)
      else tell(reason,"destructive")
    } finally { locked.current=false; wait(false) }
  }
  async function saveImages(store: ImageStoreInput) {
    if (locked.current || !matches(session)) throw Error("진행 중인 작업이 끝난 뒤 다시 저장하세요.")
    locked.current = true
    wait(true)
    tell("")
    try {
      // 서버가 업로드, 공개 주소, CORS를 차례로 확인한다(각 15초).
      const result = await request<System>(session,"admin.imageSave",{store},60000)
      if (matches(session)) display(result)
    } catch (err) {
      if (err instanceof SessionExpired) { display(undefined); setLoadError(err.message) }
      throw err
    } finally { locked.current=false; wait(false) }
  }
  useEffect(()=>{
    void run()
  },[session])
  useEffect(()=>{
    if(page!==3 || data?.rolesOnly || !data || unknown) return
    let live=true,loading=false
    const timer=window.setInterval(async()=>{
      if(loading || locked.current || !matches(session)) return
      loading=true
      try {
        const next=await request<System>(session,"admin.status")
        if(live && matches(session) && !locked.current) {
          display(next)
          if(next.rolesOnly) select(1)
          setLoadError("")
        }
      } catch(err) {
        if(live && err instanceof SessionExpired) display(undefined)
        if(live) setLoadError("배포 현황을 갱신하지 못했습니다.")
      } finally {loading=false}
    },10000)
    return ()=>{live=false;clearInterval(timer)}
  },[page,session,!!data,data?.rolesOnly,unknown])
  return <DialogFrame label="시스템 관리" onClose={busy ? undefined : leave} className="w-[600px] text-body">
    <div className="flex max-h-[calc(100vh-32px)] flex-col">
    <DialogTitle title="시스템 관리" onClose={leave} disabled={busy}
      tools={data && !loadError && !unknown && <Button variant="ghost" size="icon" aria-label="새로고침" disabled={busy} onClick={()=>run()}><RefreshCw/></Button>}/>
    {data && !data.rolesOnly && <ToggleGroup type="single" variant="line" aria-label="시스템 관리 화면" className="px-2" disabled={busy}
      value={String(page)} onValueChange={v=>{if(v) navigate(Number(v))}}>
      {labels.map((label,i)=><ToggleGroupItem className="px-2" key={label} value={String(i)}>{label}</ToggleGroupItem>)}
    </ToggleGroup>}
    <div className="min-h-0 max-h-[68vh] space-y-4 overflow-auto p-5">
      {data && unknown && <ReloadWarning reading={busy} reload={()=>void run()}>변경 결과를 확인하지 못했습니다. 설정을 다시 불러와 확인하세요.</ReloadWarning>}
      {data && !unknown && loadError && <ReloadWarning reading={busy} reload={()=>void run()}>설정을 갱신하지 못해 이전 정보를 표시합니다. 다시 불러온 뒤 변경할 수 있습니다.</ReloadWarning>}
      {message && <Alert variant={message.variant}><AlertDescription>{message.text}</AlertDescription></Alert>}
      {!data ? loadError ? <LoadFailed reload={()=>void run()} reading={busy}>{loadError}</LoadFailed> :
        <Loading>관리 권한을 확인하는 중…</Loading> : <fieldset disabled={unknown || !!loadError || busy} className="min-w-0 space-y-4">
        {page===0 ? <>
        <strong className="font-semibold">공동 메모 서버 · {new URL(session.url).host}</strong>
        {data.deployment?.beeper?.alert && <Button variant="outline" className="text-danger-fg" onClick={()=>navigate(3)}>문자 발송 장애 · 배포 현황 열기</Button>}
        {!!data.phoneAlerts?.length && <Button variant="outline" className="text-danger-fg" onClick={()=>navigate(5)}>
          전화기 {data.phoneAlerts.join(", ")} 연결 확인 필요 · 전화 연동 열기
        </Button>}
        <dl className="grid grid-cols-2 gap-3 face-panel rounded-lg bg-background p-4 tabular-nums [&_dt]:text-muted-foreground">
          <dt>실행 버전</dt><dd>{data.version}</dd>
          <dt>가동 시간</dt><dd>{Math.floor(data.uptime/3600)}시간 {Math.floor(data.uptime/60)%60}분</dd>
          <dt>사용 가능 계정</dt><dd>{data.staff.filter(u=>!u.disabled).length}명</dd>
          <dt>주문 접수 확인 필요</dt><dd>{data.pending}건</dd>
        </dl>
      </> : page===1 ? <>
        {data.rolesOnly && <strong className="font-semibold">직원 및 권한</strong>}
        <p className="text-muted-foreground">{data.local
          ? "서버 PC에서 관리자를 지정하면 해당 계정은 사내 어느 PC에서든 시스템을 관리할 수 있습니다."
          : "관리자 지정과 해제는 메모 서버 PC에서 할 수 있습니다."}</p>
        {target && <div className="flex gap-2">
          <Input aria-label="멘션 표시 이름" value={id} onChange={e=>name(e.target.value)} maxLength={32}/>
          <Button variant="outline" onClick={()=>{ if (editingName) setPending("name"); else account("") }}>취소</Button>
          <Button disabled={busy || !id.trim()} onClick={()=>run("rename",target)}>저장</Button>
        </div>}
        <fieldset disabled={!!target} className="divide-y divide-table-line">{data.staff.map(u=><div className="space-y-2 py-3" key={u.account}>
          <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-44 flex-1">
            <strong className="block font-semibold break-all">@{u.id} · {u.login ?? u.account}{u.account===session.account && " (나)"}</strong>
            <span className="text-label text-muted-foreground">{u.name} · 최근 접속 {u.last ? time(u.last) : "기록 없음"}</span>
          </div>
          {u.admin && <strong className="font-semibold text-primary">관리자</strong>}
          {u.legacy && <span>기존 키 사용</span>}
          {data.local && <>
            {!u.admin && <Button size="sm" variant="outline" disabled={busy || u.disabled || !u.login}
              onClick={()=>{account("");setConfirm({op:"grant",target:u.account,text:(u.login+" 계정에 직원 관리, 백업, 서버 업데이트 권한을 줄까요?"+(u.legacy?" 기존 키는 만료됩니다.":""))})}}>관리자 지정</Button>}
            {(u.admin || u.legacy) && <Button size="sm" variant="outline" disabled={busy}
              onClick={()=>{account("");setConfirm({op:"revoke",target:u.account,text:(u.login || u.account)+" 계정의 관리자 권한을 해제할까요?"})}}>권한 해제</Button>}
          </>}
          {!data.rolesOnly && !u.admin && !u.protected && <>
            <Button size="sm" variant="outline" disabled={busy || !u.login} onClick={()=>{account(u.account);name(u.id);setConfirm(undefined)}}>표시 이름</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={()=>setConfirm({op:u.disabled?"enable":"disable",target:u.account,text:"@"+u.id+"의 접근을 "+(u.disabled?"허용":"중지")+"할까요?"})}>{u.disabled?"중지됨 · 허용":"접근 중지"}</Button>
          </>}
          </div>
          {confirm?.target===u.account && <div className="face-panel flex items-center gap-2 rounded-lg bg-background p-3">
            <span className="flex-1">{confirm.text}</span>
            <Button variant="outline" onClick={()=>setConfirm(undefined)}>취소</Button>
            <Button key={confirm.op} {...confirmFocus} disabled={busy} onClick={()=>run(confirm.op,confirm.target)}>{CONFIRM[confirm.op]}</Button>
          </div>}
        </div>)}</fieldset>
      </> : page===2 ? <>
        <p>최근 백업　{data.backup ? time(Number(data.backup.slice(5,18))) : "아직 없음"}</p>
        <Button disabled={busy} onClick={()=>run("backup")}>지금 백업</Button>
        <p className="text-muted-foreground">메모와 직원 설정을 서버의 backups 폴더에 저장합니다. 복구는 서버를 중지한 뒤 관리자가 백업 파일을 확인하고 진행합니다.</p>
      </> : page===5 || page===6 ? null : page===4 ? <Fallbacks events={data.fallbacks ?? []}/> : <>
        <Deployments data={data.deployment} version={data.version} available={data.update?.available}/>
        {data.deployment?.beeper?.configured!==undefined && <section className="space-y-2">
          <label className="block font-medium" htmlFor="beeper-key">서버 PC의 Beeper API 키 · {data.deployment.beeper.configured?"등록됨":"미등록"}</label>
          <div className="flex items-center gap-2">
            <Input id="beeper-key" ref={beeperKey} type="password" autoComplete="off" spellCheck={false} maxLength={8192}
              className="min-w-0 flex-1" disabled={busy} placeholder={data.deployment.beeper.configured?"교체할 때만 새 키 입력":"Beeper Desktop API 토큰 입력"}/>
            <Button disabled={busy} onClick={()=>{if(!beeperKey.current?.value.trim()) {beeperKey.current?.focus();return} void run("beeperSave")}}>
              {data.deployment.beeper.configured?"확인 후 교체":"확인 후 저장"}
            </Button>
          </div>
          <p className="text-label text-muted-foreground">서버 PC에서 발급한 키를 입력하세요. Google Messages 연결 확인에 실패하면 기존 키를 유지합니다.</p>
        </section>}
        <p>{data.update?.state ?? "서버 관리 프로그램으로 실행해야 업데이트할 수 있습니다."}</p>
        {data.update?.checked && <p>마지막 확인　{time(data.update.checked)}</p>}
        {data.update && <div className="flex gap-2">
          <Button variant="outline" disabled={busy} onClick={()=>run("check")}>새 버전 확인</Button>
          {data.update.available && <Button disabled={busy} onClick={async()=>{
            const version=data.update!.available!
            if(await ask({title:`메모 서버에 ${version} 버전을 적용할까요?`,body:"백업한 뒤 서버를 재시작합니다. 재시작하는 동안 모든 직원이 메모를 쓸 수 없습니다.",action:"백업하고 적용"})) void run("apply","",version)
          }}>{data.update.available} 적용</Button>}
        </div>}
      </>}
      {!data.rolesOnly && <>
        <PhoneSettings ref={phone} session={session} staff={data.staff} visible={page===5} onBusy={setPhoneBusy}/>
        <div hidden={page!==6}>
          <ImageStoreSettings key={storeRevision} ref={images} store={data.images} busy={busy} save={saveImages}
            reload={async()=>{if(await run()) resetStore(n=>n+1)}}/>
        </div>
      </>}
      </fieldset>}
    </div>
    </div>
    {(pending==="close" || pending==="name") && <LeaveDialog onStay={()=>setPending(undefined)} onLeave={()=>{
      setPending(undefined)
      if (pending==="close") close()
      else account("")
    }}/>}
    {typeof pending==="number" && <ConfirmDialog title="인증 정보를 지우고 이동할까요?"
      body="입력한 로그인 정보와 키만 지웁니다. 이름, 담당자 등 다른 수정 내용은 이 창에 남습니다."
      action="지우고 이동" cancel="계속 수정" destructive onAnswer={yes=>{
        setPending(undefined)
        if (!yes || busy) return
        if (beeperKey.current) beeperKey.current.value=""
        phone.current?.clearSensitive()
        images.current?.clearSensitive()
        changePage(pending)
      }}/>}
  </DialogFrame>
}

const REASON_LABEL: Record<string,string> = { missing:"기능 없음", hard:"찾기 어려움", error:"오류", habit:"원래 화면이 편함", skip:"건너뜀" }
const KIND_LABEL: Record<string,string> = { shell:"전체 화면", table:"표", edit:"플토 수정 모드" }
const seconds = (ms?:number) => ms === undefined ? "" : ms < 60000 ? Math.round(ms/1000)+"초" : Math.round(ms/60000)+"분"

/** 최근 30일 원래 화면 전환: 화면별 횟수와 이유, 그리고 최근 기록(직전 동작 포함). */
function Fallbacks({events}:{events:(FallbackEvent & {at:number; who:string})[]}) {
  const switches = events.filter(e => e.kind !== "return")
  if (!switches.length) return <p className="text-muted-foreground">최근 30일 동안 원래 화면으로 바꾼 기록이 없습니다.</p>
  const byScreen = new Map<string,{title:string; count:number; people:Set<string>; reasons:Record<string,number>}>()
  for (const e of switches) {
    const key = e.screen || "알 수 없음"
    const row = byScreen.get(key) ?? {title:e.title || key, count:0, people:new Set(), reasons:{}}
    row.count++
    row.people.add(e.who)
    const reason = e.kind === "edit" ? "edit" : e.reason ?? "물음 없음"
    row.reasons[reason] = (row.reasons[reason] ?? 0) + 1
    byScreen.set(key,row)
  }
  const label = (r:string) => r === "edit" ? "플토 수정 모드" : REASON_LABEL[r] ?? r
  return <>
    <p className="text-muted-foreground">최근 30일 · 이유는 같은 화면에서 하루 한 번만 묻습니다. 직원은 별칭으로만 구분합니다.</p>
    <div className="divide-y divide-table-line">{[...byScreen.values()].sort((a,b)=>b.count-a.count).map(r=><div key={r.title} className="py-2">
      <strong className="block font-semibold">{r.title} · {r.count}회 · {r.people.size}명</strong>
      <span className="text-label text-muted-foreground">{Object.entries(r.reasons).sort((a,b)=>b[1]-a[1]).map(([k,n])=>label(k)+" "+n).join(" · ")}</span>
    </div>)}</div>
    <strong className="block pt-2 font-semibold">최근 기록</strong>
    <div className="divide-y divide-table-line">{events.slice(0,30).map((e,i)=><div key={e.at+":"+i} className="py-2">
      <span className="block">{time(e.at)} · {e.title || e.screen} · {e.kind === "return"
        ? (KIND_LABEL[e.from ?? ""] ?? "")+" 새 화면으로 돌아옴 · 원래 화면에서 "+seconds(e.backMs)
        : KIND_LABEL[e.kind]+(e.reason ? " · "+REASON_LABEL[e.reason] : "")+" · 화면에 들어온 뒤 "+seconds(e.screenMs)}</span>
      {e.note && <span className="block">“{e.note}”</span>}
      {e.kind !== "return" && e.actions.length > 0 && <span className="block text-label text-muted-foreground">{e.actions.join(" → ")}</span>}
    </div>)}</div>
  </>
}
