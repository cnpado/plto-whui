import {type} from "./preview-input"
import {createRoot} from "react-dom/client"
import {useState} from "react"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {createImageUpload} from "@/lib/image-upload"
import {Button} from "@/components/ui/button"
import {ImageLibrary} from "@/ui/ImageLibrary"
import {PEN,createLibrary,file,samples,wait} from "./image-library-fixture.js"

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

const pen=PEN.product
const context={
  slot:{place:"slot",brand:"가람",product:pen,max:3},
  single:{place:"slot",brand:"가람",product:pen,max:1},
  template:{place:"template"},
  manage:{place:"manage"},bulk:{place:"manage"},replace:{place:"manage"},staff:{place:"manage"},
  ...Object.fromEntries(["over","over-narrow","over-busy","over-failed","over-done","over-stuck"].map(s=>[s,{place:"manage"}])),
  nomatch:{place:"detail",brand:"라온",product:"라온 자석 클립"},
}[scenario]??{place:"detail",brand:"가람",product:pen}

const source=createLibrary({context,unsaved:scenario==="unsaved",canReplace:scenario!=="staff",reach:scenario==="over-stuck"?"stuck":"soon",overwrite:scenario.replace("over-",""),
  status:["loading","error"].includes(scenario)?scenario:"ready",images:scenario==="empty"?[]:samples(PEN),
  sets:scenario==="empty"?[]:[{id:"s1",name:"기본 배송·교환 안내",images:["i1","i2","i3"]},{id:"s2",name:"가람 상단 묶음",images:["i4","i7","i10"]}]})
// 고른 파일은 이 화면에서만 읽고 어디로도 보내지 않는다.
const upload=scenario==="disconnected"?null:createImageUpload(async file=>{
  if(scenario==="uploading" && file.name!=="새 상세_01.jpg") await new Promise(()=>{})
  return (await source.add(file)).id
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

if(scenario==="uploading") void upload.add(["새 상세_01.jpg","새 상세_02.jpg","새 상세_03.jpg"].map(file))
if(scenario==="added") void upload.add(["새 상세_01.jpg","새 상세_02.jpg"].map(file))
if(scenario==="partial") void upload.add(["새 상세_01.jpg","너무 큰 이미지.jpg"].map(file))
// 이름으로 버튼을 찾아 차례로 눌러 상태를 만든다.
const buttons=()=>Array.from(shadow.querySelectorAll("button"))
const press=async text=>{for(let k=0;k<40;k++){const b=buttons().find(b=>b.title===text||b.getAttribute("aria-label")===text||b.textContent.startsWith(text));if(b&&!b.disabled){b.click();return}await wait(50)}throw Error("버튼을 찾지 못했습니다: "+text)}
const steps={
  "search-picked":["신정 휴무 안내"],
  picked:["신정 휴무 안내","저소음 볼펜 상세","배송 안내","교환·반품 안내"],
  set:["기본 배송·교환 안내","3장 모두 고르기"],saveset:["배송 안내","원산지 대한민국","세트로 저장"],
  slot:["저소음 볼펜 대표","저소음 볼펜 3색 묶음","저소음 볼펜 필기 예시"],single:["저소음 볼펜 대표"],
  bulk:["정리 필요","IMG_2093","상단_최종_수정2"],replace:["배송 안내","2판으로 되돌리기"],staff:["배송 안내"],unsaved:["배송 안내","목록에서 숨기기"],
}[scenario]??[]
void (async()=>{for(const step of steps){if(step==="배송 안내"||step==="IMG_2093")await wait(100);await press(step);await wait(80)}
  if(scenario.startsWith("over")){
    await press("교환·반품 안내")
    await wait(100)
    // 이 화면에서 그린 이미지를 고른 것처럼 넣는다.
    const canvas=document.createElement("canvas"),narrow=scenario==="over-narrow"
    canvas.width=narrow?480:860;canvas.height=narrow?320:620
    const ink=canvas.getContext("2d")
    ink.fillStyle="#1d4ed8";ink.fillRect(0,0,canvas.width,canvas.height)
    ink.fillStyle="#ffffff";ink.font="700 "+canvas.width/12+"px sans-serif";ink.textAlign="center";ink.fillText("새 교환·반품 안내",canvas.width/2,canvas.height/2)
    const chosen=new DataTransfer(),input=shadow.querySelector('input[aria-label="덮어쓸 새 이미지"]')
    chosen.items.add(new File([await new Promise(done=>canvas.toBlob(done,"image/jpeg"))],"새 안내.jpg",{type:"image/jpeg"}))
    input.files=chosen.files
    input.dispatchEvent(new Event("change",{bubbles:true}))
    await wait(100)
    if(!["over","over-narrow"].includes(scenario)) await press("덮어쓰기")
  }
  if(scenario==="search"||scenario==="search-picked"){
    await wait(100)
    type(shadow.querySelector('input[aria-label="이미지 찾기"]'),"가람 볼펜")
  }
})()
