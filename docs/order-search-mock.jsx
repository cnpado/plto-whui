import { SharedMemo } from "./shared-memo"
import { useState } from "react"
import { DetailPanel } from "../src/ui/DetailPanel"
import { PortalContainerContext } from "../src/lib/portal"
import { createRoot } from "react-dom/client"
import { OrderTable } from "../src/ui/OrderTable"
import { PageHeader } from "../src/ui/shell/PageHeader"
import { EditStore } from "../src/bridge/order-edit"

const mode = new URLSearchParams(location.search).get("view") || (location.pathname.endsWith("shared-memo.html")?"shared":null)
const incoming = mode === "new"
const title = incoming ? "신규주문" : mode === "delivery" ? "배송관리" : "전체 주문 조회"
const records = ["로지텍 MK295 무선 콤보 블랙", "로지텍 MK295 화이트", "로지텍 MK295 저소음 키보드", "실리콘 키스킨"].map((name,i) => ({
  uid: String(i), entity: { uniq:i+1, bundle_no:i===3?1:i+1, multi_bundle_yn:i===0||i===3?1:0,
    memo_yn:i===2?0:1, memo_complete_yn:i===1||i===3?1:0,
    ord_status:"신규주문",shop_name:"가상몰",order_tel:"02-000-0000",order_htel:"010-0000-0000",
    shop_ord_no:"20261214-00"+(i+1),order_name:"박○○",shop_opt_name:"기본",shop_add_opt_name:"–",shop_sale_name:name,to_name:["김○○","이○○","박○○","김○○"][i],sale_cnt:1 }
}))
if(mode==="shared")records.forEach(({entity:e},i)=>Object.assign(e,{
  order_name:["김하늘","김하늘","박지우","김하늘"][i],to_name:["김하늘","이현우","이서현","김하늘"][i],
  order_tel:["0508-0000-0001","0508-0000-0002","010-0000-3344","0508-0000-0001"][i],to_tel:"010-0000-990"+i,
  account:i===1?"온라인2":"온라인1",time:["10:31","10:42","10:55","10:31"][i],shop_opt_name:["블랙","화이트","블랙","투명"][i]
}))
let version=0
const listeners = new Set()
const update=()=>{version++;listeners.forEach(f=>f())}
const events={subscribe:f=>{listeners.add(f);return ()=>listeners.delete(f)},getVersion:()=>version}
const form={search_word:mode?"":"MK295",search_key:"",search_type:"partial",selectDate:"1MONTH",sdate:"2026-11-14",edate:"2026-12-14",date_type:"order"}
const grid={...events, gridEl:document.body,isOrderList:true,editScreen:incoming,screenStatus:incoming?"신규주문":null,orderQuery:{...form},resultData:incoming?[]:mode?records:records.slice(0,3),
  toggleRow:r=>{const next=!r.isSelected;grid.resultData.filter(t=>t.entity.bundle_no===r.entity.bundle_no).forEach(t=>t.isSelected=next);update()},setAllSelected:on=>{grid.resultData.forEach(r=>r.isSelected=on);update()},
  orderEditUnsupported:()=>incoming?null:"조회 전용",cellTemplate:()=>null,plainValue:(row,col)=>String(row.entity[col.key]??""),templateButton:()=>null,
  bundleProducts:async(id,visible)=>records.filter(r=>String(r.entity.bundle_no)===id&&!visible.has(String(r.entity.uniq))).map(r=>({name:r.entity.shop_sale_name,qty:r.entity.sale_cnt})),
  snapshot:()=>({rows:grid.resultData,columns:[["ord_status","주문상태",94],["shop_name","쇼핑몰(계정)",203],["order_tel","주문자 전화번호",150],["order_htel","주문자 휴대폰번호",150],["to_name","수령자명",160],["shop_sale_name","쇼핑몰 상품명",540],["sale_cnt","주문수량",100],["order_name","주문자",88],["shop_ord_no","쇼핑몰 주문번호",150],["shop_add_opt_name","추가옵션",150],["shop_opt_name","옵션",150]].map(([key,title,width])=>({key,title,width,nativeHidden:key.startsWith("order_")&&key!=="order_name",minWidth:30,maxWidth:2000})),
  selectedCount:grid.resultData.filter(r=>r.isSelected).length,page:1,totalPages:1,pageSize:100,pageSizes:[100],totalItems:grid.resultData.length})}
const search={...events,view:document.body,filters:()=>[],baseKey:()=>"",set:v=>{Object.assign(form,v);update()},
  search:()=>{grid.orderQuery={...form};const hits=records.filter(r=>(r.entity.to_name+r.entity.shop_sale_name).toLowerCase().includes(form.search_word.toLowerCase()))
    grid.resultData=mode?records.filter(r=>hits.some(hit=>hit.entity.bundle_no===r.entity.bundle_no)):hits;update()},
  preset:k=>{form.selectDate=k;search.search()},reset:()=>{form.search_word="";search.search()},
  snapshot:()=>({form:{...form},hasWord:true,hasDate:true,keyItems:[{value:"",label:"전체"}],dateTypes:[{value:"order",label:"주문수집일"}],tabs:[],actions:[],states:[],tools:[],total:grid.resultData.length})}
const host=document.querySelector("main").attachShadow({mode:"open"})
host.append(document.querySelector("#app-css"))
const app=document.createElement("div")
host.append(app)
const demo = <nav style={{display:"flex",alignItems:"center",gap:20,padding:16,background:"#f4f4f5"}}>
  <strong>로컬 시안 · 가상 데이터</strong>
  <a href="?view=new">신규주문</a><a href="?view=delivery">배송관리</a><a href="?">상품명 검색</a>
  <a href="?view=memo">주문 메모</a><a href="?view=shared">공동 메모</a>
  {incoming && <button style={{padding:"6px 12px",background:"#18181b",color:"white",borderRadius:6,cursor:"pointer"}}
    onClick={e=>{grid.resultData=records.slice();e.currentTarget.disabled=true;update()}}>가상 주문 4건 추가</button>}
</nav>
const portal=document.createElement("div")
host.append(portal)
const samples = [
  ["완료","김민수","키스킨 재고 확인 후 고객에게 안내했습니다."],
  ["미완료","이수진","출고 전 색상 확인 부탁드립니다.\n키보드와 키스킨을 함께 포장해 주세요."],
  ["완료","박지훈","배송지 변경 요청 확인했습니다."],
  ["미완료","김민수","출고 전에 연락 부탁드립니다."],
]
const notes = records.map((r,i) => samples.map(([status,author,content],no) =>
  ({no,status,author,content,created:"2026-12-14 10:0"+no})).filter(m=>i===0||(i!==2&&m.no===0)))
const mock = {
  ...grid, fieldColumn:key=>({key,title:key}), canSeePrice:()=>false, findAction:()=>null,
  loadMemos:async id=>notes[id-1],
  addMemo:async (id,content)=>{
    notes[id-1].push({no:notes[id-1].length,content,status:"미완료",author:"나",created:"2026-12-14 11:00"})
    Object.assign(records[id-1].entity,{memo_yn:notes[id-1].length,memo_complete_yn:0})
    update()
  }
}
const store = new EditStore("mock")
function Preview() {
  const [row,select] = useState(mode==="memo"?records[0]:null)
  const [section,setSection]=useState("info")
  return <div style={{height:"calc(100vh - 280px)",minHeight:215,margin:20,display:"flex"}}>
    <div style={{minWidth:0,flex:1}}><OrderTable grid={grid} search={search} store={store} onActivate={(r,target="info")=>{select(r);setSection(target)}}/></div>
    {mode==="shared"&&<SharedMemo records={records} initial transfer={(id,text)=>mock.addMemo(id,text)}
      inspect={id=>{select(records.find(r=>r.entity.uniq===id));setSection("memo")}}/>}
    {row && <aside style={{width:360,border:"1px solid #ddd"}}><DetailPanel grid={mock} store={store} fallback={row} uniq={String(row.entity.uniq)} section={section} onSection={setSection} onCollapse={()=>select(null)}/></aside>}
  </div>
}
createRoot(app).render(<PortalContainerContext.Provider value={portal}>{demo}<PageHeader search={search} title={title}/><Preview/></PortalContainerContext.Provider>)
