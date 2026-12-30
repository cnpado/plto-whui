// 실제 상품 수정 창(product-form-frame.jsx)의 상세설명 구역에 드로어를 붙인다. 편집기만 간단한 편집 영역으로 대신한다.
import "./product-form-frame.jsx"
import {createRoot} from "react-dom/client"
import {useSyncExternalStore} from "react"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {createImageUpload} from "@/lib/image-upload"
import {imageTag} from "@/lib/detail-image"
import {LAYER} from "@/lib/layers"
import {DetailImageDesk} from "@/ui/DetailImageDesk"
import {createEditor,mountEditor} from "./detail-editor-fixture.js"
import {createTemplates} from "./detail-template-fixture.js"
import {noLibrary} from "@/bridge/image-library"
import {createLibrary,draw,file,samples,wait} from "./image-library-fixture.js"

const scenario=location.hash.slice(1)
const modal=document.querySelector(".modal")
const section=modal.querySelector('[data-whui-section="detail"]')
const MOUSE={brand:"예시브랜드",product:"예시 무선 마우스 저소음 블루투스",short:"무선 마우스",kind:"무선기기",guide:["마우스 크기 비교표","소형 · 중형 · 대형"],use:"사용 예시"}
const context=scenario==="nomatch"?{place:"detail",brand:"새브랜드",product:"새 상품"}:{place:"detail",brand:MOUSE.brand,product:MOUSE.product}
const all=samples(MOUSE)
const images=scenario==="empty"?[]:scenario==="nomatch"?all.filter(i=>i.brand||!i.purpose).map(i=>({...i,lastUsed:undefined})):all
const off=["old-server","t-old-server"].includes(scenario)
const source=off?noLibrary("메모 서버를 업데이트하면 보관한 이미지를 꺼내 쓸 수 있습니다."):createLibrary({context,images,status:["loading","error"].includes(scenario)?scenario:"ready",
  sets:["empty","nomatch"].includes(scenario)?[]:[{id:"s1",name:"기본 배송·교환 안내",images:["i1","i2","i3"]},{id:"s2",name:"예시브랜드 상단 묶음",images:["i4","i7","i10"]}]})

const style=document.createElement("style")
// 구역 전체가 창 본문에 들어오는 높이까지 편집기를 키운다.
style.textContent=`.demo-detail{display:grid;grid-template-columns:minmax(0,1fr) 256px;column-gap:16px}.demo-detail>[data-bar]{grid-column:1/-1}
.demo-detail>:is(.demo-editor,[data-drawer]){min-width:0;height:max(400px,calc(100vh - 336px))}
.demo-editor{display:flex;flex-direction:column;overflow:hidden;border:1px solid #d4d4d8;border-radius:8px;background:#fff}.demo-tools{flex:none;padding:8px 12px;border-bottom:1px solid #e4e4e7;background:#f7f7f8;color:#71717a;font-size:13px;line-height:20px}
.demo-body{flex:1;overflow:auto;padding:16px 20px;outline:none;color:#18181b;font-size:14px;line-height:24px}.demo-body p{margin:0 0 12px}.demo-body td{padding:8px;border:1px solid #d4d4d8}.demo-body img{max-width:100%}
textarea.demo-body{border:0;resize:none;font-family:monospace;font-size:13px;line-height:20px}`
document.head.append(style)

const box=document.createElement("div")
box.className="demo-detail"
box.innerHTML='<div data-bar></div><div class="demo-editor"><div class="demo-tools">플토 편집기 도구 줄 · 시안에서는 동작하지 않습니다</div></div><div data-drawer></div>'
const locked=["readonly","t-readonly"].includes(scenario),html=scenario==="source"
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

const body=createEditor(root,{locked,files:files=>void upload?.add(files),changed:()=>section.dispatchEvent(new CustomEvent("whui:edited",{bubbles:true}))})

// 고른 파일은 이 화면에서만 읽고 어디로도 보내지 않는다.
const send=async f=>{
  if(scenario==="uploading" && f.name!=="새 상세_01.jpg") await new Promise(()=>{})
  const image=await source.add(f)
  return imageTag(image.url,Math.min(image.width,860))
}
const upload=scenario==="disconnected"||off?null:createImageUpload(send,body.insertHtml)
const shelve=upload&&createImageUpload(async f=>{await source.add(f);return ""},()=>{})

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

// 템플릿 창은 실제와 같이 상품 창 밖의 맨 위 층에 그린다. 드로어의 칸이 플토의 템플릿 버튼을 대신한다.
section.querySelector("[data-whui-tools]")?.remove()
const layerHost=document.createElement("div")
layerHost.style.cssText=`position:fixed;top:0;left:0;width:0;height:0;z-index:${LAYER.editor}`
document.body.append(layerHost)
const layer=part(layerHost)
const template={source:createTemplates(scenario,all),editor:mountEditor,send,layer:layer.container}
function App() {
  useSyncExternalStore(body.subscribe,body.view)
  return <DetailImageDesk upload={upload} shelve={shelve} source={source} body={body} context={context} template={template} drawer={drawer.container}/>
}
createRoot(bar.container).render(<PortalContainerContext.Provider value={bar.portal}><App/></PortalContainerContext.Provider>)

const press=async(text,within=drawer.shadow)=>{
  if(text===FIELD){const b=within.querySelector("section[aria-label^=머리말] button");b.click();return b}
  for(let k=0;k<40;k++){const b=[...within.querySelectorAll("button")].find(b=>b.title.startsWith(text)||b.getAttribute("aria-label")?.startsWith(text)||b.textContent.startsWith(text));if(b&&!b.disabled){b.click();return b}await wait(50)}throw Error("버튼을 찾지 못했습니다: "+text)}
const FIELD="@field"
const bars=()=>layer.shadow.querySelector("[role=dialog]")
/** 템플릿 창을 열고 순서대로 누른다. */
const inDialog=async(...steps)=>{await press("본문");await wait(80);await press(FIELD);await wait(120);for(const step of steps){await press(step,bars());await wait(120)}}
const type=text=>{const el=drawer.shadow.querySelector("input[type=search]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,text);el.dispatchEvent(new Event("input",{bubbles:true}))}
void (async()=>{
  await wait(500)
  await press("상세설명",modal.querySelector("[data-whui-product-nav]").shadowRoot)
  await wait(100)
  const pick=["open","search","search-return","uploading","uploaded","loading","error","empty","nomatch","disconnected","readonly","old-server"]
  if(pick.includes(scenario)) await press("넣기")
  const steps={inserted:["넣기","원산지 대한민국"],set:["넣기","기본 배송·교환 안내"],body:["본문"],blank:["본문"],source:["본문"],library:["전체 보기"],
    "t-chosen":["본문"],"t-old-server":["본문"],"t-none":["본문"],"t-master":["본문"],"t-master-all":["본문"],"t-master-some":["본문"],"t-master-mixed":["본문"],"t-master-noshop":["본문"],"t-master-dialog":["본문",FIELD],"t-readonly":["본문"],"t-deleted":["본문"],
    "t-first":["본문",FIELD],"t-dialog":["본문",FIELD],"t-loading":["본문",FIELD],"t-reading":["본문",FIELD],"t-unread":["본문",FIELD],"t-error":["본문",FIELD],
    removed:["본문","이름 없는 이미지 빼기"],swap:["본문","배송 안내 바꾸기"]}[scenario]??[]

  for(const step of steps){await press(step);await wait(80)}
  if(scenario==="moved"){await press("본문");await wait(80);const b=[...drawer.shadow.querySelectorAll("li button")].find(b=>b.getAttribute("aria-label")?.startsWith("6번째"));b.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowUp",bubbles:true}))}
  if(scenario==="t-pick") await inDialog("신정 휴무 안내")
  if(scenario==="t-changed") await inDialog("신정 휴무 안내","이 상품에 적용")
  if(scenario==="t-master-pick") await inDialog("기본 배송·교환 안내")
  if(["t-master-confirm","t-master-change"].includes(scenario)) await inDialog("신정 휴무 안내","쇼핑몰 상품")
  if(["t-master-applying","t-master-failed"].includes(scenario)) await inDialog("신정 휴무 안내","쇼핑몰 상품","13개에 적용")
  if(scenario==="t-master-release") await inDialog("없음","모두 빼기")
  if(scenario==="t-release") await inDialog("없음")
  if(scenario==="t-released") await inDialog("없음","이 상품에서 빼기")
  if(scenario==="t-inserted") await inDialog("넣기","신정 휴무 안내\n누르면")
  if(scenario==="t-images") await inDialog("머리말 1")
  if(scenario==="t-removed") await inDialog("머리말 1","예시브랜드 브랜드 소개 빼기")
  if(scenario==="t-library") await inDialog("전체 보기")
  if(scenario==="t-confirm") await inDialog("넣기","신정 휴무 안내\n누르면","저장하고 적용")
  if(["t-saving","t-failed","t-conflict"].includes(scenario)) await inDialog("넣기","신정 휴무 안내\n누르면","저장하고 적용","모두 바꾸고 적용")
  if(scenario==="t-discard") await inDialog("넣기","신정 휴무 안내\n누르면","취소")
  if(scenario==="t-new") await inDialog("새 템플릿")
  if(scenario==="t-problem") await inDialog("새 템플릿","저장하고 적용")
  if(scenario==="t-preview") await inDialog("본문과 이어서 보기")
  if(scenario==="search"||scenario==="search-return") type("예시브랜드 인증")
  if(scenario==="search-return"){await wait(80);await press("본문");await wait(80);await press("넣기")}
  if(scenario==="uploading") void upload.add(["새 상세_01.jpg","새 상세_02.jpg","새 상세_03.jpg"].map(file))
  if(scenario==="uploaded") void upload.add(["새 상세_01.jpg","너무 큰 이미지.jpg"].map(file))
})()
