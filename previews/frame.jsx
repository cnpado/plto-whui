import {createRoot} from "react-dom/client"
import {PortalContainerContext,bridgeShadowFocus} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {Sms} from "@/ui/ContactActions"
import {scenario} from "./sms-fixture.js"

const host=document.querySelector("main")
const shadow=host.attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
container.style.cssText="display:flex;justify-content:flex-end"
const portal=document.createElement("div")
shadow.append(style,container,portal)
// 팝오버 주변의 여백만 조정하고 컴포넌트 자체의 폭과 높이는 변경하지 않는다.
let lastHeight=0,shrinkTimer
function fit() {
  const panel=portal.querySelector('[role="dialog"]')
  if(panel && !panel.clientHeight) return
  const height=panel?Math.ceil((panel.scrollHeight+80)/4)*4:128
  clearTimeout(shrinkTimer)
  if(height===lastHeight) return
  const resize=()=>{
    lastHeight=height
    parent.postMessage({type:"preview-size",height},"*")
  }
  // 첫 응답 직전의 짧은 로딩 상태로 높이를 줄였다가 다시 늘리는 현상을 피한다.
  if(height<innerHeight) shrinkTimer=setTimeout(resize,120)
  else resize()
}
const sizes=new ResizeObserver(fit)
new MutationObserver(()=>{
  sizes.disconnect()
  const panel=portal.querySelector('[role="dialog"]')
  if(panel) sizes.observe(panel)
  fit()
}).observe(portal,{childList:true,subtree:true,characterData:true})
if(scenario==="disabled") fit()
const session={account:"demo",url:"https://example.invalid"}
createRoot(container).render(<PortalContainerContext.Provider value={portal}>
  <Sms session={session} phone={scenario==="disabled"?"020000000":"01000000000"}/>
</PortalContainerContext.Provider>)

// 실제 이벤트 경로를 거쳐 상태를 재현한다. 대상이 늦게 렌더링돼도 한 번만 동작한다.
function whenReady(test,act) {
  const observer=new MutationObserver(check)
  function check() {
    const target=test()
    if(target) {
      observer.disconnect()
      act(target)
    }
  }
  observer.observe(shadow,{subtree:true,childList:true,attributes:true})
  check()
}
const action=label=>Array.from(portal.querySelectorAll("button")).find(b=>!b.disabled && b.textContent===label)
if(scenario!=="disabled") whenReady(()=>container.querySelector("button"),trigger=>trigger.click())
if(scenario==="empty") whenReady(()=>portal.querySelector("textarea") && action("최근 전송 결과"),b=>b.click())
else if(!["disabled","loading","offline","compose","accounts"].includes(scenario)) {
  whenReady(()=>portal.querySelector("textarea"),field=>{
    const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set
    set.call(field,"안녕하세요. 문의하신 상품은 오늘 출고 예정입니다.")
    field.dispatchEvent(new Event("input",{bubbles:true,composed:true}))
    if(scenario!=="draft") whenReady(()=>action("문자 전송"),b=>b.click())
  })
}
