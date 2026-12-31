import {useEffect,useState} from "react"
import {createRoot} from "react-dom/client"
import {Phone,TriangleAlert} from "../src/components/icons"
import {Button} from "@/components/ui/button"
import {Notice,NoticeProvider} from "@/components/ui/notice"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {PortalContainerContext,bridgeShadowFocus} from "@/lib/portal"
import {AlertButton} from "@/ui/AlertPanel"
import {openAlerts,setMemoSummary} from "@/ui/alert-state"
import {ClaimNotice} from "@/ui/ClaimPanel"
import {StopAlert,StopBadge,StopNotice} from "@/ui/ClaimStop"
import {StatusBadge} from "@/ui/StatusBadge"
import {ClaimSide,cancel,claim,delayed,late,waiting} from "./claim-side"

const state=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const root=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,root,portal)

const open=[claim(1,"반품요청",2,"충전 케이블 2m","지마켓"),claim(2,"교환요청",1,"실리콘 키스킨 투명","스마트스토어")]
const fresh=claim(3,"반품요청",0,"USB 허브 4포트","11번가")
const recheck=[claim(6,"주문재확인",12,"블루투스 스피커","토스 쇼핑"),claim(7,"주문재확인",5,"모니터 받침대","쿠팡")]
const many=Array.from({length:120},(_,i)=>claim(100+i,["반품요청","교환접수","반품진행"][i%3],i%6,["기계식 키보드 저소음 적축 텐키리스 한영 각인 화이트","충전 케이블 2m","노트북 파우치"][i%3],["쿠팡","지마켓","스마트스토어"][i%3]))
const all=[cancel,late,delayed,fresh,...open,...waiting,...recheck]
const pins=[late,delayed,...[11,12,13].map(i=>claim(i,"교환지연",i-5,"충전 케이블 "+i,"지마켓"))]

// [확인할 수, 새로 들어옴, 말풍선 태그 수, 연결 문제]
const memos={"memo-none":[0],"memo-some":[2],"memo-new":[3,true],"memo-tag":[1,true,1],"memo-tags":[12,true,2],"memo-many":[120,true],"memo-offline":[2,false,0,true]}
// [클레임, 새로 들어온 주문, 열림, 조회 실패, 알림 켬]
const menus={
  none:[[]],some:[[late,...open]],new:[[fresh,...open],["3"]],urgent:[[cancel,late,...open],["4"]],many:[Array.from({length:120},(_,i)=>({...late,id:"p"+i}))],"failed-button":[open,[],false,true],
  list:[open,[],true],"list-all":[all,["3","4"],true],"list-stops":[[cancel,{...cancel,id:"41",product:"블루투스 스피커"},{...cancel,id:"42",product:"모니터 받침대"},...open],[],true],"list-pins":[[...pins,...open],[],true],"list-many":[many,[],true],empty:[[],[],true],"empty-recheck":[recheck,[],true],
  loading:[null,[],true],failed:[[late,...open],[],true,true],"failed-first":[null,[],true,true],off:[open,[],true,false,false],
}
const notices={
  one:<ClaimNotice claims={[fresh]} duration={0}/>,
  group:<ClaimNotice claims={[fresh,...open]} duration={0}/>,
  cancel:<StopNotice claims={[cancel]} onOpen={()=>{}} onConfirm={()=>{}}/>,
  cancels:<StopNotice claims={[cancel,{...cancel,id:"8"},{...cancel,id:"9"}]} onOpen={()=>{}} onConfirm={()=>{}}/>,
  long:<ClaimNotice claims={[{...many[0],days:0}]} duration={0}/>,
  phone:<Notice icon={Phone} title="통화 중인가요?" actions={<><Button size="sm">제가 통화 중</Button><Button size="sm" variant="outline">다른 직원이 통화 중</Button></>}>010-0000-0000 · 상담 A</Notice>,
  warning:<Notice icon={TriangleAlert} tone="warning" title="클레임을 열지 못했습니다">화면을 열지 못했습니다. 메뉴에서 직접 열어 주세요.</Notice>,
}

function Timed(){
  const [shown,show]=useState(true)
  return shown?<ClaimNotice claims={[fresh]} onOpen={()=>show(false)} onClose={()=>show(false)}/>:
    <div className="grid h-60 place-items-center"><Button variant="outline" onClick={()=>show(true)}>알림 다시 보기</Button></div>
}
const summary=memos[state]?{count:memos[state][0],fresh:!!memos[state][1],tagged:memos[state][2]??0,alert:!!memos[state][3]}:menus[state]?.[2]&&{count:2,fresh:false,tagged:0,alert:false}
function Menu(){
  const [memo,setMemo]=useState(summary)
  useEffect(()=>{if(memo)setMemoSummary({...memo,dismiss:()=>setMemo({...memo,tagged:0})})},[memo])
  return <nav aria-label="업무 탭" className="fixed top-0 right-0 left-0 flex h-12 items-center justify-end gap-1 bg-sidebar px-3 text-table text-sidebar-foreground">
    <AlertButton/>
  </nav>
}
const Claims=()=>{const [claims,left=[],,failed,on]=menus[state]??menus.none;return <ClaimSide claims={claims} fresh={left} failed={failed} on={on}/>}
if(menus[state]?.[2]) openAlerts("claim")
const marks={
  badge:<div className="flex gap-6"><StopBadge mark="self" status="출고대기"/><StopBadge mark="mate" status="출고대기"/><StatusBadge tone="info">출고대기</StatusBadge></div>,
  "alert-self":<StopAlert mark="self"/>,
  "alert-mate":<StopAlert mark="mate"/>,
}
const content=marks[state]?<div className="p-4 text-table">{marks[state]}</div>:menus[state]||memos[state]?<><Menu/><Claims/></>:state==="timed"?<Timed/>:state==="stack"?<>{notices.phone}{notices.cancel}</>:notices[state]
createRoot(root).render(<PortalContainerContext.Provider value={portal}><NoticeProvider>{content}</NoticeProvider></PortalContainerContext.Provider>)
parent.postMessage({type:"preview-size",height:marks[state]||memos[state]?128:menus[state]?.[2]?680:menus[state]?128:state==="stack"?400:240},"*")
