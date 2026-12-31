import {useState} from "react"
import {createRoot} from "react-dom/client"
import {Button} from "@/components/ui/button"
import {NoticeProvider} from "@/components/ui/notice"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {PortalContainerContext,bridgeShadowFocus} from "@/lib/portal"
import {ClaimMenu} from "@/ui/ClaimMenu"
import {ClaimCenter} from "@/ui/shell/ClaimCenter"
import {RecheckDialog,RecheckMineNotice,RecheckNotice,RecheckTakenNotice} from "@/ui/Recheck"

const state=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const root=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,root,portal)

// 주문, 직원, 계정은 모두 지어낸 것이다. 플토와 서버에는 연결하지 않는다.
const order=more=>({option:"색상: 블랙 / 보증: 1년",count:"2",price:"58,000원",collected:"12월 24일(목) 09:12",shipped:"12월 25일(금) 16:40",orderer:{name:"홍길동",phone:"010-0000-1234"},receiver:{name:"김가상",phone:"010-0000-5678"},address:"[00000] 가상시 예시구 견본로 12 예시아파트 101동 1203호",message:"문 앞에 놓아 주세요",carrier:"예시택배",invoice:"000012345678",returnInvoice:"",...more})
const item=(id,product,shop,days,more)=>({id,product,shop,account:"demo-shop",number:"DEMO-"+id,days,owner:null,changes:[],order:order(),...more})
const me={name:"나",mine:true,minutes:4},other={name:"김민지",mine:false,minutes:6}
const speaker=item("1001","블루투스 스피커","토스 쇼핑",1)
const stand=item("1002","모니터 받침대","쿠팡",5)
const back=item("1003","노트북 거치대","쿠팡",0,{order:order({returnInvoice:"000098765432"}),changes:[{by:"박서준",day:"12월 23일",from:"취소요청",to:"취소완료"},{by:"박서준",day:"12월 23일",from:"신규주문",to:"취소요청"}]})
const long=item("1004","기계식 키보드 저소음 적축 텐키리스 한영 각인 화이트 사무용 USB 유선 104키 선택 상품","스마트스토어",3,{order:order({option:"축: 저소음 적축 / 각인: 한영 정각 / 색상: 화이트 / 추가 구성: 손목 받침대와 키캡 리무버 포함"})})
const waiting=item("1005","충전 케이블 2m","스마트스토어",12,{later:"쇼핑몰 답변을 기다림"})
const staff=["김민지","박서준","이도윤"]
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const FAILED="플토에 아직 주문재확인으로 남아 있습니다. 잠시 뒤 다시 시도하거나 클레임주문 관리에서 직접 바꿔 주세요."

const dialogs={
  open:[speaker],"no-seller":[speaker,{},{seller:false}],pick:[speaker,{seen:true}],picked:[speaker,{seen:true,status:"반품완료"}],
  returned:[back],repeat:[back,{seen:true,status:"취소완료"}],long:[long,{seen:true}],
  confirm:[speaker,{seen:true,status:"반품완료",view:"confirm"}],applying:[speaker,{seen:true,status:"반품완료",view:"applying"}],
  done:[speaker,{seen:true,status:"반품완료",view:"done"}],failed:[speaker,{seen:true,status:"반품완료",error:FAILED}],
  effect:[{...speaker,stock:true},{seen:true,status:"취소완료",view:"confirm"}],"no-ship":[{...speaker,noShip:true},{seen:true}],
  "not-shipped":[{...speaker,order:order({shipped:"",carrier:"",invoice:"",message:"",receiver:{name:"홍길동",phone:"010-0000-1234"}})}],
  "few-facts":[{...speaker,order:order({option:"",price:"",shipped:"",carrier:"",invoice:"",message:"",address:"",orderer:{name:"",phone:""},receiver:{name:"",phone:""}})}],
  "save-failed":[speaker,{view:"later"}],later:[speaker,{view:"later"}],hand:[speaker,{view:"hand"}],
}
const notices={
  alone:<RecheckNotice items={[speaker]} onTake={()=>{}}/>,
  many:<RecheckNotice items={[speaker,stand,back]} onTake={()=>{}}/>,
  taking:<RecheckNotice items={[speaker]} busy onTake={()=>{}}/>,
  taken:<RecheckTakenNotice item={{...speaker,owner:other}} duration={0} onClose={()=>{}}/>,
  mine:<RecheckMineNotice items={[{...speaker,owner:me}]} onOpen={()=>{}}/>,
  handed:<RecheckMineNotice items={[{...speaker,owner:{...me,from:"김민지"}}]} onOpen={()=>{}}/>,
  released:<RecheckNotice items={[{...stand,released:true}]} onTake={()=>{}}/>,
}
const menus={
  "menu-button":[[speaker,stand]],"menu-list":[[back,{...stand,owner:other},{...speaker,owner:me},waiting],true],
}

function Dialog({value,start,seller=true,onEnd}){
  return <RecheckDialog item={value} start={start} staff={staff} seller={seller} onSeller={()=>true}
    apply={async()=>{await wait(800);if(state==="failed")throw Error(FAILED)}}
    onRepeat={async()=>onEnd("반복 건으로 남겼습니다.")} onLater={async r=>{if(state==="save-failed")throw Error("서버에 연결하지 못했습니다.");onEnd("나중에 처리: "+r)}} onHand={async n=>onEnd(n+" 님에게 넘겼습니다.")} onClose={()=>onEnd("창을 닫았습니다.")}/>
}
function One(){
  const [value,start,more]=dialogs[state],[message,show]=useState("")
  return message?<div className="flex items-center gap-3 p-4 text-table"><span>{message}</span><Button variant="outline" onClick={()=>show("")}>다시 열기</Button></div>:
    <Dialog value={value} start={start} {...more} onEnd={show}/>
}
// 실제 화면의 클레임 버튼과 알림, 처리 창을 그대로 쓴다. 플토와 메모 서버만 가상이다. 첫 조회까지 5초 걸린다.
function Flow(){
  return <>
    <nav aria-label="업무 탭" className="flex h-10 items-center justify-end bg-muted text-table text-muted-foreground"><ClaimCenter account="whui:tabs:demo" onOpen={()=>{}} onScreen={()=>{}}/></nav>
    <p className="p-4 text-table">5초 뒤 알림이 뜹니다. 「처리하기」를 눌러 보세요.</p>
  </>
}
function Menu(){
  const [rechecks,opened=false]=menus[state],[shown,show]=useState(opened)
  return <nav aria-label="업무 탭" className="fixed top-0 right-0 left-0 flex h-10 items-center justify-end bg-muted text-table text-muted-foreground">
    <ClaimMenu claims={[]} seen={null} fresh={0} failed={false} open={shown} onOpenChange={show} onPick={()=>show(false)} onScreen={()=>show(false)}
      alerts onAlerts={()=>{}} rechecks={rechecks} onRecheck={()=>show(false)}/>
  </nav>
}
const content=state==="flow"?<Flow/>:dialogs[state]?<One/>:menus[state]?<Menu/>:notices[state]
createRoot(root).render(<PortalContainerContext.Provider value={portal}><NoticeProvider>{content}</NoticeProvider></PortalContainerContext.Provider>)
parent.postMessage({type:"preview-size",height:state==="flow"||dialogs[state]?640:menus[state]?.[1]?480:menus[state]?128:256},"*")
