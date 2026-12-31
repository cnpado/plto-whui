// 플토 메뉴와 조회 결과는 모두 카드별 가상 값이다. 메뉴 이동도 같은 문서 안에서 처리한다.
import {notify} from "@/lib/ask"
import logo from "@/assets/playauto-logo.svg"
export * from "./table-fixture"

const mode=location.hash.slice(1)
const states=[
  ["navi-order","주문","주문 관리",[["신규주문","order_shipment_order_list",6],["출고관리","order_shipment_unstoring_list",2]]],
  ["navi-customer_inquiry","문의","문의 관리",[["문의","order_customer_inquiry_list",4]]],
  ["navi-stock","재고","재고 관리",[["SKU상품 관리","prod_product_list"]]],
  ["navi-product","상품","상품 관리",[["쇼핑몰 상품 관리","online_product_list"]]],
  ["navi-work","작업","작업 관리",[["작업 관리","work"]]],
]
const menu=states.map(([key,label,title,rows])=>({key,label,title,direct:null,
  items:rows.map(([label,id,n])=>({label,state:"main."+id,badge:n?String(n):null,anchor:null}))}))
export const readMenu=()=>menu
export const activeSection=(groups,id)=>groups.find(g=>(g.direct?[g.direct]:g.items).some(i=>i.state===id))??null
let active=menu[0].items[0]
export const currentState=()=>({name:active.state,title:active.label})
export const orderNavigation={cancel(){},select(){}}
export const go=item=>{
  active=item
  window.dispatchEvent(new Event("hashchange"))
}
export const transitioning=()=>false
export const isCollectKey=()=>false
export const readQuick=()=>mode==="quick-hidden"?null:mode==="quick-off"?"off":mode==="quick-disabled"?"disabled":"ready"
export const runQuick=action=>notify({add:"퀵등록",collect:"퀵수집",setup:"퀵수집 설정"}[action],"예시에서는 플토의 창을 열거나 수집하지 않습니다.")
export const readHelp=()=>[{kind:"chat",label:"플토 문의",badge:"1",run:()=>notify("예시에서는 채팅을 시작하지 않습니다.")}]
export const canRecheck=()=>false
export const applyRecheck=async()=>{}
export const saveRecheck=async()=>[]
export const recheckHistory=async()=>[]
export const recheckIO={}
export const readSellers=()=>mode==="seller-empty"?[]:[
  ["가람 예시몰","demo0","일반","A001"],["가람 예시몰","demo2","행사","A001"],["나래 예시몰","demo1","본점","A002"],
].map(([name,id,nick,shop])=>({owner:"example:seller",key:shop+"|"+id,name,id,nick,alias:nick,logo,corp:"예시"}))
export const openSeller=item=>{notify(item.name+" · "+item.id,"예시에서는 판매자센터로 이동하지 않습니다.");return true}

// 자동 원복의 서버 응답. 대상 가격은 이미 반영된 예시이며 실제 전송은 없다.
export const canPrice=()=>mode.startsWith("restore")
export const priceRequest=async op=>{
  const run={id:"demo",counts:{restored:2,kept:mode==="restore-partial"?1:0}}
  if(op==="price.items")return {items:[]}
  return {run,token:"example"}
}
