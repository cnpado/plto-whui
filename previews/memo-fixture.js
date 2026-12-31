// iframe마다 독립된 메모리에서만 읽고 쓴다. ERP·전화·메모 서버와 통신하지 않는다.
export const mode=location.hash.slice(1)
const me="min",staff=["min","jin","yun"], names={min:"김하늘",jin:"이유진",yun:"박서윤"}
const identity={account:"1:1",login:me,name:names[me]}
const phone="01000000000"
const now=Date.now()
const ago=m=>now-m*60000
const stamp={by:me,at:ago(14),author:names[me]}
const orders=["무선 키보드 세트","저소음 마우스","노트북 거치대"].map((shop_sale_name,i)=>({
  uniq:String(501+i),shop_ord_no:"DEMO-100"+i,shop_id:["온라인몰","브랜드몰","온라인몰"][i],
  order_name:["정다온","한지우","김가람"][i],to_name:["정다온","한지우","김가람"][i],order_htel:i?("0100000000"+i):phone,
  shop_sale_name,shop_opt_name:i?"실버":"블랙",sale_cnt:1,ord_status:i?"출고대기":"신규주문",wdate:new Date(ago(120+i*600)).toISOString()
}))
if(["consult-lines","consult-line-picked","link-lines"].includes(mode)){
  orders.push({...orders[1],uniq:"509",shop_sale_name:"노트북 거치대",shop_opt_name:"접이식",sale_cnt:2})
}
let tableVersion=0
const orderListeners=new Set()
export const grid={
  memoOrders:()=>mode==="link-no-list"||mode==="link-loading"?[]:tableVersion?orders.slice(1):orders,
  screenStatus:"배송관리",isOrderList:true,snapshot:()=>({loading:mode==="link-loading"}),
  getVersion:()=>tableVersion,
  subscribe:listener=>{orderListeners.add(listener);return()=>orderListeners.delete(listener)},
}
export function nextOrderPage(){
  tableVersion++
  orderListeners.forEach(listener=>listener())
}
export const memoIdentity=()=>identity, injector=()=>null, useAdminSession=()=>{}, useDeployment=()=>{}
export const localNetworkPermission=async()=>"granted",findHoldMemo=()=>undefined,watchOrderHold=()=>()=>{},completeShippedHolds=async()=>[]
export const samePhone=(o,p)=>o.order_htel===p.replace(/\D/g,""), automaticOrder=()=>null
export const checkAccount=()=>{}
export async function lookup(_session,key,manual=false){
  if(!manual) return mode==="no-order"?[]:orders.slice(0,1)
  if(mode==="consult-searching"&&key==="DEMO-1001") return new Promise(()=>{})
  if(mode==="consult-failed"&&key==="DEMO-1001") throw Error("주문 조회에 실패했습니다. 다시 조회하세요.")
  await new Promise(done=>setTimeout(done,120))
  return orders.filter(o=>o.shop_ord_no===key).map(o=>({...o}))
}
export const loadErpMemos=async()=>[],memoContent=()=>"",memoTarget=()=>null,memoActions=()=>({}),htmlToText=v=>String(v)
export const destinationLabel=d=>d.kind==="order"?"주문 보기":"상품 보기"
export const openDestination=async()=>{throw Error("미리보기에서는 실제 업무 화면으로 이동하지 않습니다.")}
export class SessionExpired extends Error {}
const msg=(by,text,seq,at,to=[])=>({by,author:names[by],text,seq,at,to,seen:[]})
const note=(id,name,text,age,other={})=>({id,name,phone,version:1,compare:true,auto:false,created:ago(age),updated:ago(age),messages:[msg("jin",text,1,ago(age))],...other})
const linked={...stamp,uniq:"501",number:"DEMO-1000"}
let notes=[
  ...(mode.startsWith("notice")?[note("notice","연말 배송 안내","12월 31일은 택배 마감이 오후 1시로 당겨집니다.",50,{phone:"",compare:false,notice:{by:"jin",at:ago(50),author:names.jin,seen:mode.endsWith("-read")?["jin",me]:["jin"]}})]:[]),
  note("pin","출고 마감 안내","오늘 묶음 배송은 오후 3시까지 확인해 주세요.",60,{important:stamp,phone:"",compare:false}),
  note("detail","정다온","",8,{messages:[msg("jin","블랙 옵션으로 변경할 수 있을까요? @김하늘 확인 부탁드려요.",1,ago(25),[me]),msg(me,"출고 전에 재고를 확인해 보겠습니다.",2,ago(8))]}),
  note("general","한지우","세금계산서 발행일을 내일로 요청하셨습니다.",39),
  note("general2","온라인몰 담당자","다음 달 행사 수량은 금요일까지 회신하기로 했습니다.",95),
  note("done","김가람","교환 상품 수령을 확인했습니다.",150,{completed:stamp}),
  note("auto","박지안","주문 접수 시 키스킨 추가 여부를 확인해 주세요.",19,{auto:true}),
  note("call","정다온","배송 전에 연락을 요청하셨습니다.",5,{source:"phone"}),
  note("call2","한지우","마우스 색상 변경 문의입니다.",30,{source:"phone",auto:true}),
  note("linked","정다온","수령지 변경 요청을 접수했습니다.",110,{source:"phone",link:linked}),
]
if(mode.startsWith("alerts"))notes.push(
  note("notice","연말 배송 안내","12월 31일은 택배 마감이 오후 1시로 당겨집니다.",50,{phone:"",compare:false,notice:{by:"jin",at:ago(50),author:names.jin,seen:["jin"]}}),
  note("pending","한지우","주문에 등록됐는지 확인하지 못했습니다.",32,{pending:{...stamp,uniq:"502",number:"DEMO-1001"}}))
if(mode==="multi"){
  const m=notes.find(n=>n.id==="detail").messages[0]
  m.text="출고 전 요청하신 색상으로 교환 가능한지 확인 부탁드립니다. @김하늘 재고 확인 후 @박서윤 고객에게 안내해 주세요."
  m.to=[me,"yun"]
  m.seen=["yun"]
}
if(mode==="pinnedMention")notes.find(n=>n.id==="detail").important=stamp
if(mode==="signals"){
  notes.find(n=>n.id==="call").important=stamp
  notes.find(n=>n.id==="auto").messages=[msg("jin","@김하늘 주문 접수를 확인해 주세요.",1,ago(19),[me])]
}
const logs=["주문","상품","주문","상품","주문","상품"].map((kind,i)=>{
  const order=orders[i%3],product=order.shop_sale_name
  return {kind,id:"log:"+(101+i),title:kind==="상품"?product:order.order_name,product,shop:order.shop_id,
    number:kind==="주문"?order.shop_ord_no:"",uniq:kind==="주문"?order.uniq:"",by:names[staff[i%3]],modified:"",status:i>3?"완료":"등록",
    target:{code:kind==="상품"?"prod_no":"uniq",value:order.uniq},time:ago(i*25+10),
    text:["배송 전 포장 상태 확인 부탁드립니다.","실버 옵션 재입고 예정일을 확인해 주세요.","배송지 변경 여부 확인 중입니다.","상세 이미지에 구성품을 추가했습니다.","요청하신 배송일로 변경했습니다.","상품명 수정이 완료되었습니다."][i]}
})
logs.push(...logs.slice(0,2).map((l,i)=>({...l,id:"log:"+(201+i),time:ago(300),text:"담당자에게 확인 요청을 보냈습니다."})))
// 접수한 전화 메모의 주문 메모. 주문에서 지운 상태에서는 넣지 않는다.
if(mode!=="linked-orphan")logs.push({...logs[0],id:"log:301",receipt:"linked",time:ago(110),text:"수령지 변경 요청을 접수했습니다."})
if(["empty","loading","offline"].includes(mode)){notes=[];logs.length=0}
export const loadLog=async()=>({items:logs,more:false})
export const orderStatuses=async()=>new Map([["501","신규주문"],["502","배송중"],["503","배송완료"]])
let flags=mode==="order"?[{...stamp,memo:"201",code:"uniq",target:String(orders[0].uniq)}]:[]
export const logActions=()=>({toggle:true,edit:false,delete:false}),changeErpMemo=async()=>{}
export async function changeLog(log,change){
  if(change.type==="toggle")log.status=log.status==="완료"?"등록":"완료"
}
export const connectTeamServer=async()=>{
  if(mode==="loading") return new Promise(()=>{})
  if(mode==="offline") throw Error("사내 서버에 연결하지 못했습니다. 연결 상태를 확인하세요.")
  return {notes:[...notes],me,staff,names,logins:{min:"min",jin:"jin",yun:"yun"},flags,privateNotes:mode!=="legacy",importantActions:true,notices:mode!=="legacy",
    consultation:true,consultationNotes:true,phoneAssigned:true,completionActions:true,messageActions:true,receiptDeletion:mode!=="legacy",erpFlags:true}
}
export async function register(_session,_grid,n,o){
  n.link={...stamp,uniq:o.uniq,number:o.shop_ord_no}
}
export const connectOrder=(s,n,o)=>register(s,grid,n,o)
export const saveMessage=(s,_me,op,data)=>request(s,op,data)
export async function request(_session,op,data={}){
  if(op==="list")return connectTeamServer()
  if(op==="phone.incoming")return []
  if(op==="phone.history")return [0,1,2].map(i=>({id:"demo"+i,kind:i||mode==="history"?"end":"call",phone,mine:true,name:"온라인팀 1",started:ago(1+i*30),connected:ago(1+i*30),at:ago(i*30)}))
  if(op==="phone.lines")return [{slot:"A",name:"가상 회선",available:false}]
  if(op==="sms.accounts")return [{id:"demo",label:"온라인팀"}]
  if(op.startsWith("sms.")||op.startsWith("phone."))throw Error("미리보기에서는 발신할 수 없습니다.")
  if(op==="flag"){
    flags=flags.filter(f=>f.memo!==data.memo)
    if(data.important)flags.push({...stamp,...data})
    return {flags}
  }
  let n=notes.find(n=>n.id===data.id)
  if(op==="create"||op==="createPrivate"){
    if(mode==="posting")return new Promise(()=>{})
    if(mode==="post-failed")throw Error("메모를 등록하지 못했습니다. 입력한 내용은 남아 있습니다. 잠시 뒤 다시 시도하세요.")
    if(op==="createPrivate")data.privateOwner=me
    n=note(String(Date.now()),data.name,data.text,0,{...data,id:String(Date.now()),version:1,important:data.important?stamp:undefined,notice:data.notice?{...stamp,seen:[me]}:undefined,messages:[msg(me,data.text,1,Date.now())]})
    notes.unshift(n)
  }
  if(!n)throw Error("가상 메모를 찾을 수 없습니다.")
  if(op==="discard"){notes=notes.filter(item=>item!==n);return {deleted:true,id:n.id}}
  if(["seen","reply","complete"].includes(op)){n.messages.forEach(m=>m.seen.push(me));if(n.notice&&!n.notice.seen.includes(me))n.notice.seen.push(me)}
  if(op==="reply") n.messages.push(msg(me,data.text,n.messages.length+1,Date.now()))
  if(op==="settings") Object.assign(n,{name:data.name,phone:data.phone,auto:data.auto,compare:data.compare})
  if(op==="important"){n.important=data.important?stamp:undefined;n.notice=undefined}
  if(op==="notice"){n.notice=data.notice?{...stamp,at:Date.now(),seen:[me]}:undefined;n.important=undefined}
  if(op==="complete"){n.important=undefined;n.notice=undefined}
  if(op==="complete"||op==="reopen") n.completed=op==="complete"?stamp:undefined
  if(op==="editMessage") Object.assign(n.messages.find(m=>m.seq===data.seq),{text:data.text,editedAt:Date.now()})
  if(op==="deleteMessage") {
    n.messages=n.messages.filter(m=>m.seq!==data.seq)
    if(!n.messages.length){notes=notes.filter(item=>item!==n);return {deleted:true,id:n.id}}
  }
  n.updated=Date.now()
  return n
}
