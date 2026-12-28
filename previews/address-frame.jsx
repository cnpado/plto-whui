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
// 주소 API의 응답만 가상으로 돌려준다.
const searchAddress=async()=>({total:2,pages:1,rows:[
  {zipNo:"00001",roadAddr:"가상시 예시구 새견본로 25 (예시동)",jibunAddr:"가상시 예시구 예시동 12-3"},
  {zipNo:"00002",roadAddr:"가상시 예시구 새견본로 27 (예시동)",jibunAddr:"가상시 예시구 예시동 12-5"},
]})
function Demo() {
  const [values,setValues]=useState(initial)
  const [open,setOpen]=useState(true)
  if(!open) return <Button variant="outline" onClick={()=>setOpen(true)}>주소 다시 수정</Button>
  return <CellEditor req={{uniq:"demo",keys:COLUMN_EDITS.to_addr1,rect:{left:8,top:0,bottom:8,width:320},values,originals,bundleMates:0}}
    searchAddress={searchAddress} onCancel={()=>setOpen(false)} onApply={next=>{setValues(next);setOpen(false)}}/>
}
createRoot(container).render(<Demo/>)
parent.postMessage({type:"preview-size",height:["open","picked","closed"].includes(scenario)?560:336},"*")

function whenReady(test,act) {
  const observer=new MutationObserver(check)
  function check() {
    const target=test()
    if(!target) return
    observer.disconnect()
    act(target)
  }
  observer.observe(container,{childList:true,subtree:true,attributes:true})
  check()
}
const button=label=>Array.from(container.querySelectorAll("button")).find(b=>b.textContent.trim()===label && !b.disabled)
if(["open","picked","closed"].includes(scenario)) whenReady(()=>button("주소 검색"),trigger=>{
  trigger.click()
  if(scenario==="closed") return whenReady(()=>container.querySelector('dialog [aria-label="닫기"]'),b=>b.click())
  whenReady(()=>container.querySelector("dialog input"),field=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,"새견본로 25")
    field.dispatchEvent(new Event("input",{bubbles:true}))
    whenReady(()=>button("검색"),b=>b.click())
    if(scenario==="picked") whenReady(()=>container.querySelector("[data-address]"),b=>b.click())
  })
})
