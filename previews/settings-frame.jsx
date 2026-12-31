import {useState} from "react"
import {scenario as state,shadow,renderPreview,steps,type} from "./preview-root"
import {session} from "./settings-fixture"
import {SystemSettings} from "@/ui/SystemSettings"
import {UpdateDialog} from "@/ui/UpdateDialog"
import {Button} from "@/components/ui/button"

function Demo() {
  const [open,setOpen]=useState(true)
  return open?<SystemSettings session={session} close={()=>setOpen(false)}/>:
    <div className="p-4"><Button onClick={()=>setOpen(true)}>시스템 관리 다시 열기</Button></div>
}
if(state==="update") {
  window.addEventListener("whui:request-changelog",()=>window.dispatchEvent(new CustomEvent("whui:changelog",{detail:{version:"1.2.0"}})))
  renderPreview(<UpdateDialog/>,560)
} else renderPreview(<Demo/>,760)

const input=(selector,value)=>[()=>shadow.querySelector(selector),field=>type(field,value)]
const phone=[["전화 연동"]]
const edit=[...phone,["설정"],input("section:not([hidden]) input[maxlength='32']","상품 상담")]
const replace=[...edit,[()=>shadow.querySelector("section:not([hidden]) [role=checkbox]")]]
const save=[...edit,["저장"]]
const image=[["이미지 저장소"]]
const flow={
  stale:[["새로고침"]],name:[["직원과 권한"],["표시 이름"],input("[aria-label='멘션 표시 이름']","배송 문의")],
  deployment:[["배포"]],phones:phone,"phones-failed":phone,"phone-edit":edit,
  "phone-return":[...edit,["서버 상태"],["전화 연동"]],
  "phone-invalid":[...replace,["저장"]],
  "phone-busy":save,"phone-unsure":save,"phone-error":save,"phone-saved":save,
  "phone-leave":[...edit,["닫기"]],
  "phone-secret":[...replace,input("section input[type=password]","예시 입력"),["서버 상태"]],
  "image-secret":[...image,input("input[name=secretAccessKey]","예시 입력"),["전화 연동"]],
  "image-unsure":[...image,input("input[name=bucket]","example-next"),["확인 후 변경"]],
  "image-leave":[...image,input("input[name=bucket]","example-next"),["닫기"]],
}
if(flow[state]) void steps(flow[state])
