import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { memoIdentity } from "@/bridge/erp-shell"
import { request, type Session } from "@/bridge/team-memos"

type System = {
  uptime: number; pending: number; version: string; backup?: string
  update: null | {state: string; available: string|null; checked: number|null}
  staff: {account:string; id:string; login?:string; name?:string; last?:number; admin:boolean; disabled:boolean}[]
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
  return session && memoIdentity()?.account === session.account ? session : undefined
}

const labels = ["서버 상태","직원 및 권한","백업 및 복구","업데이트"]
const time = (n:number) => new Date(n).toLocaleString("ko-KR")
export function SystemSettings({session,close}:{session:Session;close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [page, select] = useState(0)
  const [data, display] = useState<System>()
  const [busy, wait] = useState(false)
  const [message, tell] = useState("")
  const [target, account] = useState("")
  const [id, name] = useState("")
  const [key, setKey] = useState("")
  const [confirm, ask] = useState<{op:string;target:string;text:string}>()
  const locked = useRef(false)
  async function run(op="status", employee="", version?:string) {
    if (locked.current || memoIdentity()?.account !== session.account) return
    locked.current = true
    wait(true)
    tell("")
    ask(undefined)
    try {
      const result = await request<System>({...session,key:key.trim()}, "admin."+op, {target:employee,id,version})
      display(result)
      account("")
      if (op==="backup") tell("백업을 저장했습니다.")
      if (op==="check" || op==="apply") tell("요청을 보냈습니다. 잠시 후 새로고침하세요.")
    } catch (err) {
      tell(err instanceof Error ? err.message : "연결을 확인하세요.")
    } finally { locked.current=false; wait(false) }
  }
  useEffect(()=>{
    const node = dialog.current!
    node.showModal()
    return ()=>node.close()
  },[session])
  return <dialog ref={dialog} aria-label="시스템 관리" onCancel={e=>{e.preventDefault();if(!busy)close()}}
    onKeyDown={e=>e.stopPropagation()}
    className="fixed inset-0 m-auto w-[600px] max-w-[94vw] rounded-lg border bg-background p-0 text-body text-foreground shadow-elev-3 backdrop:bg-overlay">
    <div className="flex items-center gap-2 border-b px-5 py-3">
      <strong className="flex-1 text-title">시스템 관리</strong>
      {data && <Button variant="ghost" size="icon-sm" aria-label="새로고침" disabled={busy} onClick={()=>run()}><RefreshCw/></Button>}
      <Button variant="ghost" size="icon-sm" aria-label="닫기" disabled={busy} onClick={close}><X/></Button>
    </div>
    {data && <div className="flex gap-2 border-b px-5">
      {labels.map((label,i)=><Button key={label} disabled={busy} variant="ghost"
        className="h-10 rounded-none border-b-2 border-transparent aria-current:border-foreground"
        aria-current={page===i ? "page":undefined} onClick={()=>{select(i);ask(undefined);tell("")}}>{label}</Button>)}
    </div>}
    <div className="max-h-[65vh] min-h-56 space-y-4 overflow-auto p-5">
      {message && <p role="status" className="rounded-md bg-muted p-3">{message}</p>}
      {!data ? <form className="space-y-3" onSubmit={e=>{e.preventDefault();void run()}}>
        <label className="block">관리자 연결 키
          <Input className="mt-2" autoComplete="off" type="password" value={key} onChange={e=>setKey(e.target.value)}/>
        </label>
        <Button type="submit" disabled={busy || !key.trim()}>관리자 인증</Button>
      </form> : page===0 ? <>
        <strong>공동 메모 서버 · {new URL(session.url).host}</strong>
        <dl className="grid grid-cols-2 gap-3">
          <dt>실행 버전</dt><dd>{data.version}</dd>
          <dt>가동 시간</dt><dd>{Math.floor(data.uptime/3600)}시간 {Math.floor(data.uptime/60)%60}분</dd>
          <dt>사용 가능 계정</dt><dd>{data.staff.filter(u=>!u.disabled).length}명</dd>
          <dt>주문 접수 확인 필요</dt><dd>{data.pending}건</dd>
        </dl>
      </> : page===1 ? <>
        {target && <div className="flex gap-2">
          <Input aria-label="멘션 표시 이름" value={id} onChange={e=>name(e.target.value)} maxLength={32}/>
          <Button variant="outline" onClick={()=>account("")}>취소</Button>
          <Button disabled={busy || !id.trim()} onClick={()=>run("rename",target)}>저장</Button>
        </div>}
        {confirm && <div className="flex items-center gap-2 rounded-md bg-muted p-3">
          <span className="flex-1">{confirm.text}</span>
          <Button variant="outline" onClick={()=>ask(undefined)}>취소</Button>
          <Button onClick={()=>run(confirm.op,confirm.target)}>확인</Button>
        </div>}
        <div className="divide-y">{data.staff.map(u=><div className="flex items-center gap-2 py-2" key={u.account}>
          <div className="min-w-0 flex-1">
            <strong className="block truncate">@{u.id} · {u.name} {u.login ?? u.account}</strong>
            <span className="text-label text-muted-foreground">최근 접속 {u.last ? time(u.last) : "기록 없음"}</span>
          </div>
          {u.admin ? "관리자" : <>
            <Button size="sm" variant="outline" disabled={busy || !u.login} onClick={()=>{account(u.account);name(u.id);ask(undefined)}}>표시 이름</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={()=>ask({op:u.disabled?"enable":"disable",target:u.account,text:"@"+u.id+"의 접근을 "+(u.disabled?"허용":"중지")+"할까요?"})}>{u.disabled?"중지됨 · 허용":"접근 중지"}</Button>
          </>}
        </div>)}</div>
      </> : page===2 ? <>
        <p>최근 백업　{data.backup ? time(Number(data.backup.slice(5,18))) : "아직 없음"}</p>
        <Button disabled={busy} onClick={()=>run("backup")}>지금 백업</Button>
        <p className="text-muted-foreground">메모와 직원 설정을 서버의 backups 폴더에 저장합니다. 복구는 서버를 중지한 뒤 관리자가 백업 파일을 확인하고 진행합니다.</p>
      </> : <>
        <p>현재 버전　{data.version}</p>
        <p>{data.update?.state ?? "서버 관리 프로그램으로 실행해야 업데이트할 수 있습니다."}</p>
        {data.update?.checked && <p>마지막 확인　{time(data.update.checked)}</p>}
        {data.update && <div className="flex gap-2">
          <Button variant="outline" disabled={busy} onClick={()=>run("check")}>새 버전 확인</Button>
          {data.update.available && <Button disabled={busy} onClick={()=>{
            if(window.confirm("메모 서버를 백업하고 재시작합니다. 업데이트를 적용할까요?")) void run("apply","",data.update!.available!)
          }}>{data.update.available} 적용</Button>}
        </div>}
      </>}
    </div>
  </dialog>
}
