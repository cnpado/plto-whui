import {createRoot} from "react-dom/client"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {createImageUpload} from "@/lib/image-upload"
import {DetailImageBar} from "@/ui/DetailImageBar"

const scenario=location.hash.slice(1)
const host=document.querySelector("main")
const shadow=host.attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
container.className="bg-background p-5"
const portal=document.createElement("div")
shadow.append(style,container,portal)

const image=name=>new File(["x"],name,{type:"image/jpeg"})
const files=["상세_01.jpg","상세_02.jpg","상세_03.jpg","아주 길어서 두 줄로 보이는 예시 상세 이미지 파일 이름_04.jpg","상세_05.jpg"].map(image)
const wait=ms=>new Promise(done=>setTimeout(done,ms))
let first=true
// 이미지를 보내지 않는다. 실제 진행 처리에 가상 결과만 넣는다.
async function send(file) {
  const i=files.indexOf(file)
  if(first && scenario==="uploading" && i>1) await new Promise(()=>{})
  if(first && scenario==="partial" && i===3) throw Error("이미지는 10MB까지 넣을 수 있습니다.")
  if(first && scenario==="partial" && i===4) throw Error("이미지를 읽지 못했습니다. 파일이 손상되었는지 확인해 주세요.")
  if(first && scenario==="offline") throw Error("이미지 저장소에 연결하지 못했습니다. 계속되면 관리자에게 알려 주세요.")
  if(first && scenario==="many") throw Error("오늘 올릴 수 있는 이미지 수(300장)를 넘었습니다.")
  if(!first) await wait(600)
  return "<img>"
}
const upload=createImageUpload(send,()=>{})
createRoot(container).render(<PortalContainerContext.Provider value={portal}>
  <DetailImageBar upload={upload} disabled={scenario==="readonly"}/>
  <div className="grid h-24 place-items-center rounded-lg border text-table text-muted-foreground">플토의 상세설명 편집기가 보이는 자리</div>
</PortalContainerContext.Provider>)
const start={uploading:files,done:files.slice(0,3),partial:files,offline:files.slice(0,1),many:Array.from({length:12},(_,i)=>image("상세_"+String(i+1).padStart(2,"0")+".jpg"))}[scenario]
if(start) void upload.add(start).then(()=>{first=false})
else first=false
new ResizeObserver(()=>parent.postMessage({type:"preview-size",height:container.offsetHeight+24},"*")).observe(container)
