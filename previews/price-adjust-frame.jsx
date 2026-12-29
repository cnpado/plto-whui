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
  return {id,name,code:"DEMO"+id,shopCode,shop,account,status:i===3&&j<2?"판매중지":i===2&&j===2?"수정대기":"판매중",
    price:state==="lower"?(shopCode==="A006"?Math.floor(base/0.93/10):Math.ceil(base/0.93/10))*10:base,entity:{}}
}))
const categories=[[1,null,"입력장치"],[2,1,"마우스"],[3,1,"키보드"],[4,null,"소모품"],[5,4,"토너"]].map(([id,parent,name])=>({id,parent,name}))
const byCategory=state.startsWith("category")
const never=()=>new Promise(()=>{})
const load=async()=>{
  if(state==="loading") return never()
  if(state==="failed") throw Error("상품 조회에 실패했습니다. 다시 시도해 주세요.")
  if(state==="empty") return []
  return state==="noshop"?products.filter(p=>!["A001","A006"].includes(p.shopCode)):products
}
const save=async(items,{signal,onProgress})=>{
  const ids=items.map(i=>i.product.id)
  if(state==="saving"||state==="stopping"){onProgress(5);return never()}
  if(state==="partial") return {verified:new Set(ids.slice(0,-2)),issues:["지마켓 · demo-second (1023) · 편집 후 상품 정보가 변경되었습니다.","지마켓 · demo-second (1013) · 저장 후 값이 확인되지 않았습니다."]}
  for(let i=1;i<=ids.length&&!signal.aborted;i++){await new Promise(r=>setTimeout(r,state==="saved"?0:200));onProgress(i)}
  return {verified:new Set(ids),issues:[]}
}
createRoot(container).render(<PortalContainerContext.Provider value={portal}>
  <PriceAdjustDialog selection={byCategory?{masters:[],items:[]}:{masters:[1,2,3,4],items:[]}} categories={categories}
    category={state==="category-picked"?1:null} load={load} save={save} onClose={()=>{}}/>
</PortalContainerContext.Provider>)

// 할인율 입력과 저장은 실제 입력칸과 버튼으로 만든다.
const rate={raise:"7",lower:"7","category-picked":"12.5",warning:"40",invalid:"120",saving:"7",stopping:"7",saved:"7",partial:"7"}[state]
const later=(find,act)=>{const el=find();if(el) act(el);else requestAnimationFrame(()=>later(find,act))}
const button=text=>[...shadow.querySelectorAll("button")].find(b=>!b.disabled&&b.textContent.includes(text))
if(rate) later(()=>shadow.querySelector("tbody tr")&&shadow.querySelector("input[inputmode=decimal]"),field=>{
  if(state==="lower") button("인하").click()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,rate)
  field.dispatchEvent(new Event("input",{bubbles:true,composed:true}))
  if(["saving","stopping","saved","partial"].includes(state)) later(()=>button("가격 저장"),save=>{
    save.click()
    if(state==="stopping") later(()=>button("멈추기"),stop=>stop.click())
  })
})
parent.postMessage({type:"preview-size",height:784},"*")
