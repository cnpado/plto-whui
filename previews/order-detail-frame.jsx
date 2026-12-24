import {useState} from "react"
import {createRoot} from "react-dom/client"
import {bridgeShadowFocus} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {Button} from "@/components/ui/button"
import {readExtra,readOrderDetail} from "@/bridge/order-detail"
import {EditStore,PAYLOAD_KEYS} from "@/bridge/order-edit"
import {OrderDetailDialog} from "@/ui/OrderDetail"

const mode=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
shadow.append(style,container)

// 플토 응답만 가상으로 만들고 정리와 표시는 실제 코드를 쓴다.
const order={uniq:501,ord_status:"신규주문",shop_name:"예시몰",shop_id:"demo-shop",shop_ord_no:"DEMO-1000",ord_curr_cd:"KRW",
  shop_sale_name:"무선 기계식 키보드",shop_opt_name:"블랙 / 저소음 적축",sale_cnt:2,shop_sale_no:"100200300",c_sale_cd:"KB-DEMO",gift_name:"키캡 리무버",
  sales:178000,pay_amt:168000,discount_amt:10000,shop_cost_price:120000,shop_supply_price:150000,ship_cost:3000,
  sku_cd:"SKU-KB-01",prod_name:"무선 키보드 본체",attri_pack:"블랙",stock_cd:"ST-01",barcode:"0000000000000",pack_unit:1,model:"DEMO-K1",
  order_name:"정다온",order_id:"demo_user",order_htel:"01000000000",to_name:"한지우",to_htel:"01000000001",to_tel:"0200000000",
  to_zipcd:"00000",to_addr1:"가상시 예시구 견본로 1",to_addr2:"101동 202호",ship_msg:"문 앞에 놓아 주세요.",
  ship_method:"선결제",carr_no:1,depot_no:1,ship_delay_yn:0,ord_time:"2026-12-23 09:10:00",pay_time:"2026-12-23 09:12:00",wdate:"2026-12-23 09:30:00"}
const main=[{ord_opt_seq:1,sale_price:80000,pack_unit:1}]
const option={ord_opt_seq:2,ord_opt_name:"손목 받침대 추가",opt_sale_cnt:1,sku_cd:"SKU-WR-01",prod_name:"손목 받침대",pack_unit:1,sale_price:18000}
const cases={
  set:{order_data:[{...order,set_no:1,set_cd:"SET-DESK",set_name:"사무용 입력장치 세트",set_sale_price:89000,set_pack_unit:1,prod_no:1,main_prod_no:1,sku_cd:"SKU-KB-01;SKU-MS-01"},{...order,prod_no:2}],ord_opt_list:main,prod_list:[option]},
  unmatched:{order_data:[{...order,ord_status:"출고보류",sku_cd:"",prod_name:"",ship_delay_yn:1,notice_msg:"입고 후 순차 발송"}]},
  partial:{},gone:{},
  claim:{order_data:[{...order,ord_status:"취소완료"}],ord_opt_list:main},
  long:{order_data:[{...order,shop_sale_name:"사무실과 재택근무에 모두 쓰는 저소음 무선 기계식 키보드 ".repeat(4),to_addr1:"가상시 예시구 아주긴이름의견본로 ".repeat(6),ship_msg:"부재 시 경비실에 맡겨 주세요. ".repeat(6)}],ord_opt_list:main},
}
const limited=mode==="limited"
const access={price:!limited,cost:!limited,stock:!limited,depots:[{code:1,warehouse_name:"예시 물류센터"}],carriers:[{carr_no:1,carr_name:"예시택배"}]}
const fail=()=>Promise.reject({notice:"불러오지 못했습니다. 다시 시도해 주세요."})
const previous=[["502","배송완료","DEMO-0900","저소음 마우스","실버",1,32000,"예시택배","000000000001"],["503","구매결정","DEMO-0800","노트북 거치대","",1,45000,"예시택배","000000000002"]]
  .map(([uniq,status,number,product,option,count,sales,carrier,invoice])=>({uniq,status,number,product,option,count,sales,carrier,invoice,shop:"예시몰(demo-shop)",date:"2026-11-20 10:00:00"}))
const inquiries=[{status:"답변완료",shop:"예시몰(demo-shop)",asked:"2026-12-23 11:00:00",answered:"2026-12-23 11:20:00",type:"배송",number:"DEMO-1000",title:"출고 일정 문의"}]
const source={
  access:{price:!limited,extra:true},
  load:uniq=>mode==="loading"?new Promise(()=>{}):mode==="failed"?fail():Promise.resolve(readOrderDetail(
    uniq==="501"?current():{order_data:[{...order,uniq,ord_status:"배송완료",shop_ord_no:"DEMO-0900",shop_sale_name:"저소음 마우스",invoice_no:"000000000001"}],ord_opt_list:main},access)),
  extra:async()=>readExtra([{addcol_type:1,col_name:"pa_addcol_포장 방법",col_val:"2",enum_data:"1||일반 ^ 2||선물 포장"},{addcol_type:1,col_name:"pa_addcol_확인 담당",col_val:""}],[{col_type:1,list_name:"출고 정보"}]),
  previous:()=>mode==="tabfailed"?fail():Promise.resolve(mode==="empty"?[]:previous),
  inquiries:async()=>inquiries,
}
// 표의 목록과 저장만 가상으로 두고 수정, 확인, 저장 결과는 실제 코드를 쓴다.
const base=cases[mode]?.order_data?cases[mode]:{order_data:[order],ord_opt_list:main,prod_list:[option]}
let saved={...Object.fromEntries(PAYLOAD_KEYS.map(k=>[k,""])),...base.order_data[0],bundle_no:"DEMO-B1",sol_no:1}
const pick=e=>Object.fromEntries(PAYLOAD_KEYS.filter(k=>k!=="editCol").map(k=>[k,e[k]]))
const current=()=>({...base,order_data:base.order_data.map(o=>({...o,...pick(saved)}))})
const store=new EditStore("preview-detail-"+mode)
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const grid={
  snapshot:()=>({loading:false,rows:[{uid:"1",entity:saved}]}),
  orderEditUnsupported:()=>null,
  orderEntities:()=>new Map([["501",saved]]),
  reloadAndWait:()=>wait(300),
  saveOrderEdits:async rows=>{await wait(500);const {ship_msg,...rest}=rows[0];saved={...saved,...rest,...(mode==="partial"?{}:{ship_msg})}},
  finishEdit(){},
  searchAddress:async keyword=>({total:1,pages:1,rows:[{zipNo:"00001",roadAddr:"가상시 새로운구 "+keyword+"로 10",jibunAddr:"가상시 새로운동 10"}]}),
}
if(["edited","review","saved","partial"].includes(mode)) {
  store.set([saved],"to_name","한지원")
  store.set([saved],"ship_msg","경비실에 맡겨 주세요.")
}
if(mode==="invalid") store.set([saved],"to_htel","")
function Preview() {
  const [message,show]=useState("")
  if(message) return <div className="flex items-center gap-3"><span>{message}</span><Button variant="outline" onClick={()=>show("")}>다시 열기</Button></div>
  return <OrderDetailDialog uniq="501" source={source}
    edit={{grid,store,row:{uid:"1",entity:saved},unsupported:mode==="gone"?"목록이 변경되었습니다. 상세 창을 닫고 해당 행을 다시 열어 주세요.":null}} close={()=>show("창을 닫았습니다.")} native={()=>show("여기서 플토 창이 열립니다.")}/>
}
createRoot(container).render(<Preview/>)
parent.postMessage({type:"preview-size",height:760},"*")

// 화면 내부 상태를 넣지 않고 실제 버튼을 눌러 연다.
function click(find) {
  return new Promise(resolve=>{
    const observer=new MutationObserver(check)
    function check() {
      const button=find()
      if(!button) return
      observer.disconnect()
      button.click()
      resolve()
    }
    observer.observe(container,{childList:true,subtree:true})
    check()
  })
}
const tab=label=>()=>[...container.querySelectorAll('[role="radio"]')].find(b=>b.textContent.trim()===label)
async function open() {
  if(mode==="extra") return click(tab("추가 항목"))
  if(mode==="editing") return click(()=>container.querySelector('[aria-label="배송메세지 고치기"]'))
  if(mode==="address") return click(()=>container.querySelector('[aria-label="주소 고치기"]'))
  if(["review","invalid","saved","partial"].includes(mode)) {
    await click(()=>container.querySelector('[aria-keyshortcuts="Control+s"]'))
    if(mode==="saved"||mode==="partial") await click(()=>container.querySelector('dialog dialog footer button[data-variant="default"]'))
    if(mode==="saved") await click(()=>container.querySelector('[aria-label="주문 정보 저장 결과"] footer button'))
    return
  }
  if(mode==="inquiries") return click(tab("문의"))
  if(!["previous","empty","tabfailed","other"].includes(mode)) return
  await click(tab("이전 주문"))
  if(mode==="other") await click(()=>container.querySelector('[aria-label="DEMO-0900 상세"]'))
}
void open()
