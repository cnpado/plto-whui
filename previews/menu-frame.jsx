import {useState} from "react"
import {createRoot} from "react-dom/client"
import {ListButton} from "@/components/ui/list-button"
import {Lock,Megaphone,Home,LogOut,Undo2} from "../src/components/icons"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {PortalContainerContext} from "@/lib/portal"
import {RailItem} from "@/ui/shell/Rail"
import {MenuDrawer} from "@/ui/shell/MenuDrawer"
import {ScreenSearch} from "@/ui/shell/ScreenSearch"
import {arrangeMenu} from "@/ui/shell/menu-layout"

const state=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,container,portal)

// 2026-12-29에 읽은 플토 왼쪽 메뉴의 이름. 계정과 권한에 따라 일부는 보이지 않는다.
const item=(row)=>{const [label,name,badge]=row.split("|");return {label,state:name?"main."+name:null,badge:badge??null,anchor:null}}
const section=(key,label,title,rows)=>({key,label,title,items:rows.map(item),direct:null})
const native=[
  section("navi-order","주문","주문관리",["결제완료|order_shipment_payment_list","신규주문|order_shipment_order_list|12","출고관리|order_shipment_unstoring_list","배송관리|order_shipment_delivery_list","물류배송 주문 조회|order_shipment_fulfillment_order_list","전체 주문 조회|order_shipment_integrated_list","클레임주문 관리|order_shipment_claim_list","주문 SKU상품 매칭|order_shipment_mapping","매칭규칙 관리|order_shipment_mapping_rule","사은품규칙 관리|order_shipment_gift_list"]),
  {key:"navi-customer_inquiry",label:"문의",title:"문의",items:[],direct:item("문의|order_customer_inquiry_list|3")},
  section("navi-stock","재고","재고관리",["SKU상품 관리|prod_product_list","SKU세트 상품 관리|prod_set_list","SKU재고 현황|stock_inventory_list","입/출고 내역|stock_inventory_inout","배송처 관리|stock_warehouse_list","매입처 관리|settings_supplier_list"]),
  section("navi-product","상품","상품관리",["쇼핑몰 상품 관리|online_product_list","카테고리 템플릿 관리|settings_category","템플릿 관리|setForm_template_list","쇼핑몰 상품 가져오기|prodScrap_match_list","SKU상품 매칭|online_prod_match"]),
  section("navi-summary","통계","통계관리",["판매통계|summary","키워드 최적화|keyword_analysis"]),
  section("navi-calculate","정산","정산관리",["정산 현황|calculate_state_list","상세내역|calculate_detail_list","주문관리 정산|calculate_order_list"]),
  section("navi-work","작업","작업관리",["작업 관리|work","스케줄러|scheduler"]),
  section("navi-log","로그","로그관리",["주문 SKU 매칭 내역|log_map_history","삭제 내역 관리|log_del_history","주문 엑셀 다운로드|log_excel_history","상품자동품절 내역|log_auto_soldout_history","재고할당 규칙 내역|log_stock_alloc_history","바코드 출고 내역|log_barcode_history","주문 수동변경 내역|log_order_status_history","환경설정 변경 내역|log_configs_history","스케줄러 변경 내역|log_configs_scheduler","사용자 접속 내역|user_connect_history"]),
  section("navi-settings","설정","설정관리",["쇼핑몰 계정관리|settings_shop_account","택배관리|settings_delivery","환경설정|configs_system","내 정보 관리|configs_master_edit","회사 정보 관리|configs_admin","사용자 관리|configs_user"]),
  section("navi-pay_list","결제","결제관리",["이용료 결제|","카운트 내역|pay_count_list","결제 내역|pay_history","결제 수단 관리|pay_method_list"]),
]
const BOTTOM=["navi-work","navi-log","navi-settings","navi-pay_list"]
const single=native.map(s=>({...s,groups:[{heading:null,items:s.direct?[s.direct]:s.items}]}))
// 상품 조회와 주문만 볼 수 있는 계정의 예
const limited=native.filter(s=>["navi-order","navi-customer_inquiry","navi-product","navi-work"].includes(s.key))
  .map(s=>s.key==="navi-order"?{...s,items:s.items.slice(1,4)}:s.key==="navi-product"?{...s,items:s.items.slice(0,1)}:s)
const added=native.map(s=>s.key==="navi-product"?{...s,items:[...s.items,item("새로 생긴 화면|brand_new")]}:s)

const presets={
  "before-order":[single,"navi-order","order_shipment_order_list"],
  "before-stock":[single,"navi-stock","stock_inventory_list"],
  "order":[arrangeMenu(native),"navi-order","order_shipment_order_list"],
  "product":[arrangeMenu(native),"navi-product","online_product_list"],
  "stock":[arrangeMenu(native),"navi-stock","stock_inventory_list"],
  "calculate":[arrangeMenu(native),"navi-calculate","calculate_order_list"],
  "work":[arrangeMenu(native),"navi-work","work"],
  "settings":[arrangeMenu(native),"navi-settings","configs_user"],
  "limited":[arrangeMenu(limited),"navi-product","online_product_list"],
  "added":[arrangeMenu(added),"navi-product","online_product_list"],
  "closed":[arrangeMenu(native),null,"order_shipment_order_list"],
  "search":[arrangeMenu(native),null,"order_shipment_order_list",""],
  "search-word":[arrangeMenu(native),null,"order_shipment_order_list","sku"],
  "search-group":[arrangeMenu(native),null,"order_shipment_order_list","기록"],
  "search-none":[arrangeMenu(native),null,"order_shipment_order_list","환불"],
}

function App(){
  const [sections,initial,screen,query]=presets[state]
  const [open,setOpen]=useState(initial)
  const [current,setCurrent]=useState("main."+screen)
  const [search,setSearch]=useState(query)
  const [pins,setPins]=useState(["main.order_shipment_order_list"])
  const tabs={pins,toggle:id=>setPins(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id])}
  const before=state.startsWith("before")
  const shown=sections.find(s=>s.key===open)
  const here=sections.find(s=>s.items.some(i=>i.state===current)||s.direct?.state===current)
  const pick=it=>{if(it.state)setCurrent(it.state);setOpen(null);setSearch(undefined)}
  const rail=(s,round)=><RailItem key={s.key} section={s} round={round} active={here?.key===s.key} open={open===s.key}
    onClick={()=>s.direct?pick(s.direct):setOpen(open===s.key?null:s.key)}/>
  const all=before?arrangeMenu(native):sections
  return <div onKeyDown={e=>{if(e.ctrlKey&&e.key.toLowerCase()==="k"){e.preventDefault();setOpen(null);setSearch("")}}}>
    <nav aria-label="ERP 메뉴" className="on-dark fixed top-0 bottom-0 left-0 z-(--z-rail) flex w-16 flex-col justify-between bg-sidebar px-2 py-3 select-none">
      <ul className="flex min-h-0 w-full flex-col gap-4 overflow-y-auto [scrollbar-width:none]">{sections.filter(s=>!BOTTOM.includes(s.key)).map(s=>rail(s))}</ul>
      <ul className="flex w-full flex-col gap-4 pt-4">{sections.filter(s=>BOTTOM.includes(s.key)).map(s=>rail(s,true))}</ul>
    </nav>
    {shown && <MenuDrawer title={shown.title} groups={shown.groups} state={current} pins={tabs} onPick={pick} onClose={()=>setOpen(null)}
      onSearch={before?undefined:()=>{setOpen(null);setSearch("")}}
      lead={shown.key==="navi-settings"&&<ListButton sidebar className="-mb-2 w-full shrink-0 rounded-lg px-3 text-body font-semibold has-[>svg]:px-3"><Lock className="size-4"/>시스템 관리</ListButton>}
      footer={[[Home,"홈으로"],[Megaphone,"공지사항"],[LogOut,"로그아웃"],[Undo2,"원래 ERP 화면으로 보기"]].map(([I,label])=><ListButton sidebar key={label} className="py-2 has-[>svg]:px-3"><I className="size-4"/> {label}</ListButton>)}/>}
    {search!==undefined && <ScreenSearch sections={all} initialQuery={search} onPick={pick} onClose={()=>setSearch(undefined)}/>}
  </div>
}

createRoot(container).render(<PortalContainerContext.Provider value={portal}><App/></PortalContainerContext.Provider>)
parent.postMessage({type:"preview-size",height:760},"*")
