// 통합 출고 관리 미리보기의 가상 주문과 연결부. 실제 조회·접수·전송은 하지 않는다.
export const mode=location.hash.slice(1)

// 상품·받는 사람·법인은 모두 지어낸 것이다. [법인, 상품명, 주문상태, 묶음번호 끝자리]
const sample=[
  ["KH","무선 마우스 M1","신규주문",1],["KH","기계식 키보드 K7","신규주문",2],["KH","노트북 거치대","신규주문",3],
  ["IP","레이저 프린터 L20","신규주문",4],["IP","정품 토너 T20 검정","신규주문",4],["IP","라벨지 A4","주문보류",5],
  ["KH","무선 마우스 M1","출고대기",6],["KH","마우스패드 대형","출고대기",7],["IP","레이저 프린터 L20","출고대기",8],
  ["IP","정품 토너 T20 컬러","출고보류",9],["KH","기계식 키보드 K7","운송장출력",10],["IP","라벨지 A4","출고완료",11],
]
const orders=sample.map(([corp,product,status,bundle],i)=>({
  id:String(1001+i),bundle:String(2026122800000000+bundle),corp,product,
  entity:{uniq:String(1001+i),bundle_no:String(2026122800000000+bundle),ord_status:status,shop_sale_name:product,corp},
}))

const tab=(id,name,corp,words=[],more={})=>({id,name,corps:[],phrases:[],mode:"include",...more,
  conditions:[{field:"corp",op:"equal",values:[corp]},...(words.length?[{field:"product",op:"include",values:words}]:[])]})
const plain=[tab("cj-kh","CJ KH","KH"),tab("printer","로젠 프린터","IP",["프린터"]),tab("toner","로젠 토너","IP",["토너"])]
const several={...plain[0],conditions:[{field:"corp",op:"equal",values:["KH"]},{field:"product",op:"include",values:["마우스","키보드"]},
  {field:"product",op:"exclude",values:["마우스패드"]},{field:"invoice_no",op:"empty",values:[]}]}
const templates=mode==="start"?[]
  :mode==="conditions"?[several,...plain.slice(1)]
  :mode==="edit-overlap"?[...plain,tab("mouse","마우스 특가","KH",["마우스"])]
  :mode==="overlap"?[...plain,tab("mouse","마우스 특가","KH",["마우스"])]
  :mode==="mixed"?plain.map(t=>({...t,bundle:false}))
  :mode==="bundle"?[plain[1],plain[0]]
  :mode==="many"?[...plain,...["CJ IP 소모품","로젠 KH 대형","퀵 당일 출고","직접 수령","도서산간 확인","행사 상품 이름이 아주 긴 출고 탭 예시","화물 배송"].map((name,i)=>tab("m"+i,name,i%2?"KH":"IP",["없는 상품"]))]
  :[tab("cj-kh","CJ KH","KH"),tab("logen-ip","로젠 IP","IP")]
const store=new Map([["demo:dispatch:2",JSON.stringify({templates,tab:{selected:"cj-kh",edit:"cj-kh",conditions:"cj-kh","edit-overlap":"cj-kh",bundle:"printer",leave:"cj-kh",delete:"cj-kh",zero:"cj-kh"}[mode]??""})]])
const storage={getItem:k=>store.get(k)??null,removeItem:k=>store.delete(k),setItem:(k,v)=>{
  if(mode==="unsaved") throw Error("저장 제한 예시")
  store.set(k,v)
}}
for(const name of ["localStorage","sessionStorage"]) Object.defineProperty(window,name,{value:storage,configurable:true})

export async function dispatchOrders(_account,_query,signal) {
  if(mode==="loading") return new Promise(()=>{})
  await new Promise(done=>setTimeout(done,100))
  signal.throwIfAborted()
  if(mode==="failed") throw Error("주문을 조회할 수 없습니다.")
  return mode==="zero"?[]:orders
}
export class DispatchGrid {
  listeners=new Set(); version=0
  constructor(_source,rows,loading,selected=[],_edits,failure) {
    this.failure=failure; this.rows=rows; this.loading=loading; this.selected=new Set(selected)
  }
  subscribe=fn=>{this.listeners.add(fn);return()=>this.listeners.delete(fn)}
  getVersion=()=>this.version
  snapshot(){return {totalItems:this.rows.length,loading:this.loading}}
  contextOnly(){return false}
  selectedIds(){return [...this.selected]}
  selectedEntities(){return this.rows.filter(r=>this.selected.has(r.uniq))}
  toggle(id){this.selected.has(id)?this.selected.delete(id):this.selected.add(id);this.version++;this.listeners.forEach(fn=>fn())}
  attach(){} detach(){}
}
export const readJob=async(_account,targets)=>orders.filter(o=>targets.some(t=>t.id===o.id))
export const runAction=async(_account,_grid,rows,action)=>`${action} ${rows.length}건 · 예시 주문이라 실제로 처리하지 않습니다.`

// 머리말이 쓰는 ERP 검색바
const form={date_type:"wdate",sdate:"2026-12-21",edate:"2026-12-28",selectDate:"WEEK",search_key:"all",search_type:"partial",search_word:""}
const noop=()=>{}
const view=document.createElement("div")
export const source={subscribe:()=>noop,getVersion:()=>0,resultData:[],orderQuery:{},snapshot:()=>({loading:false})}
const shot={hasDate:true,hasWord:true,form,total:0,tabs:[],states:[],
  actions:["주문수집","직접입력","동기화"].map(label=>({label,disabled:false,el:document.createElement("button")})),
  keyItems:[{label:"전체",value:"all"}],dateTypes:[{label:"주문 수집일",value:"wdate"}]}
export const search={view,typeTabLabel:null,isOnlineProductList:false,inquiryStatus:null,subscribe:()=>noop,getVersion:()=>0,
  snapshot:()=>shot,initializePeriod:noop,set:noop,search:noop,reset:noop,preset:noop,setRange:noop,showSearchTab:noop,setInquiryStatus:noop}
export const DATE_PRESETS=[["TODAY","오늘"],["PREDAY","어제"],["WEEK","1주"],["1MONTH","1개월"],["3MONTH","3개월"],["1YEARS","1년"],["ALL","전체"]].map(([key,label])=>({key,label}))
export const activeView=()=>null
export const openDrawer=noop
export const isRefreshKey=()=>false
export const manualRefresh=(_view,run)=>run()
// 파일로 연 미리보기는 보안 연결이 아니라 crypto.randomUUID가 없다. 실제 플토(HTTPS)에는 있다.
let made=0
crypto.randomUUID??=()=>"demo-"+(++made)
