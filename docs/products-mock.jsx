import {countSelection,reconcileSelection} from "../src/bridge/grid-selection"
import {attachActions} from "./row-actions-mock"
import {createRoot} from "react-dom/client"
import {PortalContainerContext} from "../src/lib/portal"
import {OrderTable} from "../src/ui/OrderTable"
import {EditStore} from "../src/bridge/order-edit"

const listings = [
  ["MK295 무선 콤보", "39,900", ["판매중","품절","판매중"]],
  ["미니 건조기 5kg", "379,000", ["판매중","수정대기"]],
  ["K380 블루투스 키보드", "49,900", ["판매중","판매중"]],
  ["G304 무선 마우스", "45,000", ["업로드실패","판매중","판매중"]],
]
const rows=listings.flatMap(([name,price,statuses],i)=>["",...statuses].map((status,j)=>({
  isSelected:false,uid:i+"-"+j,entity:{memo_yn:j===1?1:0,memo_complete_yn:i%2,sale_no:i+1,shop_cd:["Z000","A001","A002","A003"][j],
    shop_sale_name:[name,name+" 정품",name+" 무료배송",name+" 국내배송"][j],
    sale_status:status,shop_sale_no:j?"P"+(i+1)+"00"+j:"",sale_price:price,c_sale_cd:"DEMO-00"+(i+1),
    account:["마스터상품","스마트스토어","쿠팡","G마켓"][j]}
})))
const columns=[["shop_cd","쇼핑몰(계정)",156],["shop_sale_name","상품명",300],["sale_status","상품상태",178],
  ["shop_sale_no","쇼핑몰 상품코드",145],["c_sale_cd","판매자관리코드",140],["sale_price","판매가",90]]
  .map(([key,title,width])=>({key,title,width,minWidth:36,maxWidth:800}))
const selection={selectedCount:0}
let version=0
const listeners=new Set()
function notify(){reconcileSelection(grid.resultData,selection);version++;listeners.forEach(f=>f())}
const grid={
  gridEl:document.body,productQuery:{},resultData:rows,subscribe:f=>{listeners.add(f);return ()=>listeners.delete(f)},getVersion:()=>version,
  orderEditUnsupported:()=>"조회 전용",cellTemplate:()=>null,plainValue:(r,c)=>c.key==="shop_cd"?r.entity.account:r.entity[c.key],
  toggleRow:r=>{selection.selectedCount+=r.isSelected?-1:1;r.isSelected=!r.isSelected;notify()},setAllSelected:v=>{grid.resultData.forEach(r=>r.isSelected=v);notify()},
  snapshot:()=>({rows:grid.resultData,columns,...countSelection(grid.resultData,true),
    page:1,totalPages:1,pageSize:100,pageSizes:[100],totalItems:grid.resultData.length})
}
attachActions(grid,notify,true)
function search(word){
  grid.productQuery={search_word:word}
  const hits=new Set(rows.filter(r=>Object.values(r.entity).some(v=>String(v).toLowerCase().includes(word.toLowerCase()))).map(r=>r.entity.sale_no))
  grid.resultData=rows.filter(r=>hits.has(r.entity.sale_no))
  notify()
}
const host=document.querySelector("main").attachShadow({mode:"open"})
host.append(document.querySelector("#app-css"))
const app=document.createElement("div"),portal=document.createElement("div")
host.append(app,portal)
createRoot(app).render(<PortalContainerContext.Provider value={portal}>
  <form className="flex items-center gap-3 border-b px-4 py-3" onSubmit={e=>{e.preventDefault();search(e.target.elements.word.value.trim())}}>
    <strong className="text-title">쇼핑몰 상품 관리</strong><span className="text-muted-foreground">가상 데이터</span>
    <button type="button" className="cursor-pointer rounded border px-2 py-1" onClick={()=>{
      const row=grid.resultData.find(r=>r.isSelected)||rows[1]
      grid.resultData=[{...row,isSelected:false,entity:{...row.entity}}]
      notify()
    }}>1건 갱신 시뮬레이션</button>
    <input name="word" className="ml-auto rounded bg-muted px-3 py-2" placeholder="상품명 또는 P1002"/>
    <button className="cursor-pointer rounded bg-foreground px-4 py-2 text-background">검색</button>
    <button type="reset" className="cursor-pointer" onClick={()=>search("")}>초기화</button>
  </form>
  <div style={{height:"calc(100vh - 160px)"}}><OrderTable grid={grid} store={new EditStore("demo")}/></div>
</PortalContainerContext.Provider>)
