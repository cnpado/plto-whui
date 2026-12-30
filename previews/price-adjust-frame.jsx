import {type} from "./preview-input"
import {createRoot} from "react-dom/client"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {NoticeProvider} from "@/components/ui/notice"
import {PriceAdjustDialog} from "@/ui/PriceAdjustDialog"
import {RestoreNotice} from "@/ui/RestoreNotice"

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
const extra=state==="shops"?["위메프","티몬","쿠팡","인터파크","롯데온","신세계몰","오늘의집","카카오","테무","알리","지에스샵","홈앤쇼핑"].map((name,i)=>["B"+i,name,"demo-shop-"+i]):[]
const shops=[["A001","옥션","demo-first"],["A001","옥션","demo-second"],["A006","지마켓","demo-first"],["A006","지마켓","demo-second"],["A112","11번가","demo-shop"],["A077","스마트스토어","demo-store"],...extra]
const shownShops=state==="allzero"?shops.filter(([code])=>code==="A001"):shops
const products=names.flatMap((name,i)=>shownShops.map(([shopCode,shop,account],j)=>{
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
  if(state==="loading"||(state==="search-wait"&&word)) return never()
  if(state==="failed") throw Error("상품 조회에 실패했습니다. 다시 시도해 주세요.")
  const matched=products.filter(p=>(!word||[p.title,p.masterCode,p.code].some(v=>v.includes(word)))&&(!ids.length||ids.includes(p.category))
    &&(state!=="noshop"||!["A001","A006"].includes(p.shopCode)))
  const all=[...new Set(matched.map(p=>p.product))],next=!ids.length&&start+2<all.length?start+2:null
  const page=ids.length?all:all.slice(start,start+2)
  return {products:matched.filter(p=>page.includes(p.product)),total:all.length,next}
}
const save=async(items,plan,{signal,onProgress})=>{
  const ids=items.map(i=>i.product.id)
  if(state==="saving"||state==="stopping"){onProgress(3);return never()}
  if(state==="partial") return {verified:new Set(ids.slice(0,-2)),issues:["지마켓 · demo-second (1023) · 편집 후 상품 정보가 변경되었습니다.","지마켓 · demo-second (1013) · 저장 후 값이 확인되지 않았습니다."]}
  for(let i=1;i<=ids.length&&!signal.aborted;i++){await new Promise(r=>setTimeout(r,state==="saved"?0:200));onProgress(i)}
  if(!signal.aborted) book.add(items,plan)
  return {verified:new Set(ids),issues:[]}
}

// 기록과 원복도 이 안에서만 움직인다. 서버와 플토에는 연결하지 않는다.
const DAY=86400000,now=Date.now(),midnight=n=>new Date(now+n*DAY).setHours(0,0,0,0)
const raised=base=>Math.ceil(base/0.93/10)*10
const itemsOf=(list,state)=>products.filter(p=>list.includes(p.product)&&["A001","A006"].includes(p.shopCode)).map(p=>({...p,state,before:p.price,after:raised(p.price)}))
const count=items=>items.reduce((n,i)=>({...n,[i.state]:(n[i.state]??0)+1}),{})
const log=(...kinds)=>kinds.map(([kind,ago,more])=>({kind,at:now-ago*DAY,by:"김민지",...more}))
const made=(id,items,more)=>({id,version:1,at:now-3*DAY,by:"김민지",direction:"raise",rate:700,due:null,state:"active",busy:false,title:items[0].title,shops:["옥션","지마켓"],
  log:log(["create",3,{due:more?.due??null}],["apply",3,{counts:{changed:items.length}}]),...more,items})
const book=(()=>{
  let runs=[],reads=0,checks=0
  if(["runs","ask","restoring","moved","held","transfer","runsstale","pricefailed"].includes(state)) runs=[
    made("r1",itemsOf([1,2],"changed"),{due:midnight(6)}),made("r2",itemsOf([3],"changed"),{direction:"raise",rate:1250,by:"박서준",at:now-DAY}),
  ]
  if(state==="transfer") runs.unshift(made("r0",itemsOf([4],"restored"),{state:"done",transfer:true,ended:now,due:midnight(0),log:log(["create",3,{due:midnight(0)}],["apply",3,{counts:{changed:4}}],["restore",0,{auto:true,by:"이도윤",counts:{restored:4}}])}))
  if(state==="runerror") runs=[made("r1",itemsOf([1,2],"changed").map((i,n)=>n<6?{...i,state:"restored"}:i),{due:midnight(0),error:"지마켓 · demo-second (1013) · 플레이오토에서 저장 성공을 확인하지 못했습니다. 이후 전송을 중단했습니다.",
    log:log(["create",3,{due:midnight(0)}],["apply",3,{counts:{changed:8}}],["restore",0,{auto:true,by:"이도윤",counts:{restored:6,changed:2},error:"플레이오토에서 저장 성공을 확인하지 못했습니다."}])})]
  if(state==="stuck") runs=[made("r1",itemsOf([1,2],"waiting"),{state:"applying",log:log(["create",0,{due:null}])})]
  if(state==="history") runs=[
    made("h1",itemsOf([1,2],"restored").map((i,n)=>n?i:{...i,state:"kept",last:29000}),{state:"done",ended:now-DAY,log:log(["create",9,{due:midnight(-1)}],["apply",9,{counts:{changed:8}}],["due",5,{due:midnight(-2)}],["restore",1,{auto:true,by:"이도윤",counts:{restored:7,kept:1}}],["sent",1])}),
    made("h2",itemsOf([3],"changed"),{state:"done",ended:now-2*DAY,log:log(["create",12,{due:null}],["apply",12,{counts:{changed:4}}],["close",2])})]
  const shape=({items,...r})=>({...r,counts:count(items)})
  const get=id=>runs.find(r=>r.id===id)
  const put=(id,change,kind,more)=>{const old=get(id);runs=runs.map(r=>r.id===id?{...r,...change,version:r.version+1,log:[...r.log,{at:Date.now(),by:"나",kind,...more}]}:r);return shape(get(old.id))}
  return {
    list:async()=>{
      reads++
      if(state==="runsfailed" || (["runsstale","runsstaleempty"].includes(state) && reads>1)) throw Error("가격 조정 기록을 불러오지 못했습니다. 연결 상태를 확인하세요.")
      return runs.map(shape)
    },
    items:async id=>({run:shape(get(id)),items:get(id).items}),
    held:async()=>state==="heldfailed"?Promise.reject(Error("조정 중인 상품 확인 실패")):runs.filter(r=>r.state!=="done").flatMap(r=>r.items.filter(i=>i.state==="changed"||i.state==="waiting").map(i=>({id:i.id,due:r.due}))),
    current:async items=>state==="pricefailed" && !checks++?Promise.reject(Error("현재 가격 확인 실패")):items.map((i,n)=>({...i,status:i.state==="kept"?"판매중":n%3?"판매중":"수정대기",price:state==="stuck"?(n<3?i.after:i.before):i.state==="kept"?i.last:i.state==="restored"?i.before:state==="moved"&&n<2?i.after+500:i.after})),
    restore:async(id,{onProgress})=>{if(state==="restoring"){onProgress(3);return never()}
      const items=get(id).items.map(i=>({...i,state:i.state==="changed"||i.state==="waiting"?"restored":i.state}))
      for(let i=1;i<=items.length;i++){await new Promise(r=>setTimeout(r,120));onProgress(i)}
      return {run:put(id,{items,state:"done",transfer:true,ended:Date.now(),error:undefined},"restore",{counts:count(items)}),issues:[]}},
    setDue:async(run,due)=>put(run.id,{due},"due",{due}),
    close:async run=>put(run.id,{state:"done",ended:Date.now()},"close"),
    sent:async run=>put(run.id,{transfer:false},"sent"),
    add:(items,plan)=>{const list=items.map(({product:p,price})=>({...p,state:"changed",before:p.price,after:price}))
      runs=[made("n"+runs.length,list,{...plan,at:Date.now(),by:"나",shops:[...new Set(list.map(i=>i.shop))],log:[{kind:"create",at:Date.now(),by:"나",due:plan.due},{kind:"apply",at:Date.now(),by:"나",counts:{changed:list.length}}]}),...runs]},
  }
})()
const startTab=["runs","ask","restoring","transfer","runerror","stuck","moved","noruns","runsstale","runsstaleempty","pricefailed"].includes(state)?"active":["history","runsfailed"].includes(state)?"done":"new"
createRoot(container).render(<PortalContainerContext.Provider value={portal}>
  {state.startsWith("notice")?<NoticeProvider><RestoreNotice restored={state==="notice"?12:9} left={state==="notice"?0:3} onClose={()=>{}}/></NoticeProvider>:<PriceAdjustDialog selection={preset?{masters:[1,2],items:[]}:{masters:[],items:[]}} categories={categories}
    category={state==="category"?1:null} load={load} find={find} save={save} book={state==="noserver"?null:book} start={startTab} onClose={()=>{}}/>}
</PortalContainerContext.Provider>)

// 고르기, 검색, 할인율 입력과 저장은 실제 입력칸과 버튼으로 만든다.
const rate={picked:"7",outside:"7","outside-zero":"99.99",category:"12.5",chosen:"7",preset:"7",raise:"7",lower:"7",zero:"99.99",allzero:"99.99",unchanged:"0.01",warning:"40",invalid:"120",saving:"7",stopping:"7",saved:"7",partial:"7",date:"7",dated:"7",shops:"7",held:"7",noserver:"7",leave:"7",heldfailed:"7"}[state]
const word={search:"키보드","search-wait":"키보드",empty:"없는 상품"}[state]
const later=(find,act)=>{const el=find();if(el) act(el);else requestAnimationFrame(()=>later(find,act))}
const button=text=>[...shadow.querySelectorAll("button")].find(b=>!b.disabled&&b.textContent.includes(text))
if(word) later(()=>shadow.querySelector('input[aria-label="상품 찾기"]'),field=>type(field,word))
if(["runsstale","runsstaleempty"].includes(state)) later(()=>button("기록 새로고침"),b=>b.click())
if(state==="none") later(()=>button("고른 상품"),tab=>tab.click())
if(rate) later(()=>shadow.querySelector("tbody [role=checkbox]"),()=>{
  if(state==="leave") requestAnimationFrame(()=>button("취소").click())
  if(["lower","zero","allzero","outside-zero"].includes(state)) button("인하").click()
  type(shadow.querySelector("input[inputmode=decimal]"),rate)
  if(!preset) shadow.querySelector(state==="picked"?"tbody [role=checkbox]":"thead [role=checkbox]").click()
  if(state==="outside"||state==="outside-zero") type(shadow.querySelector('input[aria-label="상품 찾기"]'),"키보드")
  if(state==="chosen") button("고른 상품").click()
  if(["saving","stopping","saved","partial"].includes(state)) later(()=>button("가격 저장"),save=>{
    save.click()
    if(state==="stopping") later(()=>button("멈추기"),stop=>stop.click())
  })
})
const text=(label)=>[...shadow.querySelectorAll("button")].find(b=>!b.disabled&&b.textContent.trim()===label)
if(["date","dated"].includes(state)) later(()=>text("날짜에 자동 원복"),mode=>{
  mode.click()
  later(()=>shadow.querySelector("[aria-label=원복일]"),field=>{
    field.click()
    if(state==="dated") later(()=>[...shadow.querySelectorAll("[role=grid] button")].filter(b=>!b.disabled)[2],day=>day.click())
  })
})
if(["ask","restoring"].includes(state)) later(()=>text("지금 원복"),go=>{
  go.click()
  if(state==="restoring") later(()=>[...shadow.querySelectorAll("button")].find(b=>/^\d+개 원복$/.test(b.textContent)),ok=>ok.click())
})
parent.postMessage({type:"preview-size",height:state.startsWith("notice")?200:824},"*")
