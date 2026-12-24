import {createRoot} from "react-dom/client"
import {bridgeShadowFocus} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {AddressSearch} from "@/ui/AddressSearch"

const scenario=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
container.className="rounded-lg bg-background shadow-elev-2"
shadow.append(style,container)

const total={few:3,default:3,many:137,moving:137,empty:0}[scenario]??3
let calls=0
// 플토 주소 API의 응답만 가상으로 돌려준다.
const source={
  async search(keyword,page) {
    calls++
    if(scenario==="loading" || (scenario==="moving" && calls>1)) return new Promise(()=>{})
    if(scenario==="failed") throw Error("가상 오류")
    const start=(page-1)*10
    return {total,pages:Math.max(1,Math.ceil(total/10)),rows:Array.from({length:Math.min(10,total-start)},(_,i)=>({
      zipNo:String(10000+start+i),
      roadAddr:"가상특별시 예시구 견본로"+(start+i+1)+"길 "+(i*7+3)+(i===1?" (예시동, 이름이 긴 가상 주상복합 아파트 견본단지)":" (예시동)"),
      jibunAddr:"가상특별시 예시구 예시동 "+(200+start+i)+"-"+(i+1),
    }))}
  },
  pick(row) {show("선택: ["+row.zipNo+"] "+row.roadAddr)},
  close() {show("창을 닫았습니다.")},
}
const root=createRoot(container)
function show(text) {root.render(<p className="p-5 text-body">{text}</p>)}
root.render(<AddressSearch source={source}/>)
parent.postMessage({type:"preview-size",height:560},"*")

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
if(scenario!=="default") whenReady(()=>container.querySelector("input"),field=>{
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,scenario==="empty"?"없는길 999":"견본로")
  field.dispatchEvent(new Event("input",{bubbles:true}))
  whenReady(()=>container.querySelector("button[type=submit]:not(:disabled)"),b=>b.click())
  if(scenario==="moving") whenReady(()=>container.querySelector('[aria-label="다음 페이지"]:not(:disabled)'),b=>b.click())
})
