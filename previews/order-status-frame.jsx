import {useState} from "react"
import {createRoot} from "react-dom/client"
import {bridgeShadowFocus} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {Button} from "@/components/ui/button"
import {HoldDialog,InstructDialog} from "@/ui/OrderStatusDialogs"

const [kind,state]=location.hash.slice(1).split("-")
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
shadow.append(style,container)

// 플토 요청의 결과만 가상으로 돌려준다.
async function respond() {
  if(state==="busy") return new Promise(()=>{})
  if(state==="failed") throw {notice:"처리 결과를 확인하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요."}
}
function Preview() {
  const [message,show]=useState("")
  if(message) return <div className="flex items-center gap-3"><span>{message}</span><Button variant="outline" onClick={()=>show("")}>다시 열기</Button></div>
  const close=()=>show("창을 닫았습니다.")
  const run=async()=>{await respond();show("예시 주문을 처리했습니다.")}
  if(kind==="hold") return <HoldDialog status={state==="unstoring"?"출고보류":"주문보류"} total={3} run={run} close={close}/>
  return <InstructDialog run={run} close={close} request={{
    count:state==="all"?1284:12,all:state==="all",canBundle:state!=="global",stock:state!=="global",
    saved:{bundle:state==="remember",remember:state==="remember"},
  }}/>
}
createRoot(container).render(<Preview/>)
parent.postMessage({type:"preview-size",height:464},"*")
if(["busy","failed"].includes(state)) {
  const observer=new MutationObserver(press)
  function press() {
    const button=container.querySelector("button[type=submit]:not(:disabled)")
    if(!button) return
    observer.disconnect()
    button.click()
  }
  observer.observe(container,{childList:true,subtree:true})
  press()
}
