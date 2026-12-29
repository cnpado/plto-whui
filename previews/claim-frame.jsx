import {useState} from "react"
import {createRoot} from "react-dom/client"
import {Phone,TriangleAlert} from "lucide-react"
import {Button} from "@/components/ui/button"
import {Notice,NoticeProvider} from "@/components/ui/notice"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {PortalContainerContext,bridgeShadowFocus} from "@/lib/portal"
import {compareClaims,toClaim} from "@/lib/claims"
import {ClaimMenu,ClaimNotice} from "@/ui/ClaimMenu"
import {StopAlert,StopBadge,StopNotice} from "@/ui/ClaimStop"
import {MemoTabButton} from "@/ui/MemoTabButton"
import {StatusBadge} from "@/ui/StatusBadge"

const state=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const root=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,root,portal)

const day=ago=>new Date(Date.now()+9*36e5-ago*864e5).toISOString().slice(0,10)+" 09:00:00"
const claim=(uniq,ord_status,ago,shop_sale_name,shop_name,more)=>toClaim({uniq:String(uniq),ord_status,claim_time:day(ago),wdate:day(ago+3),out_time:day(ago+2),shop_sale_name,shop_name,shop_ord_no:"DEMO-"+uniq,...more})
const open=[claim(1,"반품요청",2,"충전 케이블 2m","지마켓"),claim(2,"교환요청",1,"실리콘 키스킨 투명","스마트스토어")]
const fresh=claim(3,"반품요청",0,"USB 허브 4포트","11번가")
const cancel=claim(4,"취소요청",0,"노트북 거치대","옥션",{out_time:""})
const late=claim(5,"반품요청",9,"저소음 무선 마우스","쿠팡")
const recheck=[claim(6,"주문재확인",12,"블루투스 스피커","토스 쇼핑"),claim(7,"주문재확인",5,"모니터 받침대","쿠팡")]
const many=Array.from({length:120},(_,i)=>claim(100+i,["반품요청","교환접수","반품진행"][i%3],i%6,["기계식 키보드 저소음 적축 텐키리스 한영 각인 화이트","충전 케이블 2m","노트북 파우치"][i%3],["쿠팡","지마켓","스마트스토어"][i%3]))
const all=[cancel,late,fresh,...open,...recheck]
const seen={known:[],fresh:compareClaims([fresh,cancel],{known:[],fresh:[]}).seen.fresh}

// [처리할 수, 급함, 새로 들어옴, 말풍선 태그 수, 연결 문제]
const memos={"memo-none":[0],"memo-some":[2],"memo-urgent":[2,true],"memo-new":[3,false,true],"memo-tag":[3,true,true,1],"memo-tags":[12,true,true,2],"memo-many":[120,false,true],"memo-offline":[2,false,false,0,true]}
// [클레임, 새 건수, 열림, 조회 실패, 알림 켬]
const menus={
  none:[[],0],some:[open,0],new:[[fresh,...open],1],urgent:[[cancel,late,...open],1],many:[many,0],"failed-button":[open,0,false,true],
  list:[open,0,true],"list-all":[all,0,true],"list-many":[many,0,true],empty:[[],0,true],"empty-recheck":[recheck,0,true],
  loading:[null,0,true],failed:[open,0,true,true],"failed-first":[null,0,true,true],off:[open,0,true,false,false],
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
function Menu(){
  const [claims,count,opened=false,failed=false,on=true]=menus[state]??menus.none
  const [memoCount,urgent=false,isNew=false,tags=0,offline=false]=memos[state]??[2]
  const [memoOpen,setMemoOpen]=useState(false),[memoNew,setMemoNew]=useState(isNew),[tagged,setTagged]=useState(tags)
  const [shown,show]=useState(opened),[left,setLeft]=useState(count),[alerts,setAlerts]=useState(on)
  return <nav aria-label="업무 탭" className="fixed top-0 right-0 left-0 flex h-10 items-center justify-end bg-muted text-table text-muted-foreground">
    <ClaimMenu claims={claims} seen={seen} fresh={shown?0:left} failed={failed} open={shown} onOpenChange={v=>{show(v);setLeft(0)}}
      onPick={()=>show(false)} onScreen={()=>show(false)} alerts={alerts} onAlerts={setAlerts}/>
    <span className="mr-3 h-full"><MemoTabButton open={memoOpen} count={memoCount} urgent={urgent} fresh={memoNew} tagged={tagged} alert={offline}
      onToggle={()=>{setMemoOpen(!memoOpen);setMemoNew(false);setTagged(0)}} onDismiss={()=>setTagged(0)}/></span>
  </nav>
}
const marks={
  badge:<div className="flex gap-6"><StopBadge mark="self" status="출고대기"/><StopBadge mark="mate" status="출고대기"/><StatusBadge tone="info">출고대기</StatusBadge></div>,
  "alert-self":<StopAlert mark="self"/>,
  "alert-mate":<StopAlert mark="mate"/>,
}
const content=marks[state]?<div className="p-4 text-table">{marks[state]}</div>:menus[state]||memos[state]?<Menu/>:state==="timed"?<Timed/>:state==="stack"?<>{notices.phone}{notices.cancel}</>:notices[state]
createRoot(root).render(<PortalContainerContext.Provider value={portal}><NoticeProvider>{content}</NoticeProvider></PortalContainerContext.Provider>)
const heights={list:320,"list-all":560,"list-many":680,empty:240,"empty-recheck":360,loading:240,failed:400,"failed-first":280,off:320}
parent.postMessage({type:"preview-size",height:marks[state]||memos[state]?128:menus[state]?.[2]?heights[state]:menus[state]?128:state==="stack"?400:240},"*")
