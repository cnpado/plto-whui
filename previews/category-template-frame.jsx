import {createRoot} from "react-dom/client"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {CategoryTemplateDialog} from "@/ui/CategoryTemplateDialog"

const scenario=location.hash.slice(1)
const host=document.querySelector("main")
// 쇼핑몰 상세는 플토가 그리는 양식이라 자리만 보인다.
host.innerHTML='<div slot="detail" style="padding:64px 16px;text-align:center">플토의 쇼핑몰 상세 양식이 보이는 자리</div>'
const shadow=host.attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
container.className="rounded-lg bg-background shadow-elev-3"
const portal=document.createElement("div")
shadow.append(style,container,portal)

const names=["사무용품 : 복사용지(A4)","사무용품 : 필기구>볼펜","디지털 : 주변기기>마우스","디지털 : 주변기기>아주 길어서 두 줄로 보이는 예시 카테고리 템플릿 이름","생활 : 수납>정리함"]
const all=Array.from({length:scenario==="notemplate"?0:40},(_,i)=>({id:900001+i,name:names[i%names.length]+(i<names.length?"":" "+(i+1))}))
const MALLS=[["가상스토어","demo_store"],["예시마켓","sample-market@example.com"],["견본몰","demo2"],["시험쇼핑","test_shop"],["가상24","demo24"],["예시온","demo_on"],["견본플러스","plus01"],["모의마트","mart"]]
const shop=([name,account],i,extra={})=>({key:name,name,account,category:"생활용품 > 문구 > 예시 "+(i+1),status:"saved",pinned:false,candidates:[],chosen:-1,searchable:true,...extra})
const words=["디지털 > 주변기기 > 마우스","디지털 > 게임 > 게이밍 마우스","사무기기 > 입력장치 > 무선 마우스","완구 > 동물 > 쥐 모형"]
const found=(m,i)=>i===2?shop(m,i,{category:"",status:"none"}):i===4?shop(m,i,{category:"",status:"none",searchable:false})
  :shop(m,i,{category:words[0],status:i===1?"check":"pending",candidates:i===3?Array.from({length:240},(_,n)=>words[n%4]+" "+(n+1)):words,chosen:0})
const none=scenario==="empty"||scenario==="notes"||scenario==="notemplate"
const searched=["search","candidates","searching"].includes(scenario)
let view={
  products:3,templates:{all,recently:all.slice(0,3),bookmark:[]},
  selected:none?null:scenario==="new"?"new":900003,
  shops:scenario==="noshop"?[]:MALLS.map((m,i)=>scenario==="new"?shop(m,i,{category:"",status:"none"}):searched?found(m,i):shop(m,i,{pinned:i===1,...(["pending","saving","applying"].includes(scenario)&&i<2?{status:"pending"}:{})})),
  saveCount:searched?5:["pending","saving","applying"].includes(scenario)?2:0,ready:!none&&!searched&&scenario!=="new",searched:searched?"마우스":"",
  open:scenario==="detail"?1:null,opening:scenario==="opening"?1:null,
  busy:{loading:"template",searching:"search",saving:"save",applying:"apply"}[scenario]??null,
}
const listeners=new Set()
const set=next=>{view={...view,...next};listeners.forEach(l=>l())}
const recount=shops=>({shops,saveCount:shops.filter(s=>s.status==="pending").length,ready:shops.every(s=>s.status==="saved"||s.status==="pending")})
// 플토 요청과 저장은 가상으로만 처리한다.
const source={
  subscribe:l=>{listeners.add(l);return()=>listeners.delete(l)},
  view:()=>view,
  select:t=>set({selected:t.id,open:null,searched:"",...recount(MALLS.map((m,i)=>shop(m,i)))}),
  create:()=>set({selected:"new",open:null,searched:"",...recount(MALLS.map((m,i)=>shop(m,i,{category:"",status:"none"})))}),
  search:word=>set({searched:word,...recount(MALLS.map(found))}),
  choose:(at,c)=>set(recount(view.shops.map((s,i)=>i!==at?s:c===null?{...s,category:"",status:"none",chosen:-1}:{...s,category:s.candidates[c],status:"pending",chosen:c}))),
  toggle:i=>set({open:view.open===i?null:i}),
  save:()=>set({saveCount:0,ready:true,selected:view.selected==="new"?900001:view.selected,shops:view.shops.map(s=>({...s,status:"saved"}))}),
  apply:()=>show("예시 상품에 설정했습니다."),
  close:()=>show("창을 닫았습니다."),
}
const root=createRoot(container)
function show(text) {root.render(<p className="p-5 text-body">{text}</p>)}
root.render(<PortalContainerContext.Provider value={portal}><CategoryTemplateDialog source={source}/></PortalContainerContext.Provider>)
parent.postMessage({type:"preview-size",height:800},"*")
const target={candidates:'[aria-label="시험쇼핑 test_shop 카테고리 후보"]',notes:"[aria-controls=category-notes]"}[scenario]
if(target) {
  const observer=new MutationObserver(press)
  function press() {
    const button=container.querySelector(target)
    if(!button) return
    observer.disconnect()
    setTimeout(()=>button.click(),100)
  }
  observer.observe(container,{childList:true,subtree:true})
  press()
}
