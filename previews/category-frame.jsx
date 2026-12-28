import {useState} from "react"
import {createRoot} from "react-dom/client"
import {saleStatus} from "@/bridge/sale-status"
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from "@/components/ui/table"
import {categoryPath} from "@/lib/product-category"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {bridgeShadowFocus} from "@/lib/portal"
import {ContextMenu,ContextMenuContent,ContextMenuTrigger} from "@/components/ui/context-menu"
import {trackDrag} from "@/lib/drag-label"
import {CategoryLayout} from "@/ui/CategoryPanel"
import {CategoryMenu} from "@/ui/CategoryMenu"
import {StatusBadge} from "@/ui/StatusBadge"
import {TypeTabs} from "@/ui/shell/TypeTabs"

const state=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div")
shadow.append(style,container)

// 이름과 건수는 모두 지어낸 것이다. [이름, 이 폴더의 상품 수, 하위 폴더]
const sample=[
  ["프린터",0,[
    ["레이저",0,[["흑백",42],["컬러",31,[["A4",18],["A3",9]]]]],
    ["잉크젯",56],
    ["대형 출력기",14],
    ["스캐너",0],
  ]],
  ["소모품",0,[["토너",318],["잉크",204],["용지",12,[["낱장",88],["롤",73]]]]],
  ["입력장치",0,[["키보드",96],["마우스",127],["마우스패드",41],["콤보세트",22]]],
  ["소프트웨어",0,[["운영체제",15],["사무용",27]]],
  ["행사 상품",0],
]
const start=state==="start"
const categories=[]
let nextId=0
function add(items,parent) {
  return items.reduce((sum,[name,count,children=[]])=>{
    const node={id:++nextId,parent,name,total:0}
    categories.push(node)
    const own=start&&name!=="운영체제"?0:count
    node.total=own+add(children,node.id)
    return sum+node.total
  },0)
}
const classified=add(state==="empty"?[]:sample,null)
const total=start?2500:classified+386
const idOf=name=>categories.find(c=>c.name===name)?.id
const initial={leaf:idOf("토너"),"closed-leaf":idOf("토너"),parent:idOf("용지"),zero:idOf("행사 상품"),partial:idOf("소모품")}[state]??"all"
const statuses=["판매중","판매중","판매대기","판매중","일시품절","판매중","수정대기"]

function Preview() {
  const [value,change]=useState(initial)
  const [open,setOpen]=useState(!state.startsWith("closed"))
  const [status,setStatus]=useState(["loading","failed"].includes(state)?state:"ready")
  const [message,notify]=useState("")
  const [dragging,drag]=useState(state==="drag")
  const [saving,save]=useState(state==="saving"?idOf("토너"):null)
  const assign=id=>{drag(false);save(id);setTimeout(()=>{save(null);notify("「"+categories.find(c=>c.id===id).name+"」에 넣었습니다. (예시: 실제로 저장하지 않습니다)")},900)}
  const [type,setType]=useState("마스터상품")
  const count=value==="all"?total:categories.find(c=>c.id===value).total
  // 분류를 건 채 다른 조건을 바꾸면 고른 분류 안의 건수만 안다.
  const partial=state==="partial"&&value===initial
  const shownCategories=partial?categories.map(c=>categoryPath(categories,c.id).some(p=>p.id===value)?c:{...c,total:undefined}):categories
  const tabs=[["마스터상품",1],["쇼핑몰 상품(일반)",3],["쇼핑몰 상품(단일)",2],["쇼핑몰 상품(해외)",0]]
    .map(([label,times])=>({label,count:String(count*times),active:label===type,el:{click:()=>setType(label)}}))
  const search={subscribe:()=>()=>{},getVersion:()=>0,typeTabLabel:"상품 유형",snapshot:()=>({tabs})}
  const folders=typeof value==="number"
    ?categories.filter(c=>categoryPath(categories,c.id).some(p=>p.id===value))
    :value==="all"?categories:[]
  const leaves=folders.filter(c=>c.total&&!categories.some(x=>x.parent===c.id))
  const shown=tabs.find(t=>t.active).count==="0"?0:Math.min(count,10)
  const rows=Array.from({length:shown},(_,i)=>{
    const folder=leaves.length?leaves[i%leaves.length]:null
    return {name:(folder?.name??"미분류")+" 예시 상품 "+(i+1),path:folder?categoryPath(categories,folder.id).map(c=>c.name).join(" > "):"미분류",status:statuses[i%statuses.length],price:(12900+i*4100).toLocaleString()}
  })
  return <div className="bg-background p-4 text-foreground" style={{height:528}}>
    <CategoryLayout open={open} onOpenChange={setOpen} category={{saving,drop:{active:dragging,onDrop:assign},categories:status==="ready"?shownCategories:[],total:partial?undefined:total,value,onChange:change,status,
      onRetry:()=>{setStatus("loading");setTimeout(()=>setStatus("ready"),800)},
      onManage:()=>notify("실제 화면에서는 플토의 분류 관리 창이 열립니다.")}} tabs={<TypeTabs search={search}/>}>
      <div className="flex h-11 items-center text-table text-muted-foreground">
        <span role="status">{message || <>선택 0 / <b className="font-semibold text-foreground">{Number(tabs.find(t=>t.active).count).toLocaleString()}</b>건</>}</span>
      </div>
      {rows.length?<ContextMenu modal={false}><ContextMenuTrigger asChild><div role="grid"><Table className="text-table">
        <TableHeader><TableRow><TableHead>상품명</TableHead><TableHead>분류</TableHead><TableHead>상품상태</TableHead><TableHead className="text-right">판매가</TableHead></TableRow></TableHeader>
        <TableBody>{rows.map(row=><TableRow key={row.name} draggable onDragStart={e=>{drag(true);trackDrag(e.dataTransfer,e.currentTarget,"마스터상품 1개",()=>drag(false))}}>
          <TableCell className="font-medium">{row.name}</TableCell>
          <TableCell className="text-muted-foreground">{row.path}</TableCell>
          <TableCell><StatusBadge tone={saleStatus(row.status)?.tone}>{row.status}</StatusBadge></TableCell>
          <TableCell className="text-right tabular-nums">{row.price}</TableCell>
        </TableRow>)}</TableBody>
      </Table></div></ContextMenuTrigger>
        <ContextMenuContent className="w-60"><div className="px-2 pt-2 pb-1 text-label text-muted-foreground">우클릭한 행에만 적용</div><CategoryMenu count={1} categories={categories} run={assign}/></ContextMenuContent>
      </ContextMenu>:<p className="py-12 text-center text-muted-foreground">조건에 맞는 상품이 없습니다.</p>}
    </CategoryLayout>
  </div>
}
createRoot(container).render(<Preview/>)
parent.postMessage({type:"preview-size",height:552},"*")

// 끌고 있는 모습과 열린 메뉴는 화면이 그려진 뒤 같은 사건을 보내 만든다.
if(state==="drag"||state==="menu") setTimeout(()=>{
  if(state==="drag") {
    const row=container.querySelector(`[data-category="${idOf("소모품")}"]`)
    row.dispatchEvent(new DragEvent("dragover",{bubbles:true,cancelable:true,composed:true,dataTransfer:new DataTransfer()}))
  } else {
    const cell=container.querySelector("tbody tr:nth-child(3) td"),at=cell.getBoundingClientRect()
    cell.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,composed:true,clientX:at.left+40,clientY:at.top+16}))
    // 하위 메뉴까지 펼쳐 폴더 목록을 보인다.
    setTimeout(()=>shadow.querySelector("[data-slot=context-menu-sub-trigger]")?.click(),200)
  }
},300)

if(state.startsWith("search")) {
  const observer=new MutationObserver(type)
  function type() {
    const field=container.querySelector("input[aria-label='분류 찾기']")
    if(!field) return
    observer.disconnect()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,state==="search"?"a4":"없는 분류")
    field.dispatchEvent(new Event("input",{bubbles:true,composed:true}))
  }
  observer.observe(container,{childList:true,subtree:true})
  type()
}
