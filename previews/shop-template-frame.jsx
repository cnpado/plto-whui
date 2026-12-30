import {createRoot} from "react-dom/client"
import {useState} from "react"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {RequestError} from "@/lib/submission"
import {Button} from "@/components/ui/button"
import {ShopTemplateDialog} from "@/ui/ShopTemplateDialog"

const state=location.hash.slice(1)
parent.postMessage({type:"preview-size",height:664},"*")
const host=document.querySelector("main"),shadow=host.attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,container,portal)

// 쇼핑몰, 템플릿, 상품은 모두 지어낸 것이다. 계정마다 템플릿 번호가 다른 점만 실제와 같다.
// 새 이름과 예전 이름(/브랜드/품목)을 함께 둔다.
const names=["[예시>토너/잉크] 무료배송 일반배송","[예시>토너/잉크] 유료배송 일반배송","[예시>프린터/복합기] 무료배송 예약판매","[예시>프린터/복합기] 무료배송 오늘출발"]
const plain=["/예시/토너 잉크 유료배송","/예시/프린터 복합기 무료배송"]
const malls=[["예시스토어-B","#가상 온라인스토어",names],["예시스토어-B","#샘플 온라인쇼핑몰",names],["예시번가","#가상 메인",names],["예시온","#가상 메인",plain],["예시카페","#가상 공식파트너 온라인쇼핑몰 2호점",plain]]
if(state==="many") malls.push(...["예시마켓","예시홈쇼핑 통합","예시배송","예시톡 스토어","예시몰"].map((n,i)=>[n,i%2?"#샘플 메인":"#가상 메인",i===4?[]:i%2?plain:names]))
const shops=malls.map(([shop,nick,list],i)=>{
  const templates=list.map((name,n)=>({no:9000001+i*10+n,name})),t=n=>templates[list===names?n+2:1-n]??null
  const now={replace:[t(0),t(0),t(1),null],mixed:[t(0),t(1),t(1),null],same:[t(0),t(0),t(0),t(0)]}[state==="mixed"&&i>1?"none":state]??[null,null,null,null]
  return {key:"shop"+i,shop,nick,templates,products:now.map((template,p)=>({id:i+"-"+p,template,selling:state==="replace"&&p<2,
    match:{name:state==="picker-other"&&p?"예시 토너 T10":"예시 프린터 P500",brand:"예시",path:[],category:"",free:true,others:[]}}))}
})
const first=Object.fromEntries(shops.filter(s=>s.templates.length).map(s=>[s.key,(s.templates[2]??s.templates[1]).no]))
const references=[
  {id:"1",name:"예시 프린터 P400 무선",code:"demo-prt-p400w",templates:first},
  {id:"2",name:"예시 프린터 P300",code:"demo-prt-p300",templates:{shop0:shops[0].templates[3].no,shop1:shops[1].templates[3].no}},
  {id:"3",name:"예시 토너 T10 검정",code:"demo-tnr-t10",templates:{shop9:1}},
]
const wait=()=>new Promise(()=>{})
const source={
  attempted:()=>false,
  load:async()=>state==="loading"?wait():state==="failed"?Promise.reject(Error("미리보기")):state==="empty"?[]:shops,
  references:async word=>state==="reference-failed"?Promise.reject(Error("미리보기")):references.filter(r=>(r.name+r.code).toLowerCase().includes(word.toLowerCase())),
  save:async()=>{
    if(state==="saving") return wait()
    if(state==="save-failed") throw new RequestError("템플릿을 저장하지 못했습니다. 바뀐 상품은 없습니다. 잠시 후 다시 시도하세요.","rejected")
    if(state==="save-unsure") throw new RequestError("저장되었는지 확인하지 못했습니다. 상품 목록에서 ‘적용 템플릿’을 확인하세요.")
    if(state==="save-partial") throw new RequestError("상품 16개의 저장을 확인했습니다. 나머지 4개는 상품 목록에서 ‘적용 템플릿’을 확인하세요.")
  },
}
function Demo() {
  const [message,show]=useState("")
  if(message) return <div className="flex items-center gap-3 p-5 text-table"><span>{message}</span><Button variant="outline" onClick={()=>show("")}>다시 열기</Button></div>
  return <ShopTemplateDialog source={source} close={()=>show("창을 닫았습니다.")} saved={n=>show(`상품 ${n}개의 템플릿을 저장했습니다.`)}/>
}
createRoot(container).render(<PortalContainerContext.Provider value={portal}><Demo/></PortalContainerContext.Provider>)

// 상태까지 실제 버튼을 눌러 간다.
const has=text=>el=>el.textContent.includes(text)
const bring=[["button",has("다른 상품에서 가져오기")],["[data-row]",has("P400")]]
const open=n=>["li button",has("그대로 두기"),n]
const save=["footer button",has("저장")]
const steps={
  picker:[open(0)],"picker-other":[open(0)],"picker-order":[open(0),["[data-row]",has("오늘출발")],open(0)],"picker-none":[open(0),["input",()=>true,"없는 이름"]],
  one:[open(0),["[data-row]",has("예약판매")]],
  reference:[bring[0]],"reference-failed":[bring[0]],
  filled:bring,replace:bring,same:bring,many:bring,saving:[...bring,save],"save-failed":[...bring,save],"save-unsure":[...bring,save],"save-partial":[...bring,save],
  leave:[...bring,["footer button",has("취소")]],
}[state]??[]
let at=0
const timer=setInterval(()=>{
  if(at>=steps.length) return clearInterval(timer)
  const [selector,match,value]=steps[at]
  const found=[...shadow.querySelectorAll(selector)].filter(el=>match(el)&&!el.disabled),el=found[typeof value==="number"?value:0]
  if(!el) return
  at++
  if(typeof value==="string") {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,value)
    el.dispatchEvent(new Event("input",{bubbles:true}))
  } else el.click()
},100)
