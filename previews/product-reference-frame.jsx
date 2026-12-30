import {useRef,useState} from "react"
import {createRoot} from "react-dom/client"
import {ImagePlus,Loader2,PanelRightOpen} from "@/components/icons"
import {Alert} from "@/components/ui/alert"
import {Button} from "@/components/ui/button"
import {Input,Textarea} from "@/components/ui/input"
import {SimpleSelect} from "@/components/ui/select"
import {ToggleGroup,ToggleGroupItem} from "@/components/ui/toggle-group"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {DialogFrame} from "@/ui/DialogFrame"
import {DialogTitle} from "@/ui/DialogTitle"
import {LeaveDialog} from "@/ui/LeaveDialog"
import {ProductReference} from "@/ui/ProductReference"

const state=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
// 창 틀과 예시 양식의 배치. 실제 화면에서는 플토 양식이 이 자리에 들어간다.
style.textContent=document.querySelector("#production").textContent+`
dialog:has(.register){width:min(1040px,calc(100vw - 32px));height:calc(100vh - 48px)}
dialog:has(.register[data-open]){width:min(1440px,calc(100vw - 32px))}
dialog>.register{display:grid;height:calc(100vh - 48px);grid-template:auto minmax(0,1fr) auto / minmax(0,1fr)}
dialog>.register[data-open]{grid-template-columns:minmax(0,1fr) 400px}
.register>.head,.register>.foot{grid-column:1 / -1}
.register .form{container-type:inline-size}
.register .rows{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 32px}
.register .line{display:grid;grid-template-columns:128px minmax(0,1fr);column-gap:12px}
.register .wide{grid-column:1 / -1}
.register .slots{display:grid;grid-template-columns:repeat(auto-fill,minmax(144px,1fr));gap:12px}
.register .slot{aspect-ratio:1;display:grid;place-items:center}
@container (max-width:640px){.register .rows{grid-template-columns:minmax(0,1fr)}}
@media (max-width:960px){dialog>.register[data-open]{grid-template-columns:minmax(0,1fr) 320px}}
`
const container=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,container,portal)

// 상품, 브랜드, 계정은 모두 지어낸 것이다.
const svg=(body,w=240,h=240)=>"data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`)
const mouse=(back,body,turn=0)=>svg(`<rect width="240" height="240" fill="${back}"/><g transform="rotate(${turn} 120 120)"><rect x="76" y="44" width="88" height="152" rx="44" fill="${body}"/><path d="M120 44v60M76 104h88" stroke="${back}" stroke-width="4"/><rect x="114" y="64" width="12" height="28" rx="6" fill="${back}"/></g>`)
const images=[mouse("#e9edf1","#2f3b46"),mouse("#e9edf1","#2f3b46",35),mouse("#dfe5df","#4c6654",-20),mouse("#ece6df","#7a6250",90)]
const text=(y,size,value,fill="#26313b")=>`<text x="40" y="${y}" font-size="${size}" font-family="sans-serif" font-weight="600" fill="${fill}">${value}</text>`
const detail=[
  svg(`<rect width="640" height="400" fill="#2f3b46"/>${text(180,44,"소리 없이 누르는 마우스","#fff")}${text(230,24,"예시브랜드 M100","#c9d3dc")}`,640,400),
  svg(`<rect width="640" height="360" fill="#fff"/>${text(80,30,"이런 점이 좋습니다")}${text(150,22,"1. 저소음 스위치")}${text(200,22,"2. 한 번 충전으로 60일")}${text(250,22,"3. 손목이 편한 높이")}`,640,360),
  svg(`<rect width="640" height="320" fill="#f1f3f5"/>${text(80,30,"제품 사양")}${text(150,22,"크기 110 × 62 × 38mm")}${text(200,22,"무게 82g · 색상 블랙")}`,640,320),
]
const names=["예시브랜드 M100 무선 마우스 저소음 블랙","예시브랜드 M100 무선 마우스 저소음 화이트","예시브랜드 M200 블루투스 마우스 충전식 블랙","예시브랜드 K87 기계식 키보드 저소음 적축","예시브랜드 P10 마우스패드 대형 블랙"]
const SHOPS="가상스토어, 예시마켓"
const steps=[["category","카테고리"],["info","기본정보"],["image","이미지"],["detail","상세설명"],["shop","쇼핑몰"]]
// [이름, 단계, 참고 값, 옵션]. 참고 값이 없으면 참고 상품에서도 비워 둔 항목이다.
const form={
  shops:["등록 쇼핑몰","category",SHOPS,{wide:true,must:true,choices:["가상스토어"]}],
  cate1:["가상스토어","category","디지털 > 주변기기 > 마우스",{wide:true,must:true}],cate2:["예시마켓","category","컴퓨터 > 입력장치 > 무선마우스",{wide:true,must:true}],
  name:["상품명","info","",{wide:true,must:true}],code:["판매자관리코드","info","DEMO-M100-BK",{fixed:true}],barcode:["바코드","info","0000000000017",{fixed:true}],
  keyword:["키워드","info","무선마우스, 저소음, 사무용",{wide:true}],
  price:["판매가","info","29,000",{must:true,unit:"원"}],market:["시중가","info","35,000",{unit:"원"}],cost:["원가","info","18,000",{unit:"원"}],qty:["판매수량","info","999",{must:true,unit:"개"}],
  brand:["브랜드","info","예시브랜드"],maker:["제조사","info","예시제조"],model:["모델명","info","M100"],
  origin:["원산지","info","해외 > 아시아 > 중국",{must:true,choices:["국산","해외 > 아시아 > 베트남"]}],
  tax:["과세여부","info","과세",{must:true,choices:["면세"]}],ship:["배송비 종류","info","선결제",{must:true,choices:["무료","착불"]}],fee:["배송비","info","3,000",{unit:"원"}],
  notice:["상품정보제공고시","info","소형전자(예시)",{must:true,choices:["기타 재화"]}],cert:["인증정보","info","상세설명 내 등록",{choices:["인증대상 아님"]}],
  hs:["HS코드","info",""],gift:["사은품","info",""],sku:["SKU상품 매칭","info","옵션 없음 · DEMO-SKU-01",{wide:true,fixed:true}],
  temp1:["가상스토어 템플릿","shop","예시 선결제 3,000원",{wide:true,must:true}],temp2:["예시마켓 템플릿","shop","예시마켓 기본 배송",{wide:true,must:true}],
}
const fields=Object.entries(form).filter(([id,[,,value]])=>id!=="name"&&value).map(([id,[label,step,value,more]])=>({id,label,step,value,fixed:more?.fixed}))
const items=[
  {id:"1",name:names[0],shop:"가상스토어",code:"DEMO-M100-BK",image:images[0]},
  {id:"2",name:names[2],shop:"예시마켓",code:"DEMO-M200-BK",image:images[1]},
  {id:"3",name:names[3],shop:"가상스토어",code:"DEMO-K87-RD",image:images[2]},
  {id:"4",name:names[4],shop:"예시마켓",code:"DEMO-P10-BK",image:images[3]},
]
const reference=id=>{const item=items.find(v=>v.id===id);return {...item,brand:"예시브랜드",fields,images,detail,names:[item.name,...names.filter(n=>n!==item.name)]}}

const ready={shops:SHOPS,cate1:form.cate1[2],cate2:form.cate2[2]}
const some={...ready,name:"예시브랜드 M300 무선 마우스 저소음 그레이",price:"32,000",brand:"예시브랜드",qty:"999"}
const all={...some,...Object.fromEntries(fields.filter(f=>f.step==="info"&&!f.fixed&&!some[f.id]).map(f=>[f.id,f.value]))}
const setup={
  start:{},find:{none:true},category:{},info:{step:"info",values:ready},some:{step:"info",values:some},
  filled:{step:"info",values:all,undo:some,message:"빈 항목 11개를 넣었습니다."},
  image:{step:"image",values:all},detail:{step:"detail",values:all},shop:{step:"shop",values:all},
  loading:{none:true},failed:{none:true},folded:{step:"info",values:some,folded:true},
  invalid:{step:"info",values:some,tried:true},busy:{step:"shop",values:{...all,temp1:form.temp1[2],temp2:form.temp2[2]},busy:true},leave:{step:"info",values:some,leaving:true},
}[state]

function App(){
  const [step,go]=useState(setup.step??"category"),[values,set]=useState(setup.values??{})
  const [picked,pick]=useState(setup.none?null:"1"),[open,fold]=useState(!setup.folded)
  const [last,remember]=useState(setup.message?{values:setup.undo,message:setup.message}:null)
  const [tried,tryIt]=useState(!!setup.tried),[busy,work]=useState(!!setup.busy),[leaving,leave]=useState(!!setup.leaving),[ended,end]=useState("")
  const [failed,fail]=useState(state==="failed"),body=useRef(null)
  if(ended) return <div className="flex items-center gap-3 p-4 text-table"><span>{ended}</span><Button variant="outline" onClick={()=>end("")}>다시 열기</Button></div>
  const locked=!values.shops||!values.cate1||!values.cate2
  const missing=Object.keys(form).filter(id=>form[id][3]?.must&&!values[id])
  const change=(id,value)=>{set({...values,[id]:value});remember(null)}
  const jump=id=>{
    go(form[id][1])
    setTimeout(()=>{const el=body.current.querySelector(`[data-field=${id}]`);el?.scrollIntoView({block:"center"});el?.querySelector("input,button")?.focus()})
  }
  const submit=()=>{
    if(missing.length){tryIt(true);jump(missing[0]);return}
    work(true)
    setTimeout(()=>{work(false);end("예시 등록을 마쳤습니다. 실제로 등록한 상품은 없습니다.")},1000)
  }
  const control=id=>{
    const [label,,sample,more={}]=form[id],value=values[id]??"",bad=tried&&more.must&&!value
    return <div key={id} data-field={id} className={"line"+(more.wide?" wide":"")}>
      <label htmlFor={id} className="flex min-h-8 items-center gap-1 font-medium">{label}{more.must&&<span role="img" aria-label="필수" className="size-1 rounded-full bg-destructive"/>}</label>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {more.choices?<SimpleSelect aria-label={label} className="w-full" value={value} onChange={v=>change(id,v)} options={[{label:"선택",value:""},...[sample,...more.choices].map(v=>({label:v,value:v}))]}/>
            :<Input id={id} value={value} aria-invalid={bad||undefined} onChange={e=>change(id,e.target.value)}/>}
          {more.unit&&<span className="shrink-0 text-muted-foreground">{more.unit}</span>}
        </div>
        {bad&&<p className="mt-1 text-label text-danger-fg">{label} 항목을 입력해 주세요.</p>}
      </div>
    </div>
  }
  const close=()=>Object.values(values).some(Boolean)?leave(true):end("창을 닫았습니다.")
  return <DialogFrame label="쇼핑몰 상품 등록" onClose={busy?undefined:close}>
    <div className="register" data-open={open?"":undefined}>
      <div className="head border-b border-table-line">
        <DialogTitle title="쇼핑몰 상품 등록" disabled={busy} onClose={close}/>
        <div className="flex items-center pr-3 pl-2">
          <ToggleGroup type="single" variant="line" aria-label="등록 단계" className="min-w-0 flex-1" value={step} onValueChange={v=>v&&go(v)}>
            {steps.map(([id,label])=><ToggleGroupItem key={id} value={id} disabled={locked&&id!=="category"}>{label}</ToggleGroupItem>)}
          </ToggleGroup>
          {!open&&<Button variant="outline" size="sm" onClick={()=>fold(true)}><PanelRightOpen/>참고 상품</Button>}
        </div>
      </div>
      <div ref={body} className="form min-h-0 overflow-y-auto p-5">
        {step==="image"?<div className="slots">{Array.from({length:6},(_,i)=><button key={i} type="button" aria-label={i?`추가 이미지 ${i} 올리기`:"대표 이미지 올리기"} className="slot rounded-md bg-field text-muted-foreground hover:bg-field-hover"><ImagePlus className="size-5"/></button>)}</div>
          :step==="detail"?<Textarea aria-label="상세설명" className="h-full" placeholder="플토의 상세설명 편집기가 들어갈 자리"/>
          :<div className="rows">{Object.keys(form).filter(id=>form[id][1]===step).map(control)}</div>}
      </div>
      {open&&<ProductReference reference={picked?reference(picked):null} recent={state==="loading"?[]:items.slice(0,3)}
        search={word=>state==="loading"?null:items.filter(v=>(v.name+v.code).toLowerCase().includes(word.toLowerCase()))}
        failed={failed?()=>fail(false):undefined} step={step} values={values} message={last?.message}
        onPick={id=>{pick(id);remember(null)}} onJump={jump} onCollapse={()=>fold(false)}
        onFill={(next,message)=>{remember({values,message});set({...values,...next})}} onUndo={()=>{set(last.values);remember(null)}}/>}
      <footer className="foot flex flex-col gap-2 border-t border-table-line px-5 py-3">
        {tried&&missing.length>0&&<Alert variant="destructive"><span className="col-start-2">필수 항목 {missing.length}개가 비어 있어 등록하지 않았습니다: {missing.map(id=>form[id][0]).join(", ")}</span></Alert>}
        <div className="flex items-center gap-3">
          <Button variant="outline" disabled={busy}>임시저장</Button>
          <p role="status" className="min-w-0 flex-1 truncate text-right text-muted-foreground">{locked?"쇼핑몰과 카테고리를 정하면 다음 단계가 열립니다.":""}</p>
          <Button disabled={locked||busy} onClick={submit}>{busy&&<Loader2 className="motion-safe:animate-spin"/>}등록하기</Button>
        </div>
      </footer>
    </div>
    {leaving&&<LeaveDialog onStay={()=>leave(false)} onLeave={()=>end("등록하지 않고 닫았습니다.")}/>}
  </DialogFrame>
}
createRoot(container).render(<PortalContainerContext.Provider value={portal}><App/></PortalContainerContext.Provider>)
parent.postMessage({type:"preview-size",height:824},"*")
