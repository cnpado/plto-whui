import {countSelection,reconcileSelection} from "../src/bridge/grid-selection"
import {attachActions} from "./row-actions-mock"
import {createRoot} from "react-dom/client"
import {PortalContainerContext} from "../src/lib/portal"
import {OrderTable} from "../src/ui/OrderTable"
import {EditStore} from "../src/bridge/order-edit"
import {useRef,useState} from "react"
import {Button} from "../src/components/ui/button"
import {useSheetSave} from "../src/ui/sheet-save"
import {edit,fields,review,saveDemo,validateField} from "./product-drafts.mjs"

const listings = [
  ["MK295 무선 콤보", "39,900", ["판매중","품절","판매중"]],
  ["미니 건조기 5kg", "379,000", ["판매중","수정대기"]],
  ["K380 블루투스 키보드", "49,900", ["판매중","종료대기"]],
  ["G304 무선 마우스", "45,000", ["업로드실패","판매중","판매중"]],
]
const rows=listings.flatMap(([name,price,statuses],i)=>["",...statuses].map((status,j)=>({
  isSelected:false,uid:i+"-"+j,entity:{memo_yn:j===1?1:0,memo_complete_yn:i%2,sale_no:i+1,shop_cd:["Z000","A001","A002","A003"][j],
    shop_sale_name:[name,name+" 정품",name+" 무료배송",name+" 국내배송"][j],
    ol_shop_no:1000+i*10+j, sale_status:status,shop_sale_no:j?"P"+(i+1)+"00"+j:"",
    sale_price:(Number(price.replace(",",""))+[0,0,2000,1000][j]).toLocaleString("ko-KR"),
    cost_price:["27,000","241,000","31,000","30,000"][i],
    supply_price:["30,000","280,000","36,000","33,000"][i],
    street_price:["49,000","420,000","59,900","55,000"][i],c_sale_cd:"DEMO-00"+(i+1),
    account:["마스터상품","스마트스토어","쿠팡","G마켓"][j]}
})))
const columns=[["shop_cd","쇼핑몰(계정)",156],["shop_sale_name","상품명",300],["sale_status","상품상태",110],
  ...[...fields].slice(1).map(([key,title])=>[key,title,100]),
  ["shop_sale_no","쇼핑몰 상품코드",145],["c_sale_cd","판매자관리코드",140]]
  .map(([key,title,width])=>({key,title,width,minWidth:50,maxWidth:800,align:key.endsWith("_price")?"right":"left",
    nativeHidden:["shop_sale_no","c_sale_cd"].includes(key)}))
const selection={selectedCount:0}
let version=0
const listeners=new Set()
function notify(){reconcileSelection(grid.resultData,selection);version++;listeners.forEach(f=>f())}
const grid={
  gridEl:document.body,productQuery:{},resultData:rows,subscribe:f=>{listeners.add(f);return ()=>listeners.delete(f)},getVersion:()=>version,
  orderEditUnsupported:()=>"조회 전용",cellTemplate:()=>null,plainValue:(r,c)=>String((c.key==="shop_cd"?r.entity.account:r.entity[c.key])??""),
  toggleRow:r=>{selection.selectedCount+=r.isSelected?-1:1;r.isSelected=!r.isSelected;notify()},setAllSelected:v=>{grid.resultData.forEach(r=>r.isSelected=v);notify()},
  selectRows:list=>{list.forEach(r=>r.isSelected=true);notify()},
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
const store=new EditStore("demo-product-empty")
function Demo() {
  const [drafts,setDrafts]=useState(new Map())
  const [message,setMessage]=useState("")
  const [groups,setGroups]=useState([])
  const [confirmed,setConfirmed]=useState(false)
  const dialog=useRef(null)
  const sheet=useRef(null)
  const reviewButton=useRef(null)
  useSheetSave(sheet,reviewButton,true,groups.length>0)
  const count=new Set([...drafts.values()].map(item=>item.rowId)).size
  const warnings=groups.some(group=>group.changes.some(item=>item.warning))
  function cellDraft(row,key) {
    if(!fields.has(key))return null
    const original=row.entity[key]
    return {
      original,value:drafts.get(row.entity.ol_shop_no+":"+key)?.value??original,
      validate:text=>validateField(key,text),
      commit:text=>{
        setMessage("")
        setDrafts(prev=>edit(prev,row,key,text))
      }
    }
  }
  function openReview() {
    try {
      setGroups(review(rows,drafts))
      setConfirmed(false)
      dialog.current.showModal()
    } catch(error) {setMessage(error.message)}
  }
  function save() {
    try {
      const n=saveDemo(rows,drafts)
      setDrafts(new Map())
      setMessage(n+"개 상품을 가상 데이터에 저장했습니다.")
      grid.resultData=[...grid.resultData]
      notify()
    } catch(error) {setMessage(error.message)}
    dialog.current.close()
  }
  return <div className="flex h-full flex-col gap-3">
  <form className="flex flex-wrap items-center gap-3" onSubmit={e=>{e.preventDefault();search(e.target.elements.word.value.trim())}}>
    <strong className="text-title">쇼핑몰 상품 관리</strong><span className="rounded bg-info-fill px-2 py-1 text-label text-info-fg">가상 데이터</span>
    <button type="button" className="cursor-pointer rounded border px-2 py-1" onClick={()=>{
      const row=grid.resultData.find(r=>r.isSelected)||rows[1]
      rows.forEach(r=>r.isSelected=false)
      grid.resultData=[row]
      notify()
    }}>1건 갱신 시뮬레이션</button>
    <input name="word" className="ml-auto rounded bg-muted px-3 py-2" placeholder="상품명 또는 P1002"/>
    <button className="cursor-pointer rounded bg-foreground px-4 py-2 text-background">검색</button>
    <button type="reset" className="cursor-pointer" onClick={()=>search("")}>초기화</button>
  </form>
  <div className="flex flex-wrap justify-between gap-2 text-label text-muted-foreground">
    <span>더블클릭·F2 편집　Tab 이동　Esc 취소　Ctrl+S 저장 내용 확인</span>
    <span>실제 상품에는 반영되지 않으며 새로고침하면 초기화됩니다.</span>
  </div>
  <div ref={sheet} className="min-h-0 flex-1 overflow-hidden rounded-lg border">
    <OrderTable grid={grid} store={store} cellDraft={cellDraft}/>
  </div>
  <div className="flex min-h-10 items-center justify-center gap-3" role="status">
    {message&&<span>{message}</span>}
    {count>0&&<div className="flex items-center gap-2 rounded-lg border bg-warning-bg py-1 pl-3 pr-1 text-warning-fg">
      <strong>{count}개 상품 · {drafts.size}개 항목 수정됨</strong>
      <Button variant="ghost" size="sm" onClick={()=>{setDrafts(new Map());setMessage("수정을 모두 되돌렸습니다.")}}>모두 되돌리기</Button>
      <Button ref={reviewButton} size="sm" aria-keyshortcuts="Control+s" onClick={openReview}>
        저장… <kbd className="text-caption opacity-75">Ctrl+S</kbd>
      </Button>
    </div>}
  </div>
  <dialog ref={dialog} onClose={()=>setGroups([])} aria-labelledby="review-title" className="m-auto rounded-xl border bg-background p-5 text-foreground shadow-lg backdrop:bg-overlay" style={{width:560,maxHeight:"85vh"}}>
    <h2 className="text-title" id="review-title">가상 상품 수정 확인</h2>
    <p className="mt-2 text-muted-foreground">편집한 행에만 적용합니다. 마스터 변경은 하위 상품에 전파되지 않습니다.</p>
    {groups.map(({entity,changes,pending})=><section key={entity.ol_shop_no} className="mt-3 border-t pt-3">
      <strong>{entity.account} · {entity.shop_sale_name}</strong>
      <div className="text-label text-muted-foreground">{entity.shop_sale_no||entity.c_sale_cd}{pending&&" · "+entity.sale_status+" → 수정대기"}</div>
      {changes.map(item=><div key={item.key} className="mt-2 flex items-center gap-2 tabular-nums" style={{overflowWrap:"anywhere"}}>
        <span className="shrink-0 text-muted-foreground">{fields.get(item.key)}</span>
        <span>{item.original}</span><span>→</span><strong className={item.warning?"text-danger-fg":"text-brand"}>{item.value}</strong>
      </div>)}
    </section>)}
    <p className="mt-4 border-t pt-3">{groups.length}개 상품 중 {groups.filter(g=>g.pending).length}개가 수정대기로 변경됩니다.</p>
    {warnings&&<label className="mt-3 flex items-center gap-2 text-danger-fg">
      <input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>판매가가 0원이거나 50% 이상 변동되는 항목을 확인했습니다.
    </label>}
    <div className="mt-4 flex justify-end gap-2">
      <Button variant="outline" onClick={()=>dialog.current.close()}>취소</Button>
      <Button disabled={warnings&&!confirmed} onClick={save}>가상 저장</Button>
    </div>
  </dialog>
  </div>
}
app.style.height="100%"
createRoot(app).render(<PortalContainerContext.Provider value={portal}><Demo/></PortalContainerContext.Provider>)
