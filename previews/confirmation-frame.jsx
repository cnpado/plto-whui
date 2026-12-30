import {templateQuestion} from "@/lib/template-question"
import {useEffect,useLayoutEffect,useRef,useState} from "react"
import {createRoot} from "react-dom/client"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {EditBar} from "@/ui/EditBar"
import {ProductSaveDialog} from "@/ui/ProductSaveDialog"
import {LeaveDialog} from "@/ui/LeaveDialog"
import {DispatchEditor} from "@/ui/DispatchEditor"
import {AskHost} from "@/ui/AskHost"
import {NoticeProvider} from "@/components/ui/notice"
import {ask,chooseAction,notify} from "@/lib/ask"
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
  const [grid]=useState(()=>new DispatchGrid(mode))
  useLayoutEffect(()=>{
    const el=sheet.current
    if(["result","unverified","mismatch"].includes(mode)){
      const observer=new MutationObserver(()=>{
        const save=el.querySelector('dialog footer button[data-variant="default"]')
        if(save){observer.disconnect();save.click()}
      })
      observer.observe(el,{childList:true,subtree:true})
    }
    el.querySelector('[aria-keyshortcuts="Control+s"]').click()
  },[grid])
  return <div ref={sheet} className="relative h-full min-h-32">
    <EditBar grid={grid} store={grid.store} sheet={sheet} currentEntities={()=>grid.orderEntities()} bottom={12} onSpace={()=>{}}/>
  </div>
}

// 문구는 실제 화면에서 부르는 것과 같게 둔다.
const questions={
  "ask-revert":{title:"수정한 3칸을 모두 되돌릴까요?",body:"저장하지 않은 수정이 지워집니다.",action:"모두 되돌리기",destructive:true},
  "ask-phone":{title:"작성 중인 상담 내용을 지울까요?",body:"아직 저장하지 않았습니다. 지금 닫으면 내용이 사라집니다.",action:"지우고 닫기",cancel:"계속 작성",destructive:true},
  "ask-unhold":{title:"선택한 2건의 주문보류를 해제할까요?",body:"신규주문으로 변경됩니다.",action:"보류 해제"},
  "ask-finish":{title:"선택한 12건을 출고완료로 변경할까요?",body:"쇼핑몰 운송장 전송은 별도로 진행하세요.",action:"출고완료로 변경"},
  "ask-send":{title:"선택한 12건의 운송장을 쇼핑몰에 전송할까요?",body:"전송 후에는 수정 전송할 수 없습니다.",action:"운송장 전송"},
  "ask-overlap":{title:"다른 탭과 겹치는 주문을 처리할까요?",body:"선택한 주문 중 다른 출고 탭에도 들어 있는 주문이 있습니다. 이미 처리하고 있는지 확인하세요.",action:"출고완료 계속"},
  "ask-template":templateQuestion(127),
  "ask-template-unknown":templateQuestion(null),
  "ask-server":{title:"메모 서버에 1.2.3 버전을 적용할까요?",body:"백업한 뒤 서버를 재시작합니다. 재시작하는 동안 모든 직원이 메모를 쓸 수 없습니다.",action:"백업하고 적용"},
}
function Ask({answered}) {
  useEffect(()=>{
    if(mode==="notify") notify("주문 선택이 달라졌습니다","다시 선택하세요.")
    else if(questions[mode].secondary) void chooseAction(questions[mode]).then(choice=>answered({
      primary:"템플릿을 저장하고 상품을 수정대기로 바꿉니다.",secondary:"템플릿만 저장합니다.",cancel:"저장하지 않고 수정으로 돌아갑니다."
    }[choice]))
    else void ask(questions[mode]).then(yes=>answered(yes?"실행합니다.":"취소했습니다."))
  },[])
  return null
}

function Preview() {
  const [message,set]=useState("")
  const close=()=>set("창을 닫았습니다.")
  if(message) return <p role="status">{message}</p>
  if(mode==="notify" || questions[mode]) return <Ask answered={set}/>
  if(mode==="leave") return <LeaveDialog onStay={()=>set("수정을 계속합니다.")} onLeave={()=>set("수정을 취소하고 닫았습니다.")}/>
  if(mode==="delete"){
    const template={id:"demo",name:"CJ KH",corps:["KH"],phrases:[],mode:"include"}
    return <DispatchEditor edit={{template,removing:true}} templates={[template]} rows={[]} close={close} save={()=>set("예시 탭을 삭제했습니다.")}/>
  }
  if(mode==="product" || mode==="price"){
    const item={key:"sale_price",original:"20,000",value:mode==="price"?"8,000":"19,000",account:"마스터 상품",name:"데스크 매트",code:"예시 코드",status:"판매중"}
    return <ProductSaveDialog groups={[{id:"demo",items:[item]}]} sku={false} enabled saving={false}
      close={close} revert={()=>set("수정을 되돌렸습니다.")} save={()=>set("예시 상품을 저장했습니다.")}/>
  }
  return <Order/>
}
createRoot(root).render(<PortalContainerContext.Provider value={portal}><NoticeProvider><AskHost/><Preview/></NoticeProvider></PortalContainerContext.Provider>)
