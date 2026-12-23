/// <reference types="chrome" />
import {createRoot} from "react-dom/client"
import {useState} from "react"
import {Button} from "@/components/ui/button"
import {Input} from "@/components/ui/input"
import {beeper,mobile} from "./lib/beeper"

const origins=["http://127.0.0.1/*"]
type Accounts=Awaited<ReturnType<ReturnType<typeof beeper>["accounts"]>>
function Composer({initial,saved}:{initial:string,saved:string}) {
  const [phone,setPhone]=useState(initial)
  const [token,setToken]=useState(saved)
  const [list,setList]=useState<Accounts>([])
  const [account,setAccount]=useState("")
  const [text,setText]=useState("")
  const [status,setStatus]=useState("")
  const [busy,setBusy]=useState(false)
  const [sent,setSent]=useState(false)
  async function run(send:boolean) {
    setBusy(true)
    setStatus("")
    try {
      if(send) {
        await beeper(token.trim()).send(account,phone,text.trim())
        setSent(true)
        setStatus("Beeper가 전송 요청을 접수했습니다. 전달 상태는 Beeper에서 확인하세요.")
      } else {
        if(!await chrome.permissions.request({origins})) throw Error("이 PC의 Beeper 접근을 허용해 주세요.")
        const items=await beeper(token.trim()).accounts()
        if(!items.length) throw Error("Beeper에서 Google Messages를 먼저 연결하세요.")
        await chrome.storage.session.set({beeperToken:token.trim()})
        setList(items)
        setAccount(items.length===1?items[0].accountID:"")
      }
    } catch(e) {
      setStatus(e instanceof Error && e.name==="Error"?e.message:"이 PC의 Beeper 실행 상태와 Desktop API 설정을 확인하세요.")
    } finally {setBusy(false)}
  }
  return <section className="space-y-4 bg-background p-5 text-foreground">
    <h1 className="panel-heading">고객 문자 작성</h1>
    <fieldset disabled={busy||sent} className="space-y-4">
      <label className="block space-y-1"><span>받는 번호</span>
        <Input type="tel" value={phone} placeholder="010-0000-0000" onChange={e=>setPhone(e.target.value)}/>
      </label>
      {!list.length ? <>
        <label className="block space-y-1"><span>Beeper Desktop API 토큰</span>
          <Input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)}/>
        </label>
        <p className="text-label text-muted-foreground">이 PC의 Beeper 설정에서 Desktop API를 켜고 토큰을 발급하세요. 토큰은 현재 브라우저 세션 동안 확장 프로그램에만 보관합니다.</p>
        <Button disabled={!token.trim()} onClick={()=>run(false)}>Google Messages 계정 확인</Button>
      </> : <>
        <div className="space-y-1">
          <p>보내는 계정 · Google Messages</p>
          {list.map(a=><Button className="w-full" key={a.accountID} variant={account===a.accountID?"default":"outline"} aria-pressed={account===a.accountID} onClick={()=>setAccount(a.accountID)}>
            <span className="truncate">{a.user?.phoneNumber||a.user?.fullName} · {a.accountID}</span></Button>)}
        </div>
        <label className="block space-y-1"><span>문자 내용</span>
          <textarea className="h-36 w-full rounded-md bg-muted p-3 focus-visible:outline-ring" value={text} onChange={e=>setText(e.target.value)} maxLength={1000}/>
        </label>
        <p className="text-label text-muted-foreground">SMS 또는 RCS로 전송되며 통신 요금이 발생할 수 있습니다.</p>
        <Button disabled={!mobile(phone)||!text.trim()||!account} onClick={()=>run(true)}>{phone} 전송</Button>
      </>}
    </fieldset>
    <p role="status" className="text-table">{busy?"Beeper 응답 대기 중…":status}</p>
    <div className="flex justify-end gap-2">
      {token && <Button variant="ghost" disabled={busy} onClick={()=>{void chrome.storage.session.remove("beeperToken");setToken("");setList([]);setStatus("")}}>토큰 지우기</Button>}
      <Button variant="outline" disabled={busy} onClick={()=>window.close()}>닫기</Button>
    </div>
  </section>
}

async function start() {
  const key=location.hash.slice(1)
  const data=await chrome.storage.session.get([key,"beeperToken"])
  if(/^[a-f0-9-]{36}$/.test(key)) await chrome.storage.session.remove(key)
  const phone=data[key]
  createRoot(document.querySelector("main")!).render(<Composer initial={typeof phone==="string" && /^010\d{8}$/.test(phone)?phone:""} saved={typeof data.beeperToken==="string"?data.beeperToken:""}/>)
}
void start()
