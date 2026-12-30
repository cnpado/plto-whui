import {createRoot} from "react-dom/client"
import {type} from "./preview-input"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {CategoryTemplateDialog} from "@/ui/CategoryTemplateDialog"
import {CategoryTemplateScreen} from "@/ui/CategoryTemplateScreen"

const hash=location.hash.slice(1)
const managing=hash.startsWith("screen-")
const scenario=managing?{"screen-empty":"empty","screen-selected":"selected","screen-search":"search","screen-missing":"filter-none","screen-new":"new","screen-loading":"loading","screen-none":"notemplate"}[hash]:hash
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
const searched=["search","candidates","candidate-search","searching","search-edited","search-cleared","filter-check","filter-none","checked"].includes(scenario)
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
  search:word=>{
    const shops=MALLS.map((m,i)=>{
      const item=found(m,i)
      if(word==="마우스"||!item.candidates.length) return item
      const candidates=["사무용품 > "+word,"생활용품 > "+word]
      return {...item,category:candidates[0],candidates}
    })
    set({searched:word,...recount(shops)})
  },
  choose:(at,c)=>set(recount(view.shops.map((s,i)=>i!==at?s:c===null?{...s,category:"",status:"none",chosen:-1}:{...s,category:s.candidates[c],status:"pending",chosen:c}))),
  toggle:i=>set({open:view.open===i?null:i}),
  save:()=>set({saveCount:0,ready:true,selected:view.selected==="new"?900001:view.selected,shops:view.shops.map(s=>({...s,status:"saved"}))}),
  apply:()=>show("예시 상품에 설정했습니다."),
  close:()=>show("창을 닫았습니다."),
}
const root=createRoot(container)
function show(text) {root.render(<p className="p-5 text-body">{text}</p>)}
// 관리 화면 시안: 같은 예시 데이터에 분류 묶음과 즐겨찾기를 더한다.
const groups=["사무용품","디지털","생활"]
if(managing) {
  container.style.height="720px"
  const list=all.slice(0,12).map((t,i)=>({id:t.id,name:t.name.split(" : ")[1],group:t.name.split(" : ")[0],starred:i===1||i===2}))
  set({list,groups,standardCode:"",listState:scenario==="loading"?"loading":"ready"})
}
const screen={...source,
  select:t=>source.select(t),
  star:id=>set({list:view.list.map(t=>t.id===id?{...t,starred:!t.starred}:t)}),
  pin:i=>set({shops:view.shops.map((s,n)=>n===i?{...s,pinned:!s.pinned}:s)}),
  rename:name=>set({list:view.list.map(t=>t.id===view.selected?{...t,name}:t)}),
  move:group=>set({list:view.list.map(t=>t.id===view.selected?{...t,group}:t)}),
  applyProducts:()=>{},history:()=>{},remove:()=>{},hidden:()=>{},
}
root.render(<PortalContainerContext.Provider value={portal}>{managing?<CategoryTemplateScreen source={screen}/>:<CategoryTemplateDialog source={source}/>}</PortalContainerContext.Provider>)
parent.postMessage({type:"preview-size",height:800},"*")
const target={"candidate-search":'[aria-label="시험쇼핑 test_shop 카테고리 후보"]',candidates:'[aria-label="시험쇼핑 test_shop 카테고리 후보"]',notes:"[aria-controls=category-notes]"}[scenario]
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

if(scenario==="candidate-search"||scenario==="list-return"||scenario==="list-folded"){
  const next=()=>new Promise(requestAnimationFrame)
  void (async()=>{
    if(scenario==="candidate-search"){
      const find=()=>shadow.querySelector('input[aria-label="후보에서 찾기"]')
      for(let n=0;n<120&&!find();n++) await next()
      type(find(),"무선 마우스")
      return
    }
    await next()
    const panel=container.querySelector('aside')
    ;[...panel.querySelectorAll("button")].find(b=>b.textContent==="최근 사용").click()
    type(panel.querySelector('input[aria-label="템플릿 찾기"]'),"마우스")
    await next()
    panel.querySelector('[aria-label="템플릿 목록 접기"]').click()
    await next()
    if(scenario==="list-return") container.querySelector('[aria-label="템플릿 목록 펼치기"]').click()
  })()
}

if(["filter-check","filter-none","checked"].includes(scenario)){
  const next=()=>new Promise(requestAnimationFrame)
  const find=selector=>shadow.querySelector(selector)
  const waitFor=async read=>{
    for(let n=0;n<150;n++){
      const el=read()
      if(el) return el
      await next()
    }
    throw Error("쇼핑몰 필터 예시를 열 수 없습니다.")
  }
  void (async()=>{
    const group=await waitFor(()=>find('[aria-label="쇼핑몰 상태"]'))
    const label=scenario==="filter-none"?"카테고리 없음":"확인 필요"
    const chip=[...group.querySelectorAll("button")].find(b=>b.textContent.startsWith(label))
    chip.click()
    if(scenario==="checked"){
      await next()
      const trigger=await waitFor(()=>find('[data-shop="1"] [aria-label$="카테고리 후보"]'))
      trigger.click()
      const row=await waitFor(()=>find('[data-slot=popover-content] [data-row][aria-pressed="false"]'))
      row.click()
    }
  })()
}

if(scenario==="search-edited"||scenario==="search-cleared"){
  const find=()=>container.querySelector('input[aria-label="쇼핑몰 카테고리 검색"]')
  void (async()=>{
    for(let n=0;n<120&&!find();n++) await new Promise(requestAnimationFrame)
    const field=find()
    if(scenario==="search-cleared") field.parentElement.querySelector("button").click()
    else type(field,"복사용지")
  })()
}
