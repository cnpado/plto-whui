import { orderStatusValue } from "@/bridge/order-status"
import {createRoot} from "react-dom/client"
import {type} from "./preview-input"
import {PortalContainerContext,bridgeShadowFocus} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {TeamMemos} from "@/ui/TeamMemos"
import {NoticeProvider} from "@/components/ui/notice"
import {AskHost} from "@/ui/AskHost"
import {AlertButton} from "@/ui/AlertPanel"
import {openAlerts} from "@/ui/alert-state"
import {ClaimSide,cancel,claim,late,waiting} from "./claim-side"
import {MemoCell} from "@/ui/MemoImportant"
import {MEMO_LEVEL_LABEL} from "@/lib/activity"
import { StatusBadge } from "@/ui/StatusBadge"
import {grid,mode,nextOrderPage} from "./memo-fixture.js"

const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const root=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,root,portal)
// 표의 메모 칸과 주문상태 칸. 메모가 없는 줄은 마우스를 올리면 메모 아이콘이 보인다.
const rows=[["pinned","주문보류"],["mention","신규주문"],["open","신규주문"],[undefined,"신규주문"],["open","배송중"],["done","배송완료"]]
function Cells() {
  return <ul className="bg-background text-table text-foreground">
    {rows.map(([level,status],i)=><li key={i} className={"flex h-9 items-center gap-2 px-4 "+(mode==="table-current"?"face-picked bg-row-selected-hover":"")}>
      <span className="w-7"><MemoCell source={{label:"메모",disabled:false,subscribe:()=>()=>{},level:()=>level,open:()=>{}}}/></span>
      <span className="w-24"><StatusBadge {...orderStatusValue(status)} /></span>
      <span className="text-muted-foreground">{level?MEMO_LEVEL_LABEL[level]:"메모 없음"}</span>
    </li>)}
  </ul>
}
const table=mode==="table"||mode==="table-current"
const all=mode.startsWith("alerts")
if(!table&&mode!=="alerts-closed") openAlerts(mode==="alerts-claim"?"claim":"memo")
// 미리보기 칸끼리 브라우저 저장소를 나눠 쓰지 않게 칸마다 따로 기억한다. 알림 패널에서는 쌓인 메모를 모두 새 소식으로 친다.
const saved=new Map(all?[["whui:memos-seen:1:1",'{"known":[],"fresh":[],"call":[]}']]:[])
Storage.prototype.getItem=key=>saved.get(key)??null
Storage.prototype.setItem=(key,value)=>{saved.set(key,value)}
const claims=[cancel,late,claim(3,"반품요청",0,"USB 허브 4포트","11번가"),...waiting]
createRoot(root).render(table?<Cells/>:<PortalContainerContext.Provider value={portal}><NoticeProvider>{all&&<nav aria-label="업무 탭" className="fixed top-0 right-0 left-0 flex h-12 items-center justify-end bg-sidebar px-3 text-table text-sidebar-foreground"><AlertButton/></nav>}<ClaimSide claims={claims} fresh={all?["3"]:[]}/><TeamMemos grid={grid}/><AskHost/></NoticeProvider></PortalContainerContext.Provider>)

// 화면 내부 상태를 주입하지 않고 실제 버튼과 입력 이벤트로 원하는 경로를 연다.
function until(get) {
  return new Promise(resolve=>{
    const observer=new MutationObserver(check)
    function check(){
      const item=get()
      if(!item || item.disabled)return
      observer.disconnect()
      resolve(item)
    }
    observer.observe(shadow,{childList:true,subtree:true,attributes:true,characterData:true})
    check()
  })
}
async function click(name) {
  const button=await until(()=>{
    const buttons=Array.from(shadow.querySelectorAll("button"))
    return buttons.find(b=>b.getAttribute("aria-label")===name || b.textContent.trim()===name)
      ?? buttons.find(b=>b.textContent.includes(name))
  })
  button.click()
}
async function input(selector,value) {
  const el=await until(()=>shadow.querySelector(selector))
  type(el,value)
}
async function open() {
  if(all||["table","table-current","general","notices","notices-read","signals","empty","loading","offline"].includes(mode))return
  await until(()=>Array.from(shadow.querySelectorAll("button")).find(b=>b.textContent==="새 메모"))
  if(mode==="tab-search") {
    await input('input[aria-label="메모 검색"]',"출고")
    await click("상품")
    await click("일반")
    return
  }
  if(mode==="search")return input('input[aria-label="메모 검색"]',"일치하지 않는 예시")
  if(mode==="calls")return click("전화상담")
  if(mode.startsWith("consult-")||["history","consult","no-order"].includes(mode)) {
    await click("최근 통화")
    if(mode!=="history")await click("010-0000-0000")
    if(mode.startsWith("consult-")){
      const field='input[aria-label="쇼핑몰 주문번호"]'
      if(mode==="consult-target"||mode==="consult-replaced"){
        await click("이 주문에 메모")
        await input("textarea","제품 색상을 확인한 뒤 다시 연락하기")
      }
      await click("주문 직접 찾기")
      if(mode==="consult-entry") return
      await input(field,mode==="consult-empty"?"DEMO-9999":"DEMO-1001")
      await click("조회")
      if(mode==="consult-edited"){
        await until(()=>[...shadow.querySelectorAll("button")].find(b=>b.textContent==="이 주문에 메모"))
        await input(field,"DEMO-1002")
      }
      if(mode==="consult-line-picked"){
        await click("관리번호 509")
        await click("이 주문에 메모")
      }
      if(mode==="consult-replaced") await click("이 주문으로 변경")
    }
    return
  }
  if(["new","mention","auto","private","private-mention","posting","post-failed","tagged","legacy","pin","pin-notice"].includes(mode)){
    await click("새 메모")
    if(mode==="mention")await input("textarea","@")
    if(mode==="tagged")await input("textarea","@이유진 배송 일정을 확인해 주세요.")
    if(mode.startsWith("pin")||mode==="legacy")await click("고정")
    if(mode==="pin-notice")await click("공지")
    if(mode==="posting"||mode==="post-failed"){
      await input("textarea","발송 전에 포장 상태 확인하기")
      await until(()=>[...shadow.querySelectorAll("button")].find(b=>b.textContent==="메모 등록"&&!b.disabled))
      await click("메모 등록")
    }
    if(mode==="private-mention"){
      await click("비공개")
      await input("textarea","@이유진 확인 요청")
    }
    if(mode==="private"){
      await click("비공개")
      await click("고정")
      await input("textarea","내일 오전에 입고 일정 다시 확인하기")
    }
    if(mode==="auto"){
      await input('input[placeholder="연락처"]',"01000000000")
      await click("주문에 메모 자동 접수")
    }
    return
  }
  if(["order","orders","products","product"].includes(mode)){
    const order=mode.startsWith("order")
    await click(order?"주문":"상품")
    if(mode==="order"||mode==="product")await click(order?"배송 전 포장":"실버 옵션")
    return
  }
  if(mode.startsWith("linked")){
    await click("전화상담")
    await click("주문 메모로 접수됨")
    if(mode==="linked-delete"){
      await until(()=>[...shadow.querySelectorAll("button")].find(b=>b.textContent==="삭제"))
      await click("삭제")
    }
    return
  }
  if(mode==="completed")await click("완료됨 1")
  await click(mode==="completed"?"김가람":["pinned","complete-confirm"].includes(mode)?"출고 마감 안내":["notice","notice-read"].includes(mode)?"연말 배송 안내":"출고 전에 재고")
  if(mode==="complete-confirm")await click("완료 처리")
  if(mode==="settings")await click("접수 설정")
  if(mode==="edit"||mode==="delete")await click(mode==="edit"?"메모 수정":"메모 삭제")
  if(mode.startsWith("link")||mode==="match"||mode==="mismatch"){
    await click("주문 연결")
    if(mode==="link-lines")return input('input[placeholder^="현재 표에서"]',"DEMO-1001")
    if(mode==="link-empty")return input('input[placeholder^="현재 표에서"]',"없는 상품")
    if(mode==="link-changed"){
      await click("DEMO-1000")
      await until(()=>[...shadow.querySelectorAll("button")].find(b=>b.textContent==="연결하고 메모 등록"))
      nextOrderPage()
      return
    }
    if(mode==="match"||mode==="mismatch")await click(mode==="match"?"DEMO-1000":"DEMO-1001")
  }
}
void open()
