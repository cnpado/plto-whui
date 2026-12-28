import { useState } from "react"
import { createRoot } from "react-dom/client"
import { CjReprint, ShipmentReview } from "@/ui/ShipmentReview"
import { ShipmentReceipt } from "@/ui/ShipmentReceipt"
import { ShipmentProblem } from "@/ui/ShipmentProblem"
import { memoTargets } from "@/lib/split-shipment"
import { AutoSubmit, ShipmentDone, ShipmentDrop, ShipmentRounds, ShipmentSteps } from "@/ui/ShipmentViews"
import { blockedIssue, lookupIssue } from "@/lib/shipment-upload"
import { logenRounds } from "@/lib/shipment"
import { bundles, labels, match, reviewOrders } from "@/lib/shipment"
import { parcels } from "@/lib/split-shipment"

const order = {
  묶음번호:"1000000000000001", 택배사:"CJ대한통운", 쇼핑몰:"예시몰", 운송장번호:"",
  수령자명:"가상 고객", 수령자휴대폰번호:"010-0000-0000", 주소:"서울 예시구 예시로 10 가상동 101호",
  "상품명+옵션":"수첩 / 하늘색", 주문수량:"6",
}
const result = {
  상태:"출력확정", 운송장번호:"0000-0000-0001", 받는분:order.수령자명, 받는분전화번호:order.수령자휴대폰번호,
  받는분주소:order.주소, 상품명:order["상품명+옵션"], 내품수량:"12", 수량:"1",
}

function Review({state,reset}) {
  const second = {...order,묶음번호:"1000000000000002"}
  if(state==="option") second["상품명+옵션"]="수첩 / 연두색"
  const groups=bundles(state==="single"?[order]:[order,second])
  const item={...result}
  if(state==="single") item.내품수량="6"
  if(state==="quantity") item.내품수량="10"
  if(state==="invalid") item.상태="취소"
  const [rows,setRows]=useState(()=>{
    const data=labels(state==="duplicate"?[item,{...item}]:[item],groups)
    if(state==="all") data[0].approved=groups.map(g=>g.id)
    if(state==="one") data[0].approved=[groups[1].id]
    return data
  })
  const [ids,setIds]=useState(()=>rows[0].approved?[rows[0].approved[0]]:match(groups,rows))
  return <div className="flex flex-col bg-background py-4 text-body text-foreground">
    <ShipmentReview {...reviewOrders(groups,rows,ids)} rows={rows} ids={ids} packages={parcels(rows,ids,{})}
      busy={false} reset={reset} change={(i,id,approved)=>{
        setRows(rows.map((r,j)=>i===j?{...r,approved}:r))
        setIds(ids.map((v,j)=>i===j?id:v))
      }}/>
  </div>
}

const parcel = {bundle:"1000000000000001",primary:"00000000001",extras:["00000000002"]}
const logenRow = {"No.":"1",차수:"1",순번:"1",파일명:"가상.xlsx",출력시간:"10:00:00",운송장번호:"00000000001",수하인이름:"가상 고객",수하인주소:order.주소,수하인상세주소:"",수하인휴대폰:"",수하인전화:order.수령자휴대폰번호,물품명:"수첩",주문번호:"예시몰"}
// 실제 판정 코드가 던진 문제를 그대로 보여 준다.
const problems = {
  "bad-row":()=>bundles([order,{...order,묶음번호:"1000000000000002",택배사:"로젠택배"}]),
  address:()=>bundles([order,{...order,주소:"서울 예시구 다른로 20"}]),
  "same-number":()=>labels([result,{...result,받는분:"다른 가상 고객"}]),
  sequence:()=>logenRounds([logenRow,{...logenRow,순번:""}]),
  invoiced:()=>memoTargets([parcel],[{id:"1",bundle:parcel.bundle,entity:{invoice_no:"1"}}]),
  memo:()=>memoTargets([parcel],[]),
  blocked:()=>{ throw blockedIssue([{bundle:parcel.bundle,reason:"이미 송장이 입력됨"}],2) },
  lookup:()=>{ throw lookupIssue() },
}

function Problem({state}) {
  const [done,setDone]=useState("")
  let issue
  try { problems[state]() } catch(e) { issue=e }
  return <div className="mx-auto max-w-[648px] bg-background p-5 text-body text-foreground">
    {done ? <p role="status">{done}</p> :
      <ShipmentProblem issue={issue} busy={false} choose={c=>setDone(c.label+" 선택")} cancel={()=>setDone("취소 선택")}/>}
  </div>
}

function Screen({state}) {
  const [auto,setAuto]=useState(true)
  const step = state==="order" ? 0 : state==="done" ? 3 : 1
  const rounds = logenRounds([logenRow,{...logenRow,차수:"2",운송장번호:"00000000002",출력시간:"14:00:00"}])
    .map((round,i)=>({round,ids:i?[""]:["1"],delay:(i+1)*600000,added:[]}))
  return <div className="mx-auto max-w-[648px] bg-background py-4 text-body text-foreground">
    <ShipmentSteps current={step}/>
    <div className="px-5">
      {state==="done" ? <ShipmentDone title="배송정보 3건을 접수했습니다" removed={[parcel.bundle]} manual={[parcel]}/> :
        state==="rounds" ? <ShipmentRounds rounds={rounds} busy={false} reset={()=>{}} choose={()=>{}}/> : <>
        <ShipmentDrop carrier={state==="order"?undefined:state==="drop-logen"?"로젠택배":"CJ대한통운"} busy={false} inputRef={null} pick={()=>{}} drop={()=>{}}/>
        {state!=="order" && <AutoSubmit checked={auto} busy={false} logen={state==="drop-logen"} change={setAuto}/>}
      </>}
    </div>
  </div>
}

function Preview() {
  const [state,setState]=useState(location.hash.slice(1))
  if (state==="reprint" || state==="ready") {
    return <div className="mx-auto max-w-[648px] bg-background p-5 text-body text-foreground">
      <CjReprint count={1} ready={state==="ready"} download={()=>setState("ready")}/>
    </div>
  }
  if (["waiting","unknown","checking","partial","failed"].includes(state)) {
    return <div className="mx-auto max-w-[648px] bg-background p-5 text-body text-foreground">
      <ShipmentReceipt status={state==="partial"?1:state} total={2} check={()=>{
        setState("checking")
        setTimeout(()=>setState(state==="partial"?"failed":"partial"),800)
      }}/>
    </div>
  }
  if (["order","drop","drop-logen","rounds","done"].includes(state)) return <Screen key={state} state={state}/>
  if (Object.hasOwn(problems,state)) return <Problem key={state} state={state}/>
  return <Review key={state} state={state} reset={()=>setState(state==="quantity"?"pack":"quantity")}/>
}

const shadow=document.querySelector("main").attachShadow({mode:"open"})
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
shadow.append(style,container)
createRoot(container).render(<Preview/>)
new ResizeObserver(()=>parent.postMessage({type:"preview-size",height:container.offsetHeight+24},"*")).observe(container)
