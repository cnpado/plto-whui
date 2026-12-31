// 주문재확인 전체 흐름의 가상 플토와 메모 서버. 이 화면 안에서만 기억하고 어디에도 연결하지 않는다.
import {setRecheckFeed} from "@/ui/recheck-feed"

const orders=[
  {uniq:"1001",shop_sale_name:"블루투스 스피커",shop_name:"토스 쇼핑",shop_cd:"D1",shop_id:"demo-shop",shop_ord_no:"DEMO-1001",days:1,map_yn:1},
  {uniq:"1002",shop_sale_name:"모니터 받침대",shop_name:"쿠팡",shop_cd:"D2",shop_id:"demo-shop",shop_ord_no:"DEMO-1002",days:5},
  {uniq:"1003",shop_sale_name:"노트북 거치대",shop_name:"쿠팡",shop_cd:"D3",shop_id:"demo-shop",shop_ord_no:"DEMO-1003",days:0},
]
const details={shop_opt_name:"색상: 블랙",sale_cnt:1,sales:29000,order_name:"홍길동",order_htel:"010-0000-1234",to_name:"김가상",to_htel:"010-0000-5678",to_zipcd:"00000",to_addr1:"가상시 예시구 견본로 12",to_addr2:"101동 1203호",ship_msg:"문 앞에 놓아 주세요",carr_name:"예시택배",invoice_no:"000012345678"}
const names={me:"나",kim:"김민지",park:"박서준"},status=new Map(orders.map(o=>[o.uniq,"주문재확인"]))
let records=[]
const day=ago=>new Date(Date.now()+9*36e5-ago*864e5).toISOString().slice(0,10)
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const publish=()=>setRecheckFeed({records,me:"me",staff:Object.keys(names),names})
/** 메모 서버 응답을 흉내 낸다. 「모니터 받침대」는 다른 직원이 간발의 차로 먼저 맡는다. */
export async function priceRequest(op,{id,reason,to}){
  await wait(300)
  const old=records.find(r=>r.id===id)??{id,log:[]},next={id,log:old.log}
  if(op==="recheck.take") next.owner=id==="1002"&&!old.owner?{by:"kim",minutes:0}:old.owner??{by:"me",minutes:0}
  if(op==="recheck.later") next.later={by:"me",reason}
  if(op==="recheck.repeat") next.later={by:"me",reason:"되돌아오는 반복 건"}
  if(op==="recheck.hand") next.owner={by:to,from:"me",minutes:0}
  if(op==="recheck.done") next.done=0
  records=[next,...records.filter(r=>r.id!==id)]
  return {rechecks:records}
}
export const canRecheck=()=>true
export const recheckIO=()=>null
export async function applyRecheck(io,api,me,target,to){
  await wait(800)
  status.set(target.id,to)
  return (await api("recheck.done",{id:target.id})).rechecks
}
export const recheckHistory=async()=>new Map([["1003",[{by:"박서준",day:"12월 23일",from:"취소요청",to:"취소완료"},{by:"박서준",day:"12월 23일",from:"신규주문",to:"취소요청"}]]])
export const sellerKey=(code,id)=>code+id
export const readSellers=()=>[{key:"D1demo-shop"},{key:"D3demo-shop"}]
export const openSeller=()=>true
export async function dispatchOrders(){
  publish()
  return orders.map(o=>({id:o.uniq,entity:{...details,out_time:day(o.days)+" 16:40:00",...o,ord_status:status.get(o.uniq),claim_time:day(o.days),wdate:day(o.days+1)+" 09:12:00"}}))
}
export const transitioning=()=>false
export const workTabKey=()=>"whui:tabs:demo"
export const openDestination=async()=>{}
