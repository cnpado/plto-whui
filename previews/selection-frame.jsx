import {useState} from "react"
import {createRoot} from "react-dom/client"
import {Badge} from "@/components/ui/badge"
import {Button} from "@/components/ui/button"
import {Calendar} from "@/components/ui/calendar"
import {Checkbox} from "@/components/ui/checkbox"
import {ContextMenu,ContextMenuTrigger} from "@/components/ui/context-menu"
import {FilterChip} from "@/components/ui/filter-chip"
import {FieldError} from "@/components/ui/field-error"
import {Input} from "@/components/ui/input"
import {ListButton} from "@/components/ui/list-button"
import {RadioGroup,RadioItem} from "@/components/ui/radio-item"
import {Switch} from "@/components/ui/switch"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {CategoryPanel} from "@/ui/CategoryPanel"
import {DataTable} from "@/ui/DataTable"
import {RowContextMenuContent} from "@/ui/RowContextMenu"

const state=location.hash.slice(1)
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,container,portal)

const folders=[
  {id:1,parent:null,name:"소모품",total:695},{id:2,parent:1,name:"용지",total:173},{id:3,parent:2,name:"낱장",total:88},
  {id:4,parent:2,name:"롤",total:85},{id:5,parent:1,name:"토너",total:522},{id:6,parent:null,name:"입력장치",total:0},
]
function Folder() {
  const [value,change]=useState(2)
  return <div className="w-64" style={{height:256}}><CategoryPanel categories={folders} total={1284} value={value} onChange={change} onCollapse={()=>{}}/></div>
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
// 채운 면은 포커스 선을 1px 띄우고, 고른 칩은 안쪽에 밝은 선을 둔다.
function DarkFocus() {
  const [on,set]=useState(true)
  return <div className="flex flex-wrap items-center gap-3"><Button autoFocus>주 버튼</Button><Button variant="destructive">삭제</Button><FilterChip pressed>고른 칩</FilterChip>
    <label className="flex items-center gap-2"><Checkbox checked={on} onCheckedChange={v=>set(v===true)}/>고름</label><Switch aria-label="스위치 예시" checked={on} onCheckedChange={set}/></div>
}
function Radios({manual}) {
  const [picked,pick]=useState("직접 원복")
  return <div className="w-64"><RadioGroup manual={manual} aria-label="라디오 예시">{["직접 원복","날짜에 자동 원복","원복하지 않음"].map(name=><RadioItem key={name} checked={picked===name} onSelect={()=>pick(name)}>{name}</RadioItem>)}</RadioGroup>
    <p role="status" className="mt-2 px-2 text-label text-muted-foreground">고른 값: {picked}</p></div>
}
function Badges() {
  return <div className="flex flex-wrap gap-2">{[["완료","success"],["취소요청","danger"],["확인 필요","warning"],["진행 중","info"],["종료","muted"]].map(([name,tone])=><Badge key={name} tone={tone}>{name}</Badge>)}<Badge>마스터상품</Badge></div>
}
// 행을 우클릭한 메뉴. 열린 상태로 시작하고, 닫으면 다시 우클릭해 연다.
function RowMenu({detail,selected:count=1,link=true,offscreen=0}) {
  const [selected,pick]=useState(count)
  const product=detail==="상품 상세"
  const [done,say]=useState("")
  const action=(label)=>({label,disabled:false,click:()=>say(label+" · 예시라 실제로 열지 않습니다.")})
  const menu={row:{},detail:action(detail),add:null,shop:link?action("상품 페이지 열기"):null,selected,unit:product?"개":"건",offscreen:selected>1?offscreen:0,
    entries:product?[]:[{kind:"item",text:"주문 메모",enabled:true,run:()=>say("주문 메모")},{kind:"item",text:"관리번호 복사",enabled:true,run:()=>say("관리번호 복사")}]}
  const open=el=>{if(el&&!el.dataset.opened){el.dataset.opened="1";setTimeout(()=>el.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,clientX:24,clientY:56})),50)}}
  return <div style={{height:320}}><ContextMenu modal={false}>
    <ContextMenuTrigger asChild><div ref={open} className="face-panel rounded-lg p-3 text-table">예시 {product?"상품":"주문"} 1 · 여기를 우클릭</div></ContextMenuTrigger>
    <RowContextMenuContent menu={menu} onAction={()=>{}} onSelectOnly={()=>pick(1)}/>
  </ContextMenu><p role="status" className="absolute bottom-3 text-label text-muted-foreground">{done}</p></div>
}
const views={"focus-error":<div className="grid gap-3">
    <Input aria-label="입력 예시" placeholder="일반 입력"/>
    <label className="grid gap-1">할인율<Input autoFocus defaultValue="120" aria-invalid aria-describedby="rate-hint"/>
      <FieldError id="rate-hint">100보다 작은 값을 입력하세요.</FieldError></label>
    <Button variant="outline">Tab으로 이동</Button></div>,contrast:<div className="space-y-3"><Input placeholder="상품명이나 관리코드" aria-label="일반 검색"/>
    <div className="face-panel rounded-lg bg-background p-3"><Input placeholder="분류 찾기" aria-label="패널 검색"/></div>
    <Button variant="destructive">삭제</Button></div>,saving:<div className="flex flex-wrap gap-3"><Button loading={false}>상품 12개 저장</Button><Button loading>상품 12개 저장</Button><Button loading={false} disabled>상품 12개 저장</Button></div>,"menu-order":<RowMenu detail="주문 상세"/>,"menu-many":<RowMenu detail="주문 상세" selected={3}/>,"menu-product":<RowMenu detail="상품 상세"/>,"menu-outside":<RowMenu detail="상품 상세" selected={5} offscreen={2}/>,"menu-nolink":<RowMenu detail="상품 상세" link={false}/>,folder:<Folder/>,chips:<Chips/>,date:<Dates/>,cards:<Cards/>,table:<Rows/>,"table-all":<Rows all/>,checkbox:<Boxes/>,focus:<Focus/>,"focus-dark":<DarkFocus/>,radio:<Radios/>,"radio-manual":<Radios manual/>,badge:<Badges/>}
createRoot(container).render(<PortalContainerContext.Provider value={portal}><div className="relative bg-background p-4 text-foreground">{views[state]}</div></PortalContainerContext.Provider>)
new ResizeObserver(()=>parent.postMessage({type:"preview-size",height:Math.ceil(container.getBoundingClientRect().height)+24},"*")).observe(container)
