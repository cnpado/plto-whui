import {createRoot} from "react-dom/client"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {PriceAdjustDialog} from "@/ui/PriceAdjustDialog"

const state=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,container,portal)

// 상품, 계정, 분류는 모두 지어낸 것이다.
const names=["무선 마우스 M100 블랙","기계식 키보드 K87 저소음 적축","레이저 토너 T-410 대용량 검정","USB 허브 7포트 전원형"]
const prices=[27900,84000,63500,31200]
const shops=[["A001","옥션","demo-first"],["A001","옥션","demo-second"],["A006","지마켓","demo-first"],["A006","지마켓","demo-second"],["A112","11번가","demo-shop"],["A077","스마트스토어","demo-store"]]
const products=names.flatMap((name,i)=>shops.map(([shopCode,shop,account],j)=>{
  const id=String(1000+i*10+j)
  const base=prices[i]
  return {id,product:i+1,title:name,masterCode:"PLTO-"+(i+1),category:[2,3,5,1][i],name,code:"DEMO"+id,shopCode,shop,account,status:i===3&&j<2?"판매중지":i===2&&j===2?"수정대기":"판매중",
    price:state==="lower"?(shopCode==="A006"?Math.floor(base/0.93/10):Math.ceil(base/0.93/10))*10:base,entity:{}}
}))
const categories=[[1,null,"입력장치"],[2,1,"마우스"],[3,1,"키보드"],[4,null,"소모품"],[5,4,"토너"]].map(([id,parent,name])=>({id,parent,name}))
const preset=state==="preset"
const never=()=>new Promise(()=>{})
const load=async()=>products.filter(p=>p.product<3)
// 전체에서는 두 상품씩 이어 받고, 분류에서는 하위까지 모두 받는다.
const find=async({word,categories:ids,start})=>{
  if(state==="loading") return never()
  if(state==="failed") throw Error("상품 조회에 실패했습니다. 다시 시도해 주세요.")
  const matched=products.filter(p=>(!word||[p.title,p.masterCode,p.code].some(v=>v.includes(word)))&&(!ids.length||ids.includes(p.category))
    &&(state!=="noshop"||!["A001","A006"].includes(p.shopCode)))
  const all=[...new Set(matched.map(p=>p.product))],next=!ids.length&&start+2<all.length?start+2:null
  const page=ids.length?all:all.slice(start,start+2)
  return {products:matched.filter(p=>page.includes(p.product)),total:all.length,next}
}
const save=async(items,{signal,onProgress})=>{
  const ids=items.map(i=>i.product.id)
  if(state==="saving"||state==="stopping"){onProgress(3);return never()}
  if(state==="partial") return {verified:new Set(ids.slice(0,-2)),issues:["지마켓 · demo-second (1023) · 편집 후 상품 정보가 변경되었습니다.","지마켓 · demo-second (1013) · 저장 후 값이 확인되지 않았습니다."]}
  for(let i=1;i<=ids.length&&!signal.aborted;i++){await new Promise(r=>setTimeout(r,state==="saved"?0:200));onProgress(i)}
  return {verified:new Set(ids),issues:[]}
}
createRoot(container).render(<PortalContainerContext.Provider value={portal}>
  <PriceAdjustDialog selection={preset?{masters:[1,2],items:[]}:{masters:[],items:[]}} categories={categories}
    category={state==="category"?1:null} load={load} find={find} save={save} onClose={()=>{}}/>
</PortalContainerContext.Provider>)

// 고르기, 검색, 할인율 입력과 저장은 실제 입력칸과 버튼으로 만든다.
const rate={picked:"7",category:"12.5",chosen:"7",preset:"7",raise:"7",lower:"7",warning:"40",invalid:"120",saving:"7",stopping:"7",saved:"7",partial:"7"}[state]
const word={search:"키보드",empty:"없는 상품"}[state]
const later=(find,act)=>{const el=find();if(el) act(el);else requestAnimationFrame(()=>later(find,act))}
const button=text=>[...shadow.querySelectorAll("button")].find(b=>!b.disabled&&b.textContent.includes(text))
const type=(field,text)=>{
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,text)
  field.dispatchEvent(new Event("input",{bubbles:true,composed:true}))
}
if(word) later(()=>shadow.querySelector("input[type=search]"),field=>type(field,word))
if(state==="none") later(()=>button("고른 상품"),tab=>tab.click())
if(rate) later(()=>shadow.querySelector("tbody tr"),()=>{
  if(state==="lower") button("인하").click()
  type(shadow.querySelector("input[inputmode=decimal]"),rate)
  if(!preset) shadow.querySelector(state==="picked"?"tbody [role=checkbox]":"thead [role=checkbox]").click()
  if(state==="chosen") button("고른 상품").click()
  if(["saving","stopping","saved","partial"].includes(state)) later(()=>button("가격 저장"),save=>{
    save.click()
    if(state==="stopping") later(()=>button("멈추기"),stop=>stop.click())
  })
})
parent.postMessage({type:"preview-size",height:824},"*")
