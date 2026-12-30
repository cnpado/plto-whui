import {createRoot} from "react-dom/client"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"

export const scenario=location.hash.slice(1)
export const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,container,portal)

export function renderPreview(content,height) {
  createRoot(container).render(<PortalContainerContext.Provider value={portal}>{content}</PortalContainerContext.Provider>)
  parent.postMessage({type:"preview-size",height},"*")
}

export function type(field,text) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field),"value").set.call(field,text)
  field.dispatchEvent(new Event("input",{bubbles:true,composed:true}))
}
export const button=label=>[...shadow.querySelectorAll("button")].find(b=>
  !b.matches(":disabled")&&!b.closest("[hidden]")&&(b.textContent.trim()===label||b.ariaLabel===label))

/** 실제 화면의 조작을 따라간다. 선택자를 바꿔 상태에 도달하지 못하면 카드에 바로 알린다. */
export async function steps(actions) {
  for(const [find,act] of actions) {
    const select=typeof find==="string"?()=>button(find):find
    let el
    for(let n=0;n<180&&!el;n++) {
      await new Promise(requestAnimationFrame)
      el=select()
    }
    if(!el) throw Error(scenario+" 미리보기에서 "+String(find)+" 항목을 찾지 못했습니다.")
    if(act) act(el)
    else el.click()
  }
}
