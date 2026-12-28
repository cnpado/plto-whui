import {useState} from "react"
import {createRoot} from "react-dom/client"
import {Button} from "@/components/ui/button"
import {Calendar} from "@/components/ui/calendar"
import {Checkbox} from "@/components/ui/checkbox"
import {FilterChip} from "@/components/ui/filter-chip"
import {Input} from "@/components/ui/input"
import {ListButton} from "@/components/ui/list-button"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {bridgeShadowFocus} from "@/lib/portal"
import {CategoryPanel} from "@/ui/CategoryPanel"
import {DataTable} from "@/ui/DataTable"

const state=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
shadow.append(style,container)

const folders=[
  {id:1,parent:null,name:"소모품",total:695},{id:2,parent:1,name:"용지",total:173},{id:3,parent:2,name:"낱장",total:88},
  {id:4,parent:2,name:"롤",total:85},{id:5,parent:1,name:"토너",total:522},{id:6,parent:null,name:"입력장치",total:0},
]
function Folder() {
  const [value,change]=useState(2)
  return <div className="w-64" style={{height:256}}><CategoryPanel categories={folders} total={1284} value={value} onChange={change} onCollapse={()=>{}} onManage={()=>{}}/></div>
}
function Chips() {
  const [picked,pick]=useState("판매중")
  return <div className="flex gap-1">{["전체","판매중","수정대기","일시품절"].map(name=><FilterChip key={name} pressed={picked===name} onPressedChange={()=>pick(name)}>{name}</FilterChip>)}</div>
}
function Dates() {
  const [range,change]=useState({from:new Date(2026,11,8),to:new Date(2026,11,16)})
  return <Calendar mode="range" defaultMonth={new Date(2026,11,1)} today={new Date(2026,11,22)} selected={range} onSelect={change}/>
}
function Cards() {
  const [picked,pick]=useState(1)
  return <div className="flex flex-col gap-1">{["토너 예시 상품","용지 예시 상품","키보드 예시 상품"].map((name,i)=><ListButton key={name} aria-pressed={picked===i} picked={picked===i} className="block w-full rounded-lg p-3 whitespace-normal" onClick={()=>pick(i)}>
    <span className="block font-medium">{name}</span><span className="block text-label text-muted-foreground">예시 쇼핑몰 · 2026-12-28</span>
  </ListButton>)}</div>
}
function Rows({all}) {
  const [picked,pick]=useState(new Set(all?[0,1,2,3,4]:[1,2]))
  const columns=[{key:"name",title:"상품명",sort:"asc",onSort:()=>{}},{key:"status",title:"상태",width:112},{key:"price",title:"판매가",width:88,align:"right"},{key:"action",title:"작업",width:128}]
  const statuses=[["판매중","success"],["수정대기","warning"],["일시품절","danger"],["승인대기","info"],["판매중지","muted"]]
  return <DataTable label="선택 예시" columns={columns} empty="" selection={{checked:picked.size===5?true:picked.size?"indeterminate":false,onChange:on=>pick(new Set(on?[0,1,2,3,4]:[]))}}
    rows={statuses.map(([text,tone],i)=>({key:String(i),selected:picked.has(i),onSelect:()=>pick(old=>{const next=new Set(old);if(!next.delete(i))next.add(i);return next}),
      cells:[{kind:"link",text:"예시 상품 "+(i+1),onClick:()=>{}},{kind:"status",text,tone},{kind:"money",value:12900+i*4100},{kind:"actions",actions:[{label:"수정",onClick:()=>{}},{label:"복사",onClick:()=>{}}]}]}))}/>
}
function Boxes() {
  const [on,set]=useState(true)
  return <div className="flex flex-col gap-3">
    <label className="flex items-center gap-2"><Checkbox checked={on} onCheckedChange={v=>set(v===true)}/>고름</label>
    <label className="flex items-center gap-2"><Checkbox checked="indeterminate"/>일부만 고름</label>
    <label className="flex items-center gap-2"><Checkbox checked={false}/>고르지 않음</label>
    <label className="flex items-center gap-2"><Checkbox checked disabled/>바꿀 수 없음</label>
  </div>
}
function Focus() {
  return <div className="flex items-center gap-2"><Input autoFocus aria-label="입력 예시" defaultValue="입력 중인 칸"/><Button variant="outline">Tab으로 이동</Button></div>
}
const views={folder:<Folder/>,chips:<Chips/>,date:<Dates/>,cards:<Cards/>,table:<Rows/>,"table-all":<Rows all/>,checkbox:<Boxes/>,focus:<Focus/>}
createRoot(container).render(<div className="bg-background p-4 text-foreground">{views[state]}</div>)
new ResizeObserver(()=>parent.postMessage({type:"preview-size",height:Math.ceil(container.getBoundingClientRect().height)+24},"*")).observe(container)
