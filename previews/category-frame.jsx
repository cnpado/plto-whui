import {useState} from "react"
import {createRoot} from "react-dom/client"
import {saleStatus} from "@/bridge/sale-status"
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from "@/components/ui/table"
import {categoryIds,categoryNameError,categoryPath,mergeCategories,reorderCategories} from "@/lib/product-category"
import {ask} from "@/lib/ask"
import {AskHost} from "@/ui/AskHost"
import {NoticeProvider} from "@/components/ui/notice"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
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
const container=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,container,portal)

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
const initialCategories=[]
let nextId=0
function add(items,parent) {
  return items.reduce((sum,[name,count,children=[]])=>{
    const node={id:++nextId,parent,name,total:0}
    initialCategories.push(node)
    const own=start&&name!=="운영체제"?0:count
    node.total=own+add(children,node.id)
    return sum+node.total
  },0)
}
const classified=add(state==="empty"||state==="manage-empty"?[]:sample,null)
const total=start?2500:classified+386
const idOf=name=>initialCategories.find(c=>c.name===name)?.id
const initial={leaf:idOf("토너"),"closed-leaf":idOf("토너"),parent:idOf("용지"),zero:idOf("행사 상품"),partial:idOf("소모품"),manage:idOf("용지")}[state]??"all"
const statuses=["판매중","판매중","판매대기","판매중","일시품절","판매중","수정대기"]

const wait=ms=>new Promise(done=>setTimeout(done,ms))

function Preview() {
  const [categories,setCategories]=useState(initialCategories)
  const [busy,setBusy]=useState(state==="edit-saving"?idOf("토너"):null)
  const [error,setError]=useState(state==="edit-failed"||state==="manage-failed"?"그사이 분류가 바뀌었습니다. 새로 불러온 목록을 확인한 뒤 다시 시도해 주세요.":"")
  // 저장만 가짜다. 이름 검사와 순서 계산은 실제 코드를 쓴다.
  const pretend=async(id,run)=>{setBusy(id);setError("");await wait(400);setBusy(null);setCategories(run)}
  const edit=state==="readonly"?undefined:{busy,error,
    add:async(parent,name)=>{const wrong=categoryNameError(categories,parent,name);if(wrong) throw Error(wrong);await pretend("new",list=>[...list,{id:++nextId,parent,name,total:0}])},
    rename:(id,name)=>pretend(id,list=>list.map(c=>c.id===id?{...c,name}:c)),
    sort:(id,order)=>{setCategories(list=>reorderCategories(list,order));pretend(id,list=>list)},
    remove:async id=>{
      const item=categories.find(c=>c.id===id),ids=categoryIds(categories,id)
      const yes=await ask({title:`‘${item.name}’ 분류를 삭제할까요?`,body:`${ids.length>1?`하위 분류 ${ids.length-1}개도 함께 삭제됩니다. `:""}이 분류의 상품은 삭제되지 않고 분류가 없는 상품이 됩니다${item.total?`(지금 목록 기준 ${item.total.toLocaleString()}개)`:""}. 삭제한 분류는 되돌릴 수 없습니다.`,action:"삭제",destructive:true})
      if(!yes) return false
      await pretend(id,list=>mergeCategories(list,list.filter(c=>!ids.includes(c.id))))
      if(ids.includes(value)) change("all")
      return true
    }}
  const [value,change]=useState(initial)
  const [open,setOpen]=useState(!state.startsWith("closed"))
  const [status,setStatus]=useState(["loading","failed"].includes(state)?state:"ready")
  const [message,notify]=useState("")
  const [dragging,drag]=useState(state==="drag")
  const [saving,save]=useState(state==="saving"?idOf("토너"):null)
  const assign=id=>{drag(false);save(id);setTimeout(()=>{save(null);notify("「"+categories.find(c=>c.id===id).name+"」에 넣었습니다. (예시: 실제로 저장하지 않습니다)")},900)}
  const [type,setType]=useState("마스터상품")
  const count=value==="all"?total:categories.find(c=>c.id===value)?.total??0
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
      edit}} tabs={<TypeTabs search={search}/>}>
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
createRoot(container).render(<PortalContainerContext.Provider value={portal}><NoticeProvider><AskHost/><Preview/></NoticeProvider></PortalContainerContext.Provider>)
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

// 고치는 상태는 실제 버튼과 메뉴를 눌러 간다.
const row=name=>container.querySelector(`[data-category="${idOf(name)}"]`)
const folder=name=>shadow.querySelector(`[data-folder="${idOf(name)}"]`)
const press=(el,key,more={})=>el.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true,cancelable:true,composed:true,...more}))
const menuOf=el=>el.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,composed:true}))
const pickItem=text=>[...shadow.querySelectorAll("[role=menuitem]")].find(el=>el.textContent.includes(text)).click()
const typeName=text=>{
  const field=shadow.querySelector("input[aria-label*='이름']")
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,text)
  field.dispatchEvent(new Event("input",{bubbles:true,composed:true}))
}
const button=label=>shadow.querySelector(`button[aria-label="${label}"]`).click()
const openManage=()=>button("분류 관리")
const steps={
  "edit-menu":[()=>menuOf(row("소모품"))],
  "edit-root":[()=>button("대분류 추가")],
  "edit-add":[()=>menuOf(row("소모품")),()=>pickItem("하위 분류 추가"),()=>typeName("라벨")],
  "edit-rename":[()=>press(row("소모품"),"F2")],
  "edit-invalid":[()=>press(row("소모품"),"F2"),()=>typeName("입력장치")],
  "edit-delete":[()=>press(row("소모품"),"Delete")],
  "edit-sort":[()=>{
    row("입력장치").dispatchEvent(new DragEvent("dragstart",{bubbles:true,cancelable:true,composed:true,dataTransfer:new DataTransfer()}))
  },()=>{
    const to=row("프린터"),at=to.getBoundingClientRect()
    to.dispatchEvent(new DragEvent("dragover",{bubbles:true,cancelable:true,composed:true,clientY:at.top+2,dataTransfer:new DataTransfer()}))
  }],
  manage:[openManage],"manage-start":[openManage],"manage-failed":[openManage],
  "manage-empty":[openManage],
  "manage-add":[openManage,()=>folder("소모품").click(),()=>button("중분류 추가"),()=>typeName("라벨")],
  "manage-menu":[openManage,()=>folder("소모품").click(),()=>menuOf(folder("잉크"))],
  "manage-delete":[openManage,()=>press(folder("소모품"),"Delete")],
}[state]??[]
steps.forEach((step,i)=>setTimeout(step,300+i*250))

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
