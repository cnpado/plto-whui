import { useState } from "react"
import { AddressSearch } from "@/ui/AddressSearch"
import { renderPreview, scenario, shadow, steps, type } from "./preview-root"

const total={few:3,default:3,many:137,moving:137,empty:0}[scenario]??3
let calls=0
// 플토 주소 API의 응답만 가상으로 돌려준다.
let release
const source={
  async search(keyword,page) {
    calls++
    if(scenario==="loading" || (scenario==="moving" && calls>1)) return new Promise(()=>{})
    if(scenario==="late" && calls===1)await new Promise(resolve=>{release=resolve})
    if(scenario==="failed") throw Error("가상 오류")
    if(keyword==="새주소로 12")return {total:1,pages:1,rows:[
      {zipNo:"20000",roadAddr:"가상특별시 예시구 새주소로 12",jibunAddr:"가상특별시 예시구 새주소동 1-1"},
    ]}
    const start=(page-1)*10
    return {total,pages:Math.max(1,Math.ceil(total/10)),rows:Array.from({length:Math.min(10,total-start)},(_,i)=>({
      zipNo:String(10000+start+i),
      roadAddr:"가상특별시 예시구 견본로"+(start+i+1)+"길 "+(i*7+3)+(i===1?" (예시동, 이름이 긴 가상 주상복합 아파트 견본단지)":" (예시동)"),
      jibunAddr:"가상특별시 예시구 예시동 "+(200+start+i)+"-"+(i+1),
    }))}
  },
}
function Preview(){
  const [message,show]=useState("")
  return <div className="rounded-lg bg-background shadow-elev-2">
    {message?<p className="p-5 text-body">{message}</p>:<AddressSearch source={{
      ...source,
      pick:row=>show("선택: ["+row.zipNo+"] "+row.roadAddr),
      close:()=>show("창을 닫았습니다."),
    }}/>}
  </div>
}
renderPreview(<Preview/>,560)

const field=()=>shadow.querySelector("input")
const rows=()=>shadow.querySelector("[data-address]")
if(scenario!=="default"){
  const actions=[[field,el=>type(el,scenario==="empty"?"없는길 999":"견본로")],["검색"]]
  if(scenario==="moving")actions.push(["다음 페이지"])
  if(scenario==="changed")actions.push([rows,()=>type(field(),"새주소로 12")])
  if(scenario==="cleared")actions.push([rows,()=>{}],["검색어 지우기"])
  if(scenario==="late")actions.push([()=>release,resolve=>{type(field(),"새주소로 12");resolve()}])
  void steps(actions)
}
