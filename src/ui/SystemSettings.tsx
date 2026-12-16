import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { workTabKey } from "@/bridge/erp-shell"
import { request, type Session } from "@/bridge/team-memos"

type System = {
  uptime: number; pending: number; version: string; backup?: string; token?: string
  update: null | {state: string; available: string|null; checked: number|null}
  staff: {account:string; id:string; admin:boolean; disabled:boolean}[]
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
  return session && workTabKey()?.endsWith(":"+session.account) ? session : undefined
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
  const [secret, reveal] = useState("")
  const [confirm, ask] = useState<{op:string;target:string;text:string}>()
  const locked = useRef(false)
  async function run(op="status", employee="", version?:string) {
    if (locked.current || !workTabKey()?.endsWith(":"+session.account)) return
    locked.current = true
    wait(true)
    tell("")
    ask(undefined)
    try {
      const result = await request<System>(session, "admin."+op, {target:employee,id,version})
      display(result)
      if (result.token) reveal(result.token)
      if (op==="add") { account(""); name("") }
      if (op==="backup") tell("백업을 저장했습니다.")
      if (op==="check" || op==="apply") tell("요청을 보냈습니다. 잠시 후 새로고침하세요.")
    } catch (err) {
      tell(err instanceof Error ? err.message : "연결을 확인하세요.")
    } finally { locked.current=false; wait(false) }
  }
  useEffect(()=>{
    const node = dialog.current!
    node.showModal()
    void run()
    return ()=>node.close()
  },[session])
  return <dialog ref={dialog} aria-label="시스템 관리" onCancel={e=>{e.preventDefault();if(!busy)close()}}
    onKeyDown={e=>e.stopPropagation()}
    className="fixed inset-0 m-auto w-[600px] max-w-[94vw] rounded-lg border bg-background p-0 text-body text-foreground backdrop:bg-foreground/20">
    <div className="flex items-center gap-2 border-b px-5 py-3">
      <strong className="flex-1 text-title">시스템 관리</strong>
      <Button variant="ghost" size="icon-sm" aria-label="새로고침" disabled={busy} onClick={()=>run()}><RefreshCw/></Button>
      <Button variant="ghost" size="icon-sm" aria-label="닫기" disabled={busy} onClick={close}><X/></Button>
    </div>
    <div className="flex gap-2 border-b px-5">
      {labels.map((label,i)=><Button key={label} disabled={busy || !!secret} variant="ghost"
        className="h-10 rounded-none border-b-2 border-transparent aria-current:border-foreground"
        aria-current={page===i ? "page":undefined} onClick={()=>{select(i);ask(undefined);tell("")}}>{label}</Button>)}
    </div>
    <div className="max-h-[65vh] min-h-56 space-y-4 overflow-auto p-5">
      {message && <p role="status" className="rounded-md bg-muted p-3">{message}</p>}
      {secret && <section className="space-y-2 rounded-md border p-3">
        <strong>개인 연결 키 · 한 번만 표시됩니다</strong>
        <Input readOnly aria-label="발급된 연결 키" value={secret} onFocus={e=>e.target.select()}/>
        <Button size="sm" onClick={()=>reveal("")}>키 확인 완료</Button>
      </section>}
      {!data ? busy && "서버 확인 중…" : page===0 ? <>
        <strong>공동 메모 서버 · {new URL(session.url).host}</strong>
        <dl className="grid grid-cols-2 gap-3">
          <dt>실행 버전</dt><dd>{data.version}</dd>
          <dt>가동 시간</dt><dd>{Math.floor(data.uptime/3600)}시간 {Math.floor(data.uptime/60)%60}분</dd>
          <dt>사용 가능 계정</dt><dd>{data.staff.filter(u=>!u.disabled).length}명</dd>
          <dt>주문 접수 확인 필요</dt><dd>{data.pending}건</dd>
        </dl>
      </> : page===1 ? <>
        <div className="flex gap-2">
          <Input aria-label="계정 번호" value={target} onChange={e=>account(e.target.value.trim())} placeholder="계정 번호 (100:2)"/>
          <Input aria-label="멘션 ID" value={id} onChange={e=>name(e.target.value.trim())} placeholder="멘션 ID"/>
          <Button disabled={busy||!!secret||!id||!target} onClick={()=>run("add",target)}>직원 추가</Button>
        </div>
        {confirm && <div className="flex items-center gap-2 rounded-md bg-muted p-3">
          <span className="flex-1">{confirm.text}</span>
          <Button variant="outline" onClick={()=>ask(undefined)}>취소</Button>
          <Button onClick={()=>run(confirm.op,confirm.target)}>확인</Button>
        </div>}
        <div className="divide-y">{data.staff.map(u=><div className="flex items-center gap-2 py-2" key={u.account}>
          <strong className="flex-1 truncate">@{u.id}</strong>
          <span className="text-muted-foreground">{u.account}</span>
          {u.admin ? "관리자" : <>
            <Button size="sm" variant="outline" disabled={busy||!!secret} onClick={()=>ask({op:"rotate",target:u.account,text:"@"+u.id+"의 기존 키를 폐기하고 재발급할까요?"})}>키 재발급</Button>
            <Button size="sm" variant="ghost" disabled={busy||!!secret} onClick={()=>ask({op:u.disabled?"enable":"disable",target:u.account,text:"@"+u.id+"의 접근을 "+(u.disabled?"허용":"중지")+"할까요?"})}>{u.disabled?"중지됨 · 허용":"접근 중지"}</Button>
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
