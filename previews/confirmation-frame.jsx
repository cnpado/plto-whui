import {useLayoutEffect,useRef,useState} from "react"
import {createRoot} from "react-dom/client"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {EditBar} from "@/ui/EditBar"
import {ProductSaveDialog} from "@/ui/ProductSaveDialog"
import {LeaveDialog} from "@/ui/LeaveDialog"
import {DispatchEditor} from "@/ui/DispatchEditor"
import {DispatchGrid} from "./review-fixture"

const mode=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const root=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,root,portal)
// 스크롤바 초기화와 포커스 이동이 모두 끝난 뒤 실제 활성 요소를 읽는다.
function reportFocus(){
  const button=shadow.activeElement?.closest("button")
  const label=button?.getAttribute("role")==="checkbox"?"판매가 확인란":button?.textContent.trim()
  parent.postMessage({type:"preview-focus",label:label || "없음"},"*")
}
for(const event of ["focusin","focusout"]) shadow.addEventListener(event,()=>requestAnimationFrame(reportFocus))
requestAnimationFrame(reportFocus)

function Order() {
  const sheet=useRef(null)
  const [grid]=useState(()=>new DispatchGrid(mode==="blocked"))
  useLayoutEffect(()=>{
    const el=sheet.current
    if(mode==="result"){
      const observer=new MutationObserver(()=>{
        const save=el.querySelector('[role="dialog"] footer button[data-variant="default"]')
        if(save){observer.disconnect();save.click()}
      })
      observer.observe(el,{childList:true,subtree:true})
    }
    el.querySelector('[aria-keyshortcuts="Control+s"]').click()
  },[grid])
  return <div ref={sheet} className="h-8">
    <EditBar grid={grid} store={grid.store} sheet={sheet} currentEntities={()=>grid.orderEntities()} bottom={12} onSpace={()=>{}}/>
  </div>
}

function Preview() {
  const [message,set]=useState("")
  const close=()=>set("창을 닫았습니다.")
  useLayoutEffect(()=>{
    if(mode==="delete") Array.from(shadow.querySelectorAll("button")).find(b=>b.textContent==="삭제")?.click()
  },[])
  if(message) return <p role="status">{message}</p>
  if(mode==="leave") return <LeaveDialog onStay={()=>set("수정을 계속합니다.")} onLeave={()=>set("수정을 취소하고 닫았습니다.")}/>
  if(mode==="delete"){
    const group={id:"demo",name:"오전 출고",templates:[]}
    return <DispatchEditor edit={{kind:"group",group}} groups={[group]} rows={[]} close={close} save={()=>set("예시 그룹을 삭제했습니다.")}/>
  }
  if(mode==="product" || mode==="price"){
    const item={key:"sale_price",original:"20,000",value:mode==="price"?"8,000":"19,000",account:"마스터 상품",name:"데스크 매트",code:"예시 코드",status:"판매중"}
    return <ProductSaveDialog groups={[{id:"demo",items:[item]}]} sku={false} enabled saving={false}
      close={close} revert={()=>set("수정을 되돌렸습니다.")} save={()=>set("예시 상품을 저장했습니다.")}/>
  }
  return <Order/>
}
createRoot(root).render(<PortalContainerContext.Provider value={portal}><Preview/></PortalContainerContext.Provider>)
