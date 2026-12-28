// 실제 상품 수정 창(product-form-frame.jsx)의 상세설명 구역에 드로어를 붙인다. 편집기만 간단한 편집 영역으로 대신한다.
import "./product-form-frame.jsx"
import {createRoot} from "react-dom/client"
import {createPortal} from "react-dom"
import {useState,useSyncExternalStore} from "react"
import {PanelRight} from "lucide-react"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {createImageUpload} from "@/lib/image-upload"
import {imageTag,onlyImages} from "@/lib/detail-image"
import {moveBodyImage,removeBodyImage} from "@/lib/detail-body"
import {Button} from "@/components/ui/button"
import {DetailImageBar} from "@/ui/DetailImageBar"
import {ImageDrawer} from "@/ui/ImageDrawer"
import {ImageLibrary} from "@/ui/ImageLibrary"
import {createLibrary,draw,file,samples,wait} from "./image-library-fixture.js"

const scenario=location.hash.slice(1)
const modal=document.querySelector(".modal")
const section=modal.querySelector('[data-whui-section="detail"]')
const MOUSE={brand:"예시브랜드",product:"예시 무선 마우스 저소음 블루투스",short:"무선 마우스",kind:"무선기기",guide:["마우스 크기 비교표","소형 · 중형 · 대형"],use:"사용 예시"}
const context=scenario==="nomatch"?{place:"detail",brand:"새브랜드",product:"새 상품"}:{place:"detail",brand:MOUSE.brand,product:MOUSE.product}
const all=samples(MOUSE)
const images=scenario==="empty"?[]:scenario==="nomatch"?all.filter(i=>i.brand||!i.purpose).map(i=>({...i,lastUsed:undefined})):all
const source=createLibrary({context,images,status:["loading","error"].includes(scenario)?scenario:"ready",
  sets:["empty","nomatch"].includes(scenario)?[]:[{id:"s1",name:"기본 배송·교환 안내",images:["i1","i2","i3"]},{id:"s2",name:"예시브랜드 상단 묶음",images:["i4","i7","i10"]}]})

const style=document.createElement("style")
// 드로어를 열면 구역 전체가 창 본문에 들어오는 높이까지 편집기를 키운다.
style.textContent=`.demo-detail{display:grid;grid-template-columns:minmax(0,1fr);column-gap:16px}.demo-detail>[data-bar]{grid-column:1/-1}.demo-detail[data-open]{grid-template-columns:minmax(0,1fr) 256px}
.demo-detail:not([data-open])>[data-drawer]{display:none}.demo-editor,.demo-detail>[data-drawer]{height:400px;min-width:0}.demo-detail[data-open]>:is(.demo-editor,[data-drawer]){height:max(400px,calc(100vh - 336px))}
.demo-editor{display:flex;flex-direction:column;overflow:hidden;border:1px solid #d4d4d8;border-radius:8px;background:#fff}.demo-tools{flex:none;padding:8px 12px;border-bottom:1px solid #e4e4e7;background:#f7f7f8;color:#71717a;font-size:13px;line-height:20px}
.demo-body{flex:1;overflow:auto;padding:16px 20px;outline:none;color:#18181b;font-size:14px;line-height:24px}.demo-body p{margin:0 0 12px}.demo-body td{padding:8px;border:1px solid #d4d4d8}.demo-body img{max-width:100%}
textarea.demo-body{border:0;resize:none;font-family:monospace;font-size:13px;line-height:20px}`
document.head.append(style)

const box=document.createElement("div")
box.className="demo-detail"
box.innerHTML='<div data-bar></div><div class="demo-editor"><div class="demo-tools">플토 편집기 도구 줄 · 시안에서는 동작하지 않습니다</div></div><div data-drawer></div>'
const locked=scenario==="readonly",html=scenario==="source"
const tag=name=>{const i=all.find(i=>i.name===name);return imageTag(i.url,i.width)}
const start=scenario==="blank"?"<p>조용한 사무실에서도 편하게 쓰는 무선 마우스입니다.</p>":[
  `<p>${tag("예시브랜드 브랜드 소개")}</p>`,"<p>조용한 사무실에서도 편하게 쓰는 무선 마우스입니다. 딸깍 소리를 줄이고 손에 맞는 곡선으로 만들었습니다.</p>",
  `<p>${tag("무선 마우스 상세")}</p>`,`<p><a href="#">${tag("무선 마우스 색상표")}</a></p>`,
  '<table style="width:100%"><tbody><tr><td>연결 방식</td><td>블루투스</td></tr><tr><td>무게</td><td>80g</td></tr></tbody></table><p></p>',
  `<p>${imageTag(draw("예전에 넣은 이미지",[],860,480,"#6b7280"),860)}</p>`,`<p>${tag("KC 인증 · 무선기기")}</p>`,`<p>${tag("배송 안내")}</p>`,
].join("")
const root=document.createElement(html?"textarea":"div")
root.className="demo-body"
root.setAttribute("aria-label","상세설명")
if(html) root.value=start.replace(/data:image[^"]*/g,"https://img.example.com/detail.jpg")
else {root.innerHTML=start;root.contentEditable=String(!locked)}
box.querySelector(".demo-editor").append(root)
section.querySelector("textarea:not(.demo-body)").replaceWith(box)

// 플토 편집기 대신 쓰는 연결. 실제 연결은 같은 모양(lib/detail-body.ts)으로 CKEditor를 다룬다.
const ids=new WeakMap(),listeners=new Set()
let seq=0,caret=null,before=null,view
const imgs=()=>html?[]:[...root.querySelectorAll("img")]
const idOf=el=>{if(!ids.has(el))ids.set(el,"b"+ ++seq);return ids.get(el)}
const read=()=>{view={mode:locked?"readonly":html?"source":"ready",undo:before!==null,images:imgs().map(el=>({id:idOf(el),url:el.src,width:el.naturalWidth,height:el.naturalHeight}))};listeners.forEach(l=>l())}
const byId=id=>imgs().find(el=>idOf(el)===id)
const reveal=el=>{
  root.scrollTo?.({top:root.scrollTop+el.getBoundingClientRect().top-root.getBoundingClientRect().top-16,behavior:"smooth"})
  el.animate?.([{outline:"4px solid #3b82f6",outlineOffset:"-4px"},{outline:"4px solid transparent",outlineOffset:"-4px"}],{duration:1400,easing:"ease-in"})
}
const change=run=>{const old=html?root.value:root.innerHTML;run();before=old;read();section.dispatchEvent(new CustomEvent("whui:edited",{bubbles:true}))}
const insertHtml=code=>change(()=>{
  if(html){root.setRangeText(code,root.selectionStart,root.selectionEnd,"end");return}
  const range=caret??document.createRange()
  if(!caret){range.selectNodeContents(root);range.collapse(false)}
  range.deleteContents()
  const part=range.createContextualFragment(code),first=part.firstElementChild,last=part.lastElementChild
  range.insertNode(part)
  range.setStartAfter(last);range.collapse(true);caret=range
  setTimeout(()=>reveal(first),50)
})
const body={
  width:860,subscribe:l=>{listeners.add(l);return()=>listeners.delete(l)},view:()=>view,
  insert:list=>insertHtml(list.map(i=>imageTag(i.url,Math.min(i.width||860,860))).join("")),
  replace:(id,i)=>change(()=>{const old=byId(id),at=document.createElement("div");at.innerHTML=imageTag(i.url,Math.min(i.width||860,860));const el=at.firstChild;ids.set(el,id);old.replaceWith(el);setTimeout(()=>reveal(el),50)}),
  move:(from,to)=>{const list=imgs();change(()=>moveBodyImage(list,from,to));setTimeout(()=>reveal(list[from]),50)},
  remove:id=>change(()=>removeBodyImage(byId(id))),
  show:id=>reveal(byId(id)),
  undo(){if(before===null)return;if(html)root.value=before;else root.innerHTML=before;before=null;caret=null;read()},
}
document.addEventListener("selectionchange",()=>{const s=getSelection();if(s.rangeCount&&root.contains(s.getRangeAt(0).startContainer))caret=s.getRangeAt(0).cloneRange()})
root.addEventListener("input",()=>{before=null;read()})
root.addEventListener("load",read,true)
for(const type of ["drop","paste"]) root.addEventListener(type,e=>{
  const data=e.dataTransfer??e.clipboardData,files=[...data.files]
  if(!onlyImages(files,data.getData("text/html"),data.getData("text/plain")))return
  e.preventDefault()
  if(upload) void upload.add(files)
})
read()

// 고른 파일은 이 화면에서만 읽고 어디로도 보내지 않는다.
const upload=scenario==="disconnected"?null:createImageUpload(async f=>{
  if(scenario==="uploading" && f.name!=="새 상세_01.jpg") await new Promise(()=>{})
  const image=await source.add(f)
  return imageTag(image.url,Math.min(image.width||860,860))
},insertHtml)

const part=host=>{
  const shadow=host.attachShadow({mode:"open"})
  installScrollbars(shadow)
  bridgeShadowFocus(shadow)
  const css=document.createElement("style"),container=document.createElement("div"),portal=document.createElement("div")
  css.textContent=document.querySelector("#production").textContent
  shadow.append(css,container,portal)
  return {shadow,container,portal}
}
const bar=part(box.querySelector("[data-bar]")),drawer=part(box.querySelector("[data-drawer]"))
drawer.container.style.height="100%"
const overlay=document.createElement("div")
document.body.append(overlay)
const full=part(overlay)

function App() {
  const [open,setOpen]=useState(scenario!=="closed"),[library,setLibrary]=useState(false)
  useSyncExternalStore(body.subscribe,body.view)
  box.toggleAttribute("data-open",open)
  const toggle=<Button variant="outline" aria-expanded={open} onClick={()=>setOpen(!open)}><PanelRight/>이미지 드로어</Button>
  return <>
    {upload?<DetailImageBar upload={upload} disabled={locked} pick={!open} action={toggle}/>
      :<div className="flex items-center gap-3 pb-2"><p className="text-table text-muted-foreground">이미지 저장소가 연결되지 않아 새 이미지는 올릴 수 없습니다.</p><div className="ml-auto">{toggle}</div></div>}
    {open&&createPortal(<PortalContainerContext.Provider value={drawer.portal}>
      <ImageDrawer source={source} upload={upload} body={body} context={context} onLibrary={()=>setLibrary(true)}/>
    </PortalContainerContext.Provider>,drawer.container)}
    {library&&createPortal(<PortalContainerContext.Provider value={full.portal}>
      <div className="fixed inset-0 z-(--z-modal) grid items-center justify-items-center bg-overlay px-8" onKeyDown={e=>{if(e.key==="Escape")setLibrary(false)}}>
        <div role="dialog" aria-modal="true" aria-label="이미지 보관함" className="w-full max-w-[1280px] rounded-lg shadow-elev-3">
          <ImageLibrary source={source} upload={upload} context={context} onClose={()=>setLibrary(false)} onInsert={list=>{setLibrary(false);if(!locked)body.insert(list)}}/>
        </div>
      </div>
    </PortalContainerContext.Provider>,full.container)}
  </>
}
createRoot(bar.container).render(<PortalContainerContext.Provider value={bar.portal}><App/></PortalContainerContext.Provider>)

const press=async(text,within=drawer.shadow)=>{for(let k=0;k<40;k++){const b=[...within.querySelectorAll("button")].find(b=>b.title.startsWith(text)||b.getAttribute("aria-label")?.startsWith(text)||b.textContent.startsWith(text));if(b&&!b.disabled){b.click();return b}await wait(50)}throw Error("버튼을 찾지 못했습니다: "+text)}
const type=text=>{const el=drawer.shadow.querySelector("input[type=search]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,text);el.dispatchEvent(new Event("input",{bubbles:true}))}
void (async()=>{
  await wait(500)
  await press("상세설명",modal.querySelector("[data-whui-product-nav]").shadowRoot)
  await wait(100)
  const steps={inserted:["원산지 대한민국"],set:["기본 배송·교환 안내"],body:["본문"],blank:["본문"],source:["본문"],library:["전체 보기"],
    removed:["본문","이름 없는 이미지 빼기"],swap:["본문","배송 안내 바꾸기"]}[scenario]??[]

  for(const step of steps){await press(step);await wait(80)}
  if(scenario==="moved"){await press("본문");await wait(80);const b=[...drawer.shadow.querySelectorAll("li button")].find(b=>b.getAttribute("aria-label")?.startsWith("6번째"));b.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowUp",bubbles:true}))}
  if(scenario==="search") type("예시브랜드 인증")
  if(scenario==="uploading") void upload.add(["새 상세_01.jpg","새 상세_02.jpg","새 상세_03.jpg"].map(file))
  if(scenario==="uploaded") void upload.add(["새 상세_01.jpg","너무 큰 이미지.jpg"].map(file))
})()
