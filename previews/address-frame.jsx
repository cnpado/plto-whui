import {useState} from "react"
import {renderPreview,scenario,shadow,steps,type} from "./preview-root"
import {Button} from "@/components/ui/button"
import {CellEditor} from "@/ui/CellEditor"
import {editForm} from "@/bridge/grid-edit"
import {COLUMN_EDITS} from "@/bridge/order-edit"

const originals={to_zipcd:scenario==="nozip"?"":"00000",to_addr1:"가상시 예시구 견본로 1 101동 202호",to_addr2:""}
const initial={...originals,...(scenario==="empty"?{to_addr1:""}:scenario==="long"?{to_addr1:"가상시 예시구 견본로 ".repeat(10)}:{})}
// 주소 API의 응답만 가상으로 돌려준다.
const searchAddress=async()=>({total:2,pages:1,rows:[
  {postalCode:"00001",street:"가상시 예시구 새견본로 25 (예시동)",lot:"가상시 예시구 예시동 12-3"},
  {postalCode:"00002",street:"가상시 예시구 새견본로 27 (예시동)",lot:"가상시 예시구 예시동 12-5"},
]})
function Demo() {
  const [values,setValues]=useState(initial)
  const [open,setOpen]=useState(true)
  if(!open) return <Button variant="outline" onClick={()=>setOpen(true)}>주소 다시 수정</Button>
  return <CellEditor req={{...editForm(COLUMN_EDITS.to_addr1, scenario==="bundle"?1:0),rect:{left:8,top:0,bottom:8,width:320},values,originals}}
    searchAddress={searchAddress} onCancel={()=>setOpen(false)} onApply={next=>{setValues(next);setOpen(false)}}/>
}
renderPreview(<Demo/>,["open","picked","closed","bundle","leave"].includes(scenario)?560:336)
const search='dialog[aria-label="주소 검색"]'
const field=(selector,value)=>[()=>shadow.querySelector(selector),input=>type(input,value)]
if(scenario==="closed")void steps([["주소 검색"],[()=>shadow.querySelector(search+' [aria-label="닫기"]')]])
if(scenario==="open"||scenario==="picked")void steps([
  ["주소 검색"],field(search+" input","새견본로 25"),["검색"],
  ...(scenario==="picked"?[[()=>shadow.querySelector("[data-address]")]]:[]),
])
if(scenario==="leave")void steps([field('input[aria-label="상세주소"]',"101호"),["취소"]])
