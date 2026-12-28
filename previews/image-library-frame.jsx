import {createRoot} from "react-dom/client"
import {useState} from "react"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {defaultPurpose} from "@/lib/image-library"
import {createImageUpload} from "@/lib/image-upload"
import {Button} from "@/components/ui/button"
import {ImageLibrary} from "@/ui/ImageLibrary"

const scenario=location.hash.slice(1)
const host=document.querySelector("main")
const shadow=host.attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
container.className="p-3"
const portal=document.createElement("div")
shadow.append(style,container,portal)

// 브랜드, 상품, 사람은 모두 지어낸 이름이다.
const wait=ms=>new Promise(done=>setTimeout(done,ms))
const at=(month,day)=>new Date(2026,month-1,day).getTime()
const draw=(title,lines,w,h,color,ink="#ffffff")=>"data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${color}"/><g font-family="sans-serif" text-anchor="middle" fill="${ink}"><text x="${w/2}" y="${Math.min(h*.45,260)}" font-size="${w/11}" font-weight="700">${title}</text>${lines.map((l,i)=>`<text x="${w/2}" y="${Math.min(h*.45,260)+w/11*(i+1.1)}" font-size="${w/20}" opacity=".85">${l}</text>`).join("")}</g>${h>1200?Array.from({length:5},(_,i)=>`<rect x="${w*.1}" y="${560+i*340}" width="${w*.8}" height="260" rx="16" fill="${ink}" opacity=".18"/>`).join(""):""}</svg>`)
let n=0
const image=(name,purpose,brand,product,w,h,color,extra={},lines=[])=>({id:"i"+ ++n,url:draw(name,lines,w,h,color,extra.ink),name,purpose,brand,product,width:w,height:h,added:at(12,1+n%26),by:["박예시","최가상"][n%2],used:0,...extra})
const pen="가람 저소음 볼펜 0.5mm"
const base=[
  image("배송 안내","shipping","","",860,520,"#334155",{used:128,lastUsed:at(12,28),shared:{version:3,previous:[{version:2,at:at(9,2),by:"박예시"},{version:1,at:at(3,11),by:"최가상"}]}},["평일 오후 2시 이전 주문 당일 출고"]),
  image("교환·반품 안내","shipping","","",860,520,"#475569",{used:121,lastUsed:at(12,27),shared:{version:1,previous:[]}},["받은 날부터 7일 이내"]),
  image("제주·도서산간 추가 배송비","shipping","","",860,420,"#64748b",{used:34,lastUsed:at(12,20)}),
  image("신정 휴무 안내","notice","","",860,360,"#b45309",{used:18,lastUsed:at(12,26)},["1월 1일 배송 없음"]),
  image("추석 배송 안내","notice","","",860,360,"#92400e",{used:41,lastUsed:at(9,18)}),
  image("신학기 할인","notice","가람","",860,360,"#be185d",{used:7,lastUsed:at(2,20)}),
  image("가람 브랜드 소개","brand","가람","",860,900,"#0f766e",{used:26,lastUsed:at(12,24)},["1978년부터 만든 필기구"]),
  image("나래 브랜드 소개","brand","나래","",860,900,"#4338ca",{used:15,lastUsed:at(12,11)}),
  image("다온 브랜드 소개","brand","다온","",860,900,"#7c2d12",{used:9,lastUsed:at(11,30)}),
  image("KC 인증 · 필기구","cert","가람","",860,480,"#e2e8f0",{ink:"#1e293b",used:22,lastUsed:at(12,23)}),
  image("원산지 대한민국","cert","","",860,240,"#dbeafe",{ink:"#1e3a8a",used:63,lastUsed:at(12,25)}),
  image("볼펜 심 굵기 비교표","guide","가람","",860,640,"#fef3c7",{ink:"#78350f",used:14,lastUsed:at(12,22)},["0.3 · 0.5 · 0.7 · 1.0mm"]),
  image("노트 크기표","guide","나래","",860,640,"#dcfce7",{ink:"#14532d",used:6,lastUsed:at(12,3)}),
  image("저소음 볼펜 상세","detail","가람",pen,860,2400,"#134e4a",{used:3,lastUsed:at(12,21)},["딸깍 소리를 줄인 구조"]),
  image("저소음 볼펜 색상표","detail","가람",pen,860,1300,"#155e75",{used:2,lastUsed:at(12,19)},["검정 · 파랑 · 빨강"]),
  image("무지 노트 상세","detail","나래","나래 무지 노트 A5",860,2200,"#3730a3",{used:1,lastUsed:at(12,2)}),
  image("저소음 볼펜 대표","thumbnail","가람",pen,1000,1000,"#0d9488",{used:2,lastUsed:at(12,18)}),
  image("저소음 볼펜 3색 묶음","thumbnail","가람",pen,1000,1000,"#0891b2",{used:1,lastUsed:at(12,17)}),
  image("저소음 볼펜 필기 예시","thumbnail","가람",pen,1000,1000,"#0369a1",{used:1,lastUsed:at(12,16)}),
  image("가람 정품 로고","thumbnail","가람","",1000,1000,"#f1f5f9",{ink:"#0f766e",used:8,lastUsed:at(12,12)}),
  image("무지 노트 대표","thumbnail","나래","나래 무지 노트 A5",1000,1000,"#6366f1",{used:1,lastUsed:at(12,2)}),
  image("IMG_2093",null,"","",860,700,"#a8a29e"),
  image("상단_최종_수정2",null,"","",860,500,"#78716c"),
  image("KakaoTalk_1204",null,"","",860,1500,"#57534e"),
  image("2025 휴무 안내","notice","","",860,360,"#a16207",{hidden:true,used:30,lastUsed:at(1,2)}),
]
const context={
  slot:{place:"slot",brand:"가람",product:pen,max:3},
  single:{place:"slot",brand:"가람",product:pen,max:1},
  template:{place:"template"},
  manage:{place:"manage"},bulk:{place:"manage"},replace:{place:"manage"},staff:{place:"manage"},
  nomatch:{place:"detail",brand:"라온",product:"라온 자석 클립"},
}[scenario]??{place:"detail",brand:"가람",product:pen}

let view={status:["loading","error"].includes(scenario)?scenario:"ready",message:"메모 서버에 연결하지 못했습니다. 계속되면 관리자에게 알려 주세요.",
  images:scenario==="empty"?[]:base,sets:scenario==="empty"?[]:[{id:"s1",name:"기본 배송·교환 안내",images:["i1","i2","i3"]},{id:"s2",name:"가람 상단 묶음",images:["i4","i7","i10"]}],
  fresh:[],canReplace:scenario!=="staff"}
const listeners=new Set()
const set=next=>{view={...view,...next};listeners.forEach(l=>l())}
const edit=(ids,change)=>set({images:view.images.map(i=>ids.includes(i.id)?{...i,...change(i)}:i)})
const read=file=>new Promise((done,fail)=>{const r=new FileReader();r.onload=()=>done(r.result);r.onerror=()=>fail(Error("이미지를 읽지 못했습니다."));r.readAsDataURL(file)})
const next=(image,url)=>({url,shared:{version:image.shared.version+1,previous:[{version:image.shared.version,at:Date.now(),by:"나"},...image.shared.previous]}})
const source={
  subscribe:l=>{listeners.add(l);return()=>listeners.delete(l)},
  view:()=>view,
  reload:()=>{set({status:"loading"});setTimeout(()=>set({status:"ready"}),700)},
  async update(ids,patch){await wait(200);if(scenario==="unsaved")throw Error("메모 서버에 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");edit(ids,()=>patch)},
  async saveSet(name,images){await wait(300);set({sets:[...view.sets,{id:"s"+Date.now(),name,images}]})},
  async removeSet(id){await wait(200);set({sets:view.sets.filter(s=>s.id!==id)})},
  async replace(id,file){const url=await read(file);await wait(500);edit([id],i=>next(i,url))},
  async restore(id){await wait(500);edit([id],i=>next(i,i.url))},
}
// 고른 파일은 이 화면에서만 읽고 어디로도 보내지 않는다.
const upload=scenario==="disconnected"?null:createImageUpload(async file=>{
  if(scenario==="uploading" && file.name!=="새 상세_01.jpg") await new Promise(()=>{})
  if(file.name==="너무 큰 이미지.jpg") throw Error("이미지는 10MB까지 넣을 수 있습니다.")
  await wait(400)
  const sample=file.size<2
  const url=sample?draw(file.name.replace(/\.\w+$/,""),[],860,600,"#1d4ed8"):await read(file)
  const size=sample?{width:860,height:600}:await new Promise(done=>{const el=new Image();el.onload=()=>done({width:el.naturalWidth,height:el.naturalHeight});el.onerror=()=>done({width:0,height:0});el.src=url})
  const id="new"+ ++n, purpose=defaultPurpose(context.place)
  set({images:[{id,url,name:file.name.replace(/\.\w+$/,""),purpose,brand:purpose?context.brand??"":"",product:purpose?context.product??"":"",...size,added:Date.now(),by:"나",used:0},...view.images],fresh:[...view.fresh,id]})
  return id
},()=>{})

function App() {
  const [result,setResult]=useState(null)
  if(result) return <div className="grid gap-3 rounded-lg bg-background p-5 text-table text-foreground">
    <p role="status" className="text-body font-semibold">{result.length?`${result.length}장을 순서대로 넣었습니다.`:"보관함을 닫았습니다."}</p>
    <ol className="grid justify-items-start gap-1">{result.map((i,k)=><li key={i.id} className="flex items-center gap-2"><img src={i.url} alt="" className="size-10 rounded-sm object-cover object-top"/>{k+1}. {i.name}</li>)}</ol>
    <Button variant="outline" className="justify-self-start" onClick={()=>setResult(null)}>보관함 다시 열기</Button>
  </div>
  return <ImageLibrary source={source} upload={upload} context={context} onInsert={setResult} onClose={()=>setResult([])}/>
}
// 창 높이가 화면 높이를 따르므로 크기를 알리지 않고 미리보기 틀의 고정 높이를 쓴다.
createRoot(container).render(<PortalContainerContext.Provider value={portal}><App/></PortalContainerContext.Provider>)

const file=name=>new File(["x"],name,{type:"image/jpeg"})
if(scenario==="uploading") void upload.add(["새 상세_01.jpg","새 상세_02.jpg","새 상세_03.jpg"].map(file))
if(scenario==="added") void upload.add(["새 상세_01.jpg","새 상세_02.jpg"].map(file))
if(scenario==="partial") void upload.add(["새 상세_01.jpg","너무 큰 이미지.jpg"].map(file))
// 이름으로 버튼을 찾아 차례로 눌러 상태를 만든다.
const buttons=()=>Array.from(shadow.querySelectorAll("button"))
const press=async text=>{for(let k=0;k<40;k++){const b=buttons().find(b=>b.title===text||b.getAttribute("aria-label")===text||b.textContent.startsWith(text));if(b&&!b.disabled){b.click();return}await wait(50)}throw Error("버튼을 찾지 못했습니다: "+text)}
const steps={
  picked:["신정 휴무 안내","저소음 볼펜 상세","배송 안내","교환·반품 안내"],
  set:["기본 배송·교환 안내","3장 모두 고르기"],saveset:["배송 안내","원산지 대한민국","세트로 저장"],
  slot:["저소음 볼펜 대표","저소음 볼펜 3색 묶음","저소음 볼펜 필기 예시"],single:["저소음 볼펜 대표"],
  bulk:["정리 필요","IMG_2093","상단_최종_수정2"],replace:["배송 안내","2판으로 되돌리기"],staff:["배송 안내"],unsaved:["배송 안내","목록에서 숨기기"],
}[scenario]??[]
void (async()=>{for(const step of steps){if(step==="배송 안내"||step==="IMG_2093")await wait(100);await press(step);await wait(80)}
  if(scenario==="search"){await wait(100);const el=shadow.querySelector("input[type=search]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"가람 볼펜");el.dispatchEvent(new Event("input",{bubbles:true}))}
})()
