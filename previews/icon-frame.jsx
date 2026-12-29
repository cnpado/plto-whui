import {createRoot} from "react-dom/client"
import * as icons from "@/components/icons"

const kind=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
shadow.append(style,container)

const {Funnel,Loader2,Pin,RefreshCw,Search,Settings,ShoppingBasket,Star,StickyNote,Trash2,TriangleAlert}=icons
const sample=[Search,Settings,ShoppingBasket,StickyNote,Trash2,TriangleAlert,RefreshCw]

function Preview() {
  if(kind==="sizes") return <div className="flex flex-col gap-4">
    {[["12px","size-3"],["16px","size-4"],["20px","size-5"],["24px","size-6"]].map(([label,size])=><div key={size} className="flex items-center gap-4">
      <span className="w-12 text-table text-muted-foreground">{label}</span>
      {sample.map((Icon,i)=><Icon key={i} className={size}/>)}
    </div>)}
  </div>
  if(kind==="filled") return <div className="flex flex-col gap-4 text-table">
    {[["즐겨찾기",Star],["고정",Pin],["필터",Funnel]].map(([label,Icon])=><div key={label} className="flex items-center gap-4">
      <span className="w-16 text-muted-foreground">{label}</span><Icon className="size-4"/><Icon className="size-4 fill-current"/>
    </div>)}
  </div>
  if(kind==="loading") return <div className="flex items-center gap-4"><Loader2 className="size-4 animate-spin"/><RefreshCw className="size-4 animate-spin"/></div>
  return <ul className="grid grid-cols-4 gap-2 text-label">
    {Object.entries(icons).map(([name,Icon])=><li key={name} className="flex h-8 items-center gap-2"><Icon className="size-4 shrink-0"/><span className="truncate text-muted-foreground" title={name}>{name}</span></li>)}
  </ul>
}
createRoot(container).render(<div className="bg-background p-4 text-foreground"><Preview/></div>)
new ResizeObserver(()=>parent.postMessage({type:"preview-size",height:Math.ceil(container.getBoundingClientRect().height)+24},"*")).observe(container)
