import {useEffect} from "react"
import {request,type Session} from "@/bridge/team-memos"

// 평소에는 서버 응답을 기다린다. 배포 직후에만 디스크를 짧게 재확인한다.
export function useDeployment(session:Session,enabled:boolean) {
  useEffect(()=>{
    if(!enabled) return
    let live=true, reading=false, observed="0.0.0", until=0, timer=0
    const probe=()=>{
      window.clearTimeout(timer)
      timer=window.setTimeout(probe,5000)
      window.dispatchEvent(new Event("whui:deployment-probe"))
    }
    async function receive(event:Event) {
      if(reading) return
      window.clearTimeout(timer)
      reading=true
      let delay=4000
      try {
        const {device,running,disk}=JSON.parse((event as CustomEvent).detail)
        if(typeof device!=="string" || typeof running!=="string") return
        const quick=Date.now()<until && disk!==observed && observed.localeCompare(disk??"0.0.0","en",{numeric:true})>0
        const result=await request<{version:string}>(session,"deployment.report",
          {device,running,disk,observed,quick},27000)
        if(result.version!==observed) {
          observed=result.version
          until=Date.now()+60000
        }
        delay=Date.now()<until ? 2000 : 1000
      } catch { /* 서버 교체 중에는 다음 연결에서 다시 보고한다. */ }
      finally {
        reading=false
        if(live) timer=window.setTimeout(probe,delay)
      }
    }
    // 동일 출처의 여러 탭이 서버 연결을 모두 점유하지 않게 한 탭만 수신한다.
    const abort=new AbortController()
    let release:(()=>void)|undefined
    void navigator.locks.request("plto-deployment",{signal:abort.signal},async()=>{
      if(!live) return
      window.addEventListener("whui:deployment-info",receive)
      probe()
      await new Promise<void>(resolve=>{release=resolve})
    }).catch(()=>{})
    return ()=>{
      live=false
      abort.abort()
      release?.()
      window.clearTimeout(timer)
      window.removeEventListener("whui:deployment-info",receive)
    }
  },[session,enabled])
}
