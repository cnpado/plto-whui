import {createRoot} from "react-dom/client"
import {useState} from "react"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {RequestError} from "@/lib/submission"
import {ImageStoreSettings} from "@/ui/ImageStoreSettings"

const scenario=location.hash.slice(1)
const host=document.querySelector("main")
const shadow=host.attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
container.className="rounded-lg bg-background p-5 text-body text-foreground"
const portal=document.createElement("div")
shadow.append(style,container,portal)

const connected={configured:true,accountId:"0123456789abcdef0123456789abcdef",bucket:"demo-images",publicBaseUrl:"https://img.example.com",detailWidth:860,key:"d3m0"}
const errors={denied:"R2가 키를 거부했습니다. 키 값, 버킷 이름과 쓰기 권한, 서버 PC의 시계를 확인해 주세요.",
  cors:"버킷의 CORS 정책이 없거나 다릅니다. 아래 정책을 버킷에 추가하고 잠시 뒤 다시 저장해 주세요."}
const auto=["checking","saved","denied","cors","unknown"].includes(scenario)
function Demo() {
  const [version,setVersion]=useState(0)
  const [store,setStore]=useState(scenario==="old"?undefined:["connected","cors"].includes(scenario)?connected:{configured:false})
  // 서버의 확인 결과만 가상으로 돌려준다.
  const save=async input=>{
    if(scenario==="checking") await new Promise(()=>{})
    if(scenario==="unknown") throw new RequestError("저장소 설정을 확인하세요.")
    if(errors[scenario]) throw Error(errors[scenario])
    setStore({...connected,accountId:input.accountId,bucket:input.bucket,publicBaseUrl:input.publicBaseUrl,detailWidth:input.detailWidth})
  }
  return <ImageStoreSettings key={version} store={store} busy={false} save={save} reload={()=>{setVersion(n=>n+1);setStore(connected)}}/>
}
createRoot(container).render(<PortalContainerContext.Provider value={portal}><Demo/></PortalContainerContext.Provider>)
if(auto) requestAnimationFrame(function start() {
  const form=container.querySelector("form")
  if(!form) return requestAnimationFrame(start)
  const values={...connected,accessKeyId:"demo-access-key",secretAccessKey:"demo-secret-key"}
  for(const [name,value] of Object.entries(values)) if(form.elements.namedItem(name)) form.elements.namedItem(name).value=value
  form.requestSubmit()
})
new ResizeObserver(()=>parent.postMessage({type:"preview-size",height:container.offsetHeight+24},"*")).observe(container)
