import {templateQuestion} from "@/lib/template-question"
import {useEffect,useRef,useState} from "react"
import {discardConsultation,discardReceiptQuestion,dispatchQuestion,overlapQuestion,revertQuestion,serverUpdateQuestion} from "@/lib/confirmation-questions"
import {renderPreview,scenario as mode,shadow,steps} from "./preview-root"
import {EditBar} from "@/ui/EditBar"
import {ProductSaveDialog} from "@/ui/ProductSaveDialog"
import {LeaveDialog} from "@/ui/LeaveDialog"
import {DispatchEditor} from "@/ui/DispatchEditor"
import {AskHost} from "@/ui/AskHost"
import {NoticeProvider} from "@/components/ui/notice"
import {ask,chooseAction,notify} from "@/lib/ask"
import {DispatchGrid} from "./review-fixture"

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
  useEffect(()=>{
    const actions=[[()=>sheet.current?.querySelector('[aria-keyshortcuts="Control+s"]')]]
    if(["saved","result","unverified","mismatch"].includes(mode)) actions.push(["주문 2건 저장"])
    if(mode==="result") actions.push(["결과 보기"])
    void steps(actions)
  },[])
  return <div ref={sheet} className="relative h-full min-h-32">
    <EditBar grid={grid} store={grid.store} sheet={sheet} currentEntities={()=>grid.orderEntities()} bottom={12} onSpace={()=>{}}/>
  </div>
}

const questions={
  "ask-revert":revertQuestion("주문",3,2),
  "ask-revert-partial":revertQuestion("주문",3,2,1),
  "ask-revert-product":revertQuestion("상품",5,3),
  "ask-phone":discardConsultation,
  "ask-receipt":discardReceiptQuestion(2),
  "ask-unhold":dispatchQuestion("주문보류 해제",2),
  "ask-shipping-unhold":dispatchQuestion("출고보류 해제",2),
  "ask-finish":dispatchQuestion("출고완료",12),
  "ask-send":dispatchQuestion("운송장 전송",12),
  "ask-overlap":overlapQuestion("출고완료",12,3),
  "ask-template":templateQuestion(127),
  "ask-template-unknown":templateQuestion(null),
  "ask-server":serverUpdateQuestion("1.2.3"),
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
const height=mode==="saved"?204:questions[mode]||["leave","delete","notify"].includes(mode)?416:560
renderPreview(<NoticeProvider><AskHost/><Preview/></NoticeProvider>,height)
