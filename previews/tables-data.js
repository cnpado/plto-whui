// 외부 표와 검색 조건만 흉내 낸다. 각 카드에 격리된 예시 행과 초안을 사용한다.
import {PAYLOAD_KEYS} from "@/bridge/order-edit"
import {RequestError} from "@/lib/submission"
import {setMemoFlags} from "@/bridge/memo-flags"
import {ErpGrid,priceIO} from "./table-fixture"

export const mode=location.hash.slice(1)
const values=new Map([["whui:category-open","1"]])
for(const name of ["localStorage","sessionStorage"]) Object.defineProperty(window,name,{value:{
  getItem:k=>values.get(name+k)??values.get(k)??null,setItem:(k,v)=>values.set(name+k,String(v)),removeItem:k=>values.delete(name+k),
},configurable:true})

export function createTable(mode){
  const product=mode.startsWith("product")
  const sku=mode.startsWith("sku")
  const service=mode.startsWith("inquiry")?"inquiry":mode.startsWith("work")?"work":null
  const kind=service?"service":sku?"sku":product?"product":"order"
  const view=document.createElement("div")
  view.hidden=true
  view.setAttribute("ui-view","main."+(product?"online_product_list":sku?"prod_product_list":service==="inquiry"?"order_customer_inquiry_list":service??"order_list"))
  const el=document.createElement("div")
  view.append(el)
  document.body.append(view)

  const names=["기계식 키보드 K7","무선 마우스 M1","노트북 거치대","팜레스트","라벨 프린터 L20","모니터 받침대"]
  const shops=["가람 예시몰","나래 예시몰"]
  const orders=names.map((name,i)=>({
    ...Object.fromEntries(PAYLOAD_KEYS.map(k=>[k,""])),
    uniq:String(1001+i),sol_no:1,bundle_no:"B-"+(i===2?2:i+1),ord_status:["신규주문","출고대기","출고대기","주문보류","출고완료","신규주문"][i],
    to_name:["정솔","이바다","이바다","김새봄","최하늘","윤봄"][i],to_zipcd:"00000",to_addr1:"예시시 가상로 1",to_addr2:"1층",
    shop_sale_name:name,shop_opt_name:i%2?"화이트":"블랙",sale_cnt:i===3?4:1,shop_name:shops[i%2],shop_cd:"A001",shop_id:"demo"+i%2,
    shop_ord_no:"DEMO-"+(i+1),shop_sale_no:"P-"+(i+1),sale_no:i+1,sales:40000-4000*i,ord_curr_cd:"KRW",wdate:"2026-12-30 10:00:00",memo_yn:i===0?1:0,
  }))
  if(mode==="order-bundle-before")orders[2].to_name="박예시"
  if(mode==="order-single"){
    orders[0].bundle_no=0
    orders[1].bundle_no="0"
  }
  if(mode==="order-scroll"||mode.startsWith("order-pages")){
    const sample=orders.slice()
    for(let i=orders.length;i<96;i++)orders.push({...sample[i%sample.length],
      uniq:String(1001+i),shop_ord_no:"DEMO-"+(i+1),bundle_no:"B-"+(i+1),memo_yn:0})
  }
  const products=names.slice(0,4).flatMap((name,i)=>[0,1,2].map(n=>({
    sol_no:1,ol_shop_no:10+i*3+n,sale_no:7+i,shop_cd:n?"A00"+n:"Z000",shop_name:n?shops[n-1]:"마스터",shop_id:n?"demo"+n:"",
    shop_sale_name:name,shop_sale_no:"P-"+(i+1),sale_status:n===0?"":n===1?"판매중":"판매대기",
    sale_price:40000-4000*i,cost_price:16000,supply_price:22000,street_price:50000,curr_cd:"KRW",category:i%2+1,
  })))
  const stock=names.map((name,i)=>({
    sol_no:1,prod_no:20+i,prod_name:name,sku_cd:"SKU-"+(i+1),depot_no:7,brand:"예시 브랜드",
    sale_price:40000,cost_price:16000,supply_price:22000,curr_cd:"KRW",
  }))
  const questions=["배송은 언제 시작되나요?","색상 변경을 요청합니다.","높이를 조절할 수 있나요?","방문 수령이 가능한가요?"]
  const serviceRows=orders.slice(0,4).map((e,i)=>({...e,subject:questions[i],inq_status:["신규문의","답변작성완료","답변전송완료","답변전송실패"][i],
    job:["상품 수정","주문 수집","상품 전송","송장 전송"][i],state_name:["부분실패","진행중","완료","대기"][i]}))
  const prices=mode==="product-limited"?[]:[["sale_price","판매가",112,"right"],["cost_price","원가",112,"right"],["supply_price","공급가",112,"right"]]
  const columns={
    product:[["sale_status","판매상태",112],["shop_sale_name","상품명",260],["shop_name","쇼핑몰",144],...prices,["shop_sale_no","상품번호",112]],
    sku:[["sku_cd","SKU 코드",148],["prod_name","상품명",260],["brand","브랜드",184],...prices],
    inquiry:[["inq_status","답변상태",112],["subject","제목",240],["shop_sale_name","상품명",192],["shop_name","쇼핑몰",144],["wdate","접수일",168]],
    work:[["job","작업",160],["state_name","처리 상태",152],["shop_name","쇼핑몰",144],["wdate","처리일",168]],
  }
  const grid=new ErpGrid({kind,service,columns:columns[service??kind],loading:mode==="loading"||mode==="order-pages-loading",
    rows:service?serviceRows:sku?stock:product?products:orders},el)
  if(mode.startsWith("action-"))grid.gridEl.setAttribute("ui-view","main.order_list")
  if(mode.startsWith("order-pages"))grid.pageSize=20
  const rows=grid.rows
  grid.related=async row=>({rows:products.filter(p=>p.shop_sale_no===row.entity.shop_sale_no&&p.shop_cd===row.entity.shop_cd),partial:false})
  let picked=null,word=mode==="filtered"?"무선 트랙볼":""
  function reset(){
    word=""
    picked=null
    grid.rows=rows
    grid.failure=null
    grid.seek(1)
  }
  if(["loading","empty","filtered","failed"].includes(mode))grid.rows=[]
  if(mode==="failed")grid.failure={message:"주문 목록을 불러오지 못했습니다.",reload:reset}
  const search={
    view,subscribe:grid.subscribe,getVersion:grid.getVersion,isOnlineProductList:product,canEditCategories:false,
    snapshot:()=>({hasWord:true,hasDate:false,form:{search_word:word,search_key:"name"},keyItems:[{value:"name",label:"상품명"}],states:[]}),
    filters:()=>[],categories:()=>({ready:true,picked:picked??"all",total:4,
      categories:["키보드·거치대","마우스·팜레스트"].map((name,i)=>({id:i+1,name,parent:null,total:2}))}),
    setCategory:id=>{picked=id;grid.rows=id?rows.filter(r=>r.entity.category===id):rows;grid.seek(1)},
    reset,reload:reset,clearFilters:reset,
  }

  if(mode.startsWith("order-filter")){
    const options=Array.from({length:10},(_,i)=>({value:"A001|demo"+i,sub:"demo"+i,label:shops[i%2],corp:i%2?"나래":"가람"}))
    let selected=[]
    search.filters=()=>[{id:"shop",column:"shop_name",label:"쇼핑몰(계정)",multi:true,options,selected}]
    search.setFilter=(_id,values)=>{
      selected=values
      grid.rows=values.length?rows.filter(r=>values.includes(r.entity.shop_cd+"|"+r.entity.shop_id)):rows
      grid.seek(1)
    }
    search.clearFilters=()=>search.setFilter("shop",[])
    grid.shopCounts=async()=>({rows:rows.length,byValue:new Map(options.map(o=>[o.value,rows.filter(r=>"A001|"+r.entity.shop_id===o.value).length]))})
  }

  grid.notes.set("1001",[{no:1,writer:"7",author:"예시 담당자",created:"2026-12-30 10:00:00",modified:"",status:"등록",content:"색상을 확인한 후 포장해 주세요."}])
  if(["product-memo","product-log","product-collapsed","sku-memo"].includes(mode)){
    const id=sku?20:11
    rows.find(row=>row.uid===String(id)).entity.memo_yn=1
    grid.notes.set(id,[{no:1,writer:"7",author:"예시 담당자",created:"2026-12-30 10:00:00",modified:"",status:"등록",
      content:sku?"입고 전에 SKU 코드를 확인해 주세요.":"판매가 변경 전 행사를 확인해 주세요."}])
    grid.loadLogs=async(_code,number)=>number===id?[{wm_name:"예시 담당자",wdate:"2026-12-30 10:05:00",content:"상품명을 수정했습니다."}]:[]
  }
  if(mode==="memo-failed")grid.addMemo=async()=>{throw new RequestError("메모 등록 권한이 없습니다.","rejected")}
  if(mode==="memo-missing"||mode==="memo-reload-failed"){
    const load=grid.loadMemos.bind(grid)
    grid.addMemo=async()=>{
      if(mode==="memo-reload-failed")grid.loadMemos=async()=>{
        grid.loadMemos=load
        throw Error("연결이 잠시 끊겼습니다.")
      }
      grid.addMemo=ErpGrid.prototype.addMemo
      throw new RequestError("메모 등록 결과를 확인하지 못했습니다.")
    }
  }
  if(mode==="memo-pin-failed")setMemoFlags({ready:true,flag:async()=>{throw Error("고정하지 못했습니다.")}})

  const ctx={account:"1:2",tab:0,stock:1,prices:mode!=="product-limited",sku}
  if(product||sku){
    grid.productContext=()=>ctx
    grid.canSeePrice=()=>ctx.prices
    grid.productEditScope=()=>JSON.stringify(ctx)
    const send=async(data,id)=>{
      const row=rows.find(r=>r.uid===String(id??data.ol_product_list?.[0].ol_shop_no))
      if(!row)throw Error("예시 상품을 찾지 못했습니다.")
      if(mode==="product-saving")return new Promise(()=>{})
      if(mode==="product-partial"&&id==="12")return
      if(sku)Object.assign(row.entity,data.change_data)
      else for(const k of ["sale_price","cost_price","supply_price","shop_sale_name"])if(data[k+"_yn"])
        row.entity[k]=k==="shop_sale_name"?data[k]:Number(data[k])
      if(mode==="product-unknown"||(mode.startsWith("product-mixed")&&id==="11"))throw Error("저장 응답이 없습니다.")
    }
    grid.productIO=()=>({current:()=>({rows:grid.editRows(),ctx}),reload:async()=>grid.reloadData(),send})
    Object.assign(priceIO,{context:()=>ctx,wait:async()=>{},send,list:async query=>{
      const results=products.filter(p=>p.shop_sale_name.includes(query.search_word??""))
      return {results,recordsFiltered:results.length}
    }})
  }

  // 실제 문의·작업 상세는 플토에서 제공한 노드를 슬롯으로 옮긴다. 여기서는 외부 본문만 예시 문장으로 제공한다.
  if(service){
    const sidebar=document.createElement("left-content")
    for(const id of [0,1,3]){
      const li=document.createElement("li"),a=document.createElement("a")
      a.setAttribute("ng-click","tabAction("+id+")")
      li.append(a)
      sidebar.append(li)
    }
    view.append(sidebar)
    const content=["#inquiry-box","left-content-summary","left-content-log","#work-detail-box"].map(key=>{
      const node=document.createElement("p")
      if(key.startsWith("#"))node.id=key.slice(1)
      else node.setAttribute(key,"")
      if(mode!=="inquiry-missing")view.append(node)
      return node
    })
    grid.showServiceRow=row=>{
      const e=row.entity
      content[0].textContent=e.subject
      content[1].textContent=e.shop_sale_name+" · "+e.shop_opt_name
      content[2].textContent=e.wdate+" · "+e.inq_status
      content[3].textContent=e.job+" · "+e.state_name
      grid.service=row
      grid.schedule()
    }
  }
  return {ctx,grid,product,search}
}
