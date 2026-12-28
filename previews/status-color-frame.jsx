import {useState} from "react"
import {createRoot} from "react-dom/client"
import {ORDER_STATUS,needsWork,orderStatus} from "@/bridge/order-status"
import {SALE_STATUS} from "@/bridge/sale-status"
import {OrderStatus,StatusBadge} from "@/ui/StatusBadge"
import {StatusRow} from "@/ui/shell/StatusRow"

const [kind,state]=location.hash.slice(1).split("-")
const shadow=document.querySelector("main").attachShadow({mode:"open"})
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
shadow.append(style,container)

const sale=kind==="sale"
const claim=/^(취소|반품|교환|맞교환|주문재확인|삭제)/
const names=sale?Object.keys(SALE_STATUS):Object.keys(ORDER_STATUS).filter(name=>claim.test(name)===(kind==="claim"))
const meaningOf=name=>sale?SALE_STATUS[name]:orderStatus(name)
const counts=names.map((_,i)=>state==="empty"?0:(i*37+12)%140+1)

function Preview() {
  const [picked,pick]=useState(sale?[]:["전체"])
  const option=(label,count)=>{
    const m=label==="전체"?null:meaningOf(label)
    return {label,count:String(count),active:picked.includes(label),tone:m?.tone,hint:m?.meaning,
      urgent:!!m && (sale?["caution","alert"].includes(m.level):needsWork(m)),
      select:()=>pick(sale?picked.includes(label)?picked.filter(p=>p!==label):[...picked,label]:[label])}
  }
  const options=names.map((name,i)=>option(name,counts[i]))
  return <div className="bg-background pb-4 text-foreground">
    <StatusRow label="상태" multiple={sale} options={sale?options:[option("전체",counts.reduce((a,b)=>a+b,0)),...options]}/>
    {state!=="empty" && <ul className="flex flex-col gap-2 px-4 text-table">
      {names.map(name=><li key={name} className="flex gap-4">
        <span className="w-32 shrink-0">{sale?<StatusBadge tone={SALE_STATUS[name].tone}>{name}</StatusBadge>:<OrderStatus status={name}/>}</span>
        <span className="text-muted-foreground">{meaningOf(name).meaning}</span>
      </li>)}
    </ul>}
  </div>
}
createRoot(container).render(<Preview/>)
new ResizeObserver(()=>parent.postMessage({type:"preview-size",height:Math.ceil(container.getBoundingClientRect().height)+24},"*")).observe(container)
