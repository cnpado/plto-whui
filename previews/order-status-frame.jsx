import {useState} from "react"
import {createRoot} from "react-dom/client"
import {bridgeShadowFocus} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {RequestError} from "@/lib/submission"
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
  if(state==="failed") throw new RequestError("이미 처리한 주문이 있습니다. 주문 상태를 확인하세요.","rejected")
  if(state==="unsure") throw new RequestError("처리 결과를 확인하지 못했습니다. 주문 목록을 새로고침하고 반영 여부를 확인하세요.")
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
parent.postMessage({type:"preview-size",height:524},"*")
if(["busy","failed","unsure","leave"].includes(state)) {
  const observer=new MutationObserver(press)
  function press() {
    const button=container.querySelector("button[type=submit]:not(:disabled)")
    if(!button) return
    observer.disconnect()
    const input=container.querySelector("textarea")
    if(input) {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(input,"수령일 확인 후 발송")
      input.dispatchEvent(new Event("input",{bubbles:true}))
    }
    setTimeout(()=>state==="leave"?container.querySelector("footer button").click():button.click(),0)
  }
  observer.observe(container,{childList:true,subtree:true})
  press()
}
