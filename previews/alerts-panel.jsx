// 클레임과 메모를 한 자리에 모은 「알림」 시안(2026-12-31). 실제 부품과 색을 쓰되 아직 실제 화면에는 연결하지 않았다.
import {useState} from "react"
import BellShapes from "@hugeicons/core-free-icons/Notification01Icon"
import {ChevronRight,PackageX,Phone,Plus,TriangleAlert,WifiOff,X} from "@/components/icons"
import {Alert,AlertDescription} from "@/components/ui/alert"
import {Button} from "@/components/ui/button"
import {EmptyMessage} from "@/components/ui/empty-message"
import {FilterChip} from "@/components/ui/filter-chip"
import {SearchInput} from "@/components/ui/input"
import {ListButton} from "@/components/ui/list-button"
import {Switch} from "@/components/ui/switch"
import {timeText} from "@/lib/date"
import {LATE_DAYS,daysLabel,groupClaims} from "@/lib/claims"
import {cn} from "@/lib/utils"
import {ClaimMenu} from "@/ui/ClaimMenu"
import {MemoFooter,MemoHeader,MemoSheet} from "@/ui/MemoSheet"
import {MemoIcon} from "@/ui/MemoImportant"
import {MemoTabButton} from "@/ui/MemoTabButton"
import {PanelTabs} from "@/ui/PanelHeader"
import {RecheckRow} from "@/ui/Recheck"
import {StatusBadge} from "@/ui/StatusBadge"
import {FreshMark,WorkButton,WorkCount} from "@/ui/WorkCount"
import {claims,freshClaims,memos,rechecks} from "./alerts-fixture"

const Bell=props=><svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>{BellShapes.map(([Tag,{key,...a}])=><Tag key={key} {...a} strokeWidth={2}/>)}</svg>

/** 세 곳의 목록이 모두 같은 줄을 쓴다: 아이콘, 무엇, 누구·어디, 내용, 시각. */
function Row({icon,title,detail,right,text,meta,fresh,urgent,action}){
  return <div className="rounded-lg hover:bg-row-hover">
    <ListButton className="w-full items-start gap-2 whitespace-normal hover:bg-transparent">
      <span className="flex h-5 shrink-0 items-center">{icon}</span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex h-5 items-center gap-2">
          <strong className="truncate font-semibold">{title}</strong>
          {detail && <span className="min-w-0 flex-1 truncate text-table text-muted-foreground">{detail}</span>}
          {fresh && <FreshMark urgent={urgent}/>}
          <span className="ml-auto shrink-0 text-label text-muted-foreground tabular-nums">{right}</span>
        </span>
        {text && <span className="line-clamp-2 text-table break-keep">{text}</span>}
        <span className="flex items-center gap-2 type-help">{meta}</span>
      </span>
    </ListButton>
    {action && <div className="pr-2 pb-2 pl-8">{action}</div>}
  </div>
}
const Group=({title,note,count,children})=><section aria-label={title}>
  <p className="flex items-baseline gap-2 px-2 py-1 text-label font-medium">{title} <span className="text-muted-foreground tabular-nums">{count}</span>
    {note && <span className="ml-auto text-caption font-normal text-muted-foreground">{note}</span>}</p>
  {children}
</section>

const ClaimRow=({c})=><Row icon={<PackageX className={cn("size-4",c.urgent?"text-danger-fg":"text-muted-foreground")}/>}
  title={c.product} right={<span className={c.urgent&&c.days>=LATE_DAYS?"font-semibold text-danger-fg":undefined}>{daysLabel(c.days)}</span>}
  fresh={freshClaims.includes(c.id)} urgent={c.urgent}
  meta={<><StatusBadge tone={c.urgent?"danger":"warning"}>{c.status}{c.stop&&" · 출고 전"}</StatusBadge><span className="truncate">{c.shop}</span></>}/>

const MemoRow=({m,confirm})=><Row icon={<MemoIcon level={m.level}/>} title={m.title} detail={m.detail} right={timeText(m.at).replace(/^.*\) /,"")}
  text={m.text} fresh={m.fresh} urgent
  meta={<>{m.status && <StatusBadge tone={m.status[1]}>{m.status[0]}</StatusBadge>}{m.wait && <span className="text-memo-open-fg">{m.wait}</span>}
    <span className="truncate">{m.kind==="일반"?"":m.kind+" · "}{m.by}</span></>}
  action={confirm && <Button size="xs" variant="outline" onClick={confirm}>확인했습니다</Button>}/>

function Claims({failed}){
  const {urgent,open}=groupClaims(claims)
  const [on,setOn]=useState(true)
  return <>
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-2 py-3">
      {failed && <div className="px-2"><Alert variant="warning"><AlertDescription>최근 상태를 확인하지 못해 이전 목록을 보여 줍니다.</AlertDescription></Alert></div>}
      <Group title="먼저 확인" count={urgent.length} note={`출고 전 취소, 지연·보류, ${LATE_DAYS}일 이상`}>{urgent.map(c=><ClaimRow key={c.id} c={c}/>)}</Group>
      <Group title="처리할 클레임" count={open.length}>{open.map(c=><ClaimRow key={c.id} c={c}/>)}</Group>
      <Group title="주문재확인" count={rechecks.length} note="쇼핑몰 상태 확인 필요">{rechecks.map(r=><RecheckRow key={r.id} item={r} onPick={()=>{}}/>)}</Group>
    </div>
    <MemoFooter><div className="flex h-8 items-center justify-between">
      <label className="flex cursor-pointer items-center gap-2 text-label"><Switch checked={on} onCheckedChange={setOn} aria-label="새 클레임이 들어오면 알림"/>새 클레임 알림</label>
      <Button variant="outline" size="sm">클레임주문 관리<ChevronRight/></Button>
    </div></MemoFooter>
  </>
}

const kinds=["전체","일반","전화상담","주문","상품"]
function Memos({start="전체",offline}){
  const [kind,pick]=useState(start),[query,search]=useState("")
  const list=memos.filter(m=>(kind==="전체"||m.kind===kind)&&[m.title,m.detail,m.text,m.by].join(" ").includes(query.trim()))
  const top=list.filter(m=>m.level==="notice"||m.level==="pinned"), rest=list.filter(m=>!top.includes(m))
  return <>
    <div className="shrink-0 space-y-2 px-4 pt-3 pb-2">
      <SearchInput aria-label="메모 검색" placeholder="이름, 연락처, 주문번호, 내용" value={query} onValueChange={search}/>
      <div className="flex flex-wrap gap-1">{kinds.map(k=><FilterChip key={k} pressed={kind===k} onPressedChange={()=>pick(k)}>{k}</FilterChip>)}</div>
      {offline && <Alert variant="warning"><AlertDescription>사내 메모 서버에 연결하지 못해 이전 목록을 보여 줍니다.</AlertDescription></Alert>}
    </div>
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-2 pb-3">
      {top.length>0 && <Group title="고정" count={top.length}>{top.map(m=><MemoRow key={m.id} m={m}/>)}</Group>}
      {rest.length>0 && <Group title="최근 메모" count={rest.length}>{rest.map(m=><MemoRow key={m.id} m={m}/>)}</Group>}
      {!list.length && <EmptyMessage>일치하는 메모가 없습니다.</EmptyMessage>}
    </div>
    <MemoFooter><div className="flex h-8 items-center justify-end gap-2">
      <Button variant="outline"><Phone/>전화</Button><Button disabled={offline}><Plus/>새 메모</Button>
    </div></MemoFooter>
  </>
}

function Todo({empty,seen,confirm}){
  const urgent=groupClaims(claims).urgent, mine=rechecks.filter(r=>r.owner?.mine), notes=memos.filter(m=>m.todo&&!seen.includes(m.id))
  if(empty) return <div className="flex-1 pt-6"><EmptyMessage>지금 확인할 것이 없습니다.</EmptyMessage></div>
  return <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-2 py-3">
    <Group title="클레임" count={urgent.length+mine.length}>
      {urgent.map(c=><ClaimRow key={c.id} c={c}/>)}
      {mine.map(r=><RecheckRow key={r.id} item={r} onPick={()=>{}}/>)}
    </Group>
    {notes.length>0 && <Group title="메모" count={notes.length}>{notes.map(m=><MemoRow key={m.id} m={m}
      confirm={["notice","mention"].includes(m.level)?()=>confirm(m.id):undefined}/>)}</Group>}
  </div>
}
const total=seen=>groupClaims(claims).urgent.length+1+memos.filter(m=>m.todo&&!seen.includes(m.id)).length

/** 줄 끝 버튼 하나와 그 아래로 펼치는 패널 하나 */
export function Alerts({state}){
  const empty=state==="empty", failed=state==="claim-failed", offline=state==="memo-offline"
  const [open,show]=useState(!state.startsWith("button")), [seen,setSeen]=useState([])
  const [tab,setTab]=useState(state.startsWith("memo")?"memo":state.startsWith("claim")?"claim":"todo")
  const count=empty||state==="button-none"?0:total(seen)
  const mark=on=>on&&<TriangleAlert className="size-4 text-warning-fg"/>
  return <>
    <nav aria-label="업무 탭" className="fixed top-0 right-0 left-0 flex h-10 items-center justify-end bg-muted text-table text-muted-foreground">
      <WorkButton label="알림" icon={<Bell className="size-4"/>} count={count} urgent fresh={!open&&state==="button-new"} aria-expanded={open} onClick={()=>show(!open)}>
        {state==="button-problem" && <WifiOff className="size-4 text-warning-fg"/>}
      </WorkButton>
    </nav>
    {open && <MemoSheet aria-label="알림">
      <MemoHeader>
        <strong className="type-section flex-1">알림</strong>
        <Button variant="ghost" size="icon-sm" aria-label="닫기" onClick={()=>show(false)}><X/></Button>
      </MemoHeader>
      <div className="flex h-9 shrink-0 px-4">
        <PanelTabs title="알림" value={tab} onChange={setTab} tabs={[
          {id:"todo",label:"확인할 것",indicator:<WorkCount count={count} urgent fresh={false}/>},
          {id:"claim",label:"클레임",indicator:mark(failed)||<WorkCount count={empty?0:claims.length} urgent={false} fresh={false}/>},
          {id:"memo",label:"메모",indicator:mark(offline)},
        ]}/>
      </div>
      {tab==="todo"?<Todo empty={empty} seen={seen} confirm={id=>setSeen(old=>[...old,id])}/>
        :tab==="claim"?<Claims failed={failed}/>
        :<Memos offline={offline} start={state==="memo-phone"?"전화상담":"전체"}/>}
    </MemoSheet>}
  </>
}

const tabs=["신규주문","출고관리","쇼핑몰 상품 관리","문의","클레임주문 관리","통합 출고 관리","SKU상품 관리","재고 관리"]
function Strip({title,children}){
  return <section className="space-y-2">
    <h3 className="type-label">{title}</h3>
    <div className="flex h-10 items-center gap-1 overflow-hidden bg-muted pl-3 text-table text-muted-foreground">
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">{tabs.map((t,i)=><span key={t}
        className={cn("flex h-8 w-36 shrink-0 items-center rounded-md px-3",i===0&&"bg-background font-semibold text-foreground")}>{t}</span>)}</div>
      <div className="flex h-7 shrink-0 items-center overflow-hidden rounded-md bg-background text-foreground">
        {["퀵등록","퀵수집","판매자센터"].map(t=><Button key={t} variant="ghost" size="sm" className="h-full rounded-none">{t}</Button>)}</div>
      {children}
    </div>
  </section>
}
/** 같은 폭에서 업무 탭이 몇 개 보이는지 견준다. */
export function Compare(){
  const noop=()=>{}
  return <div className="space-y-6 bg-background p-4 text-body text-foreground">
    <Strip title="지금"><div className="ml-2 flex h-full shrink-0 pr-3">
      <ClaimMenu claims={claims} seen={null} fresh={0} failed={false} open={false} onOpenChange={noop} onPick={noop} onScreen={noop} alerts onAlerts={noop} rechecks={rechecks} onRecheck={noop}/>
      <MemoTabButton open={false} count={3} fresh={false} tagged={0} alert={false} onToggle={noop} onDismiss={noop}/>
    </div></Strip>
    <Strip title="시안"><div className="ml-2 h-full shrink-0">
      <WorkButton label="알림" icon={<Bell className="size-4"/>} count={total([])} urgent fresh={false}/>
    </div></Strip>
  </div>
}
