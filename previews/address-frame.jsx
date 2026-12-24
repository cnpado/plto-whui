import {useState} from "react"
import {createRoot} from "react-dom/client"
import {Button} from "@/components/ui/button"
import {bridgeShadowFocus} from "@/lib/portal"
import {CellEditor} from "@/ui/CellEditor"
import {COLUMN_EDITS} from "@/bridge/order-edit"

const scenario=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
shadow.append(style,container)

const originals={to_zipcd:scenario==="nozip"?"":"00000",to_addr1:"가상시 예시구 견본로 1 101동 202호",to_addr2:""}
const initial={...originals,...(scenario==="empty"?{to_addr1:""}:scenario==="long"?{to_addr1:"가상시 예시구 견본로 ".repeat(10)}:{})}
// 플토 검색 창의 응답만 가상으로 돌려준다.
async function searchAddress() {
  if(scenario==="failed") throw Error("주소 검색 창을 열지 못했습니다.")
  return scenario==="closed"?null:{zip:"00001",address:"가상시 예시구 새견본로 25 (예시동)"}
}
function Demo() {
  const [values,setValues]=useState(initial)
  const [open,setOpen]=useState(true)
  if(!open) return <Button variant="outline" onClick={()=>setOpen(true)}>주소 다시 수정</Button>
  return <CellEditor req={{uniq:"demo",keys:COLUMN_EDITS.to_addr1,rect:{left:8,top:0,bottom:8,width:320},values,originals,bundleMates:0}}
    searchAddress={searchAddress} onCancel={()=>setOpen(false)} onApply={next=>{setValues(next);setOpen(false)}}/>
}
createRoot(container).render(<Demo/>)
parent.postMessage({type:"preview-size",height:336},"*")

if(["picked","closed","failed"].includes(scenario)) {
  const observer=new MutationObserver(press)
  function press() {
    const button=Array.from(container.querySelectorAll("button")).find(b=>b.textContent.trim()==="주소 검색")
    if(!button) return
    observer.disconnect()
    button.click()
  }
  observer.observe(container,{childList:true,subtree:true})
  press()
}
