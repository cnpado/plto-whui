// 클레임과 메모를 한 자리에 모은 「알림」 시안(2026-12-31). 네 단계의 위계로 나누고 빨강은 1단계에만 쓴다. 실제 부품과 색을 쓰되 아직 실제 화면에는 연결하지 않았다.
import {useState} from "react"
import BellShapes from "@hugeicons/core-free-icons/Notification01Icon"
import {ChevronDown,ChevronRight,ChevronUp,OctagonAlert,PackageX,Phone,Plus,TriangleAlert,WifiOff,X} from "@/components/icons"
import {Alert,AlertDescription} from "@/components/ui/alert"
import {Button} from "@/components/ui/button"
import {Callout} from "@/components/ui/callout"
import {EmptyMessage} from "@/components/ui/empty-message"
import {FilterChip} from "@/components/ui/filter-chip"
import {SearchInput} from "@/components/ui/input"
import {ListButton} from "@/components/ui/list-button"
import {Switch} from "@/components/ui/switch"
import {timeText} from "@/lib/date"
import {ORDER_STATUS,orderStatusValue} from "@/bridge/order-status"
import {LATE_DAYS,daysLabel} from "@/lib/claims"
import {cn} from "@/lib/utils"
import {ClaimMenu,ClaimNotice} from "@/ui/ClaimMenu"
import {StopNotice} from "@/ui/ClaimStop"
import {MemoFooter,MemoHeader,MemoSheet} from "@/ui/MemoSheet"
import {MemoIcon} from "@/ui/MemoImportant"
import {MemoTabButton} from "@/ui/MemoTabButton"
import {PanelTabs} from "@/ui/PanelHeader"
import {RecheckRow} from "@/ui/Recheck"
import {StatusBadge} from "@/ui/StatusBadge"
import {FreshMark,WorkButton,WorkCount} from "@/ui/WorkCount"
import {claims,freshClaims,memos,rechecks} from "./alerts-fixture"

const Bell=props=><svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>{BellShapes.map(([Tag,{key,...a}])=><Tag key={key} {...a} strokeWidth={2}/>)}</svg>

/** 1 지금 멈출 주문, 2 계속 확인할 것, 3 순서대로 처리, 4 회수를 기다리는 중 */
const stepOf=c=>c.stop?1:c.urgent?2:ORDER_STATUS[c.status]?.level==="progress"?4:3
const claimsIn=step=>claims.filter(c=>stepOf(c)===step).sort((a,b)=>b.days-a.days)
const memosIn=(step,list=memos)=>list.filter(m=>m.step===step)

/** 클레임과 메모가 같은 줄을 쓴다: 아이콘, 무엇, 시각, 내용, 누구·어디. 끝내는 동작은 오른쪽 아래 한 자리에 둔다. */
function Row({icon,title,detail,right,text,meta,fresh,quiet,action}){
  return <div className="relative rounded-lg hover:bg-row-hover">
    <ListButton className="w-full items-start gap-2 whitespace-normal hover:bg-transparent">
      <span className="flex h-5 shrink-0 items-center">{icon}</span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex h-5 items-center gap-2">
          <strong className={cn("truncate",quiet?"font-normal":"font-semibold")}>{title}</strong>
          {detail && <span className="min-w-0 flex-1 truncate text-table text-muted-foreground">{detail}</span>}
          {fresh && <FreshMark urgent={false}/>}
          <span className="ml-auto shrink-0 text-label text-muted-foreground tabular-nums">{right}</span>
        </span>
        {text && <span className={cn("text-table break-keep",quiet?"line-clamp-1 text-muted-foreground":"line-clamp-2")}>{text}</span>}
        <span className={cn("flex min-h-6 items-center gap-2 type-help",action&&"pr-28")}>{meta}</span>
      </span>
    </ListButton>
    {action && <div className="absolute right-2 bottom-2">{action}</div>}
  </div>
}

/** 1단계. 붉은 면과 검은 버튼은 여기에만 쓴다. */
const StopCard=({c})=><section aria-label="지금 멈출 주문" className="space-y-3 rounded-lg bg-danger-bg p-4">
  <div className="flex gap-2">
    <OctagonAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-danger-fg"/>
    <div className="min-w-0 flex-1 space-y-1">
      <strong className="type-section block">출고하지 말고 먼저 확인하세요</strong>
      <span className="line-clamp-2">{c.product}</span>
      <span className="block text-table">{c.status} · {c.shop} · {daysLabel(c.days)}</span>
    </div>
  </div>
  <Button className="w-full">취소요청 확인</Button>
</section>

const Group=({title,note,count,strong,children})=><section aria-label={title}>
  <p className={cn("flex items-baseline gap-2 px-2 pb-1",strong?"type-section":"text-label font-medium text-muted-foreground")}>{title}
    <span className="text-muted-foreground tabular-nums">{count}</span>
    {note && <span className="ml-auto text-caption font-normal text-muted-foreground">{note}</span>}</p>
  {children}
</section>

/** 4단계. 접어 두고 건수만 보인다. */
function Later({title,count,forced,children}){
  const [on,show]=useState(false),open=on||forced
  if(!count) return null
  return <section aria-label={title}>
    <ListButton className="w-full text-label text-muted-foreground" aria-expanded={open} onClick={()=>show(!on)}>
      {title} <span className="tabular-nums">{count}</span><span className="ml-auto">{open?<ChevronUp/>:<ChevronDown/>}</span></ListButton>
    {open && children}
  </section>
}

const ClaimRow=({c,quiet})=><Row quiet={quiet} icon={<PackageX className="size-4 text-muted-foreground"/>}
  title={c.product} right={<span className={cn(!quiet&&c.days>=LATE_DAYS&&"font-semibold text-foreground")}>{daysLabel(c.days)}</span>}
  fresh={freshClaims.includes(c.id)}
  meta={<><StatusBadge {...orderStatusValue(c.status)}/><span className="truncate">{c.shop}</span></>}/>

const MemoRow=({m,onEnd,quiet})=><Row quiet={quiet} icon={<MemoIcon level={m.level} className={quiet?"text-muted-foreground":"text-foreground"}/>}
  title={m.title} detail={m.detail} right={timeText(m.at).replace(/^.*\) /,"")} text={m.text} fresh={m.fresh}
  meta={<span className="truncate">{m.kind==="일반"?"":m.kind+" · "}{m.by}</span>}
  action={onEnd && m.end && <Button size="xs" variant="outline" onClick={()=>onEnd(m.id)}>{m.end}</Button>}/>

const list="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-2 py-3"
function Claims({failed}){
  const [on,setOn]=useState(true)
  return <>
    <div className={list}>
      {failed && <div className="px-2"><Alert variant="warning"><AlertDescription>최근 상태를 확인하지 못해 이전 목록을 보여 줍니다.</AlertDescription></Alert></div>}
      {claimsIn(1).map(c=><StopCard key={c.id} c={c}/>)}
      <Group strong title="계속 확인할 클레임" count={claimsIn(2).length} note={`지연·보류, ${LATE_DAYS}일 이상`}>{claimsIn(2).map(c=><ClaimRow key={c.id} c={c}/>)}</Group>
      <Group title="순서대로 처리" count={claimsIn(3).length}>{claimsIn(3).map(c=><ClaimRow key={c.id} c={c}/>)}</Group>
      <Group title="주문재확인" count={rechecks.length} note="쇼핑몰 상태 확인 필요">{rechecks.map(r=><RecheckRow key={r.id} item={r} onPick={()=>{}}/>)}</Group>
      <Later title="회수를 기다리는 중" count={claimsIn(4).length}>{claimsIn(4).map(c=><ClaimRow key={c.id} c={c} quiet/>)}</Later>
    </div>
    <MemoFooter><div className="flex h-8 items-center justify-between">
      <label className="flex cursor-pointer items-center gap-2 text-label"><Switch checked={on} onCheckedChange={setOn} aria-label="새 클레임이 들어오면 알림"/>새 클레임 알림</label>
      <Button variant="outline" size="sm">클레임주문 관리<ChevronRight/></Button>
    </div></MemoFooter>
  </>
}

const kinds=["전체","일반","전화상담","주문","상품"]
function Memos({start="전체",offline,seen,end}){
  const [kind,pick]=useState(start),[query,search]=useState("")
  const found=memos.filter(m=>!seen.includes(m.id)&&(kind==="전체"||m.kind===kind)&&[m.title,m.detail,m.text,m.by].join(" ").includes(query.trim()))
  const [two,three,four]=[2,3,4].map(step=>memosIn(step,found))
  return <>
    <div className="shrink-0 space-y-2 px-4 pt-3">
      <SearchInput aria-label="메모 검색" placeholder="이름, 연락처, 주문번호, 내용" value={query} onValueChange={search}/>
      <div className="flex flex-wrap gap-1">{kinds.map(k=><FilterChip key={k} pressed={kind===k} onPressedChange={()=>pick(k)}>{k}</FilterChip>)}</div>
      {offline && <Alert variant="warning"><AlertDescription>사내 메모 서버에 연결하지 못해 이전 목록을 보여 줍니다.</AlertDescription></Alert>}
    </div>
    <div className={list}>
      {two.length>0 && <Group strong title="계속 확인할 메모" count={two.length}>{two.map(m=><MemoRow key={m.id} m={m} onEnd={offline?undefined:end}/>)}</Group>}
      {three.length>0 && <Group title="일반·전화 메모" count={three.length}>{three.map(m=><MemoRow key={m.id} m={m}/>)}</Group>}
      <Later title="주문·상품을 조회할 때 볼 메모" count={four.length} forced={!!query.trim()||["주문","상품"].includes(kind)}>{four.map(m=><MemoRow key={m.id} m={m} quiet/>)}</Later>
      {!found.length && <EmptyMessage>일치하는 메모가 없습니다.</EmptyMessage>}
    </div>
    <MemoFooter><div className="flex h-8 items-center justify-end gap-2">
      <Button variant="outline"><Phone/>전화</Button><Button disabled={offline}><Plus/>새 메모</Button>
    </div></MemoFooter>
  </>
}

function Todo({empty,calm,seen,end}){
  const kept=claimsIn(2), notes=memosIn(2).filter(m=>!seen.includes(m.id))
  if(empty) return <div className="flex-1 pt-6"><EmptyMessage>지금 확인할 것이 없습니다.</EmptyMessage></div>
  return <div className={list}>
    {!calm && claimsIn(1).map(c=><StopCard key={c.id} c={c}/>)}
    <Group strong title="계속 확인할 것" count={kept.length+notes.length} note="끝날 때까지 남습니다">
      {kept.map(c=><ClaimRow key={c.id} c={c}/>)}
      {notes.map(m=><MemoRow key={m.id} m={m} onEnd={end}/>)}
    </Group>
  </div>
}
/** 버튼 숫자는 1·2단계만 센다. */
const total=(seen,calm)=>(calm?0:claimsIn(1).length)+claimsIn(2).length+memosIn(2).filter(m=>!seen.includes(m.id)).length

/** 줄 끝 버튼 하나와 그 아래로 펼치는 패널 하나 */
export function Alerts({state}){
  const empty=state==="empty", failed=state==="claim-failed", offline=state==="memo-offline"
  const calm=state.endsWith("calm")||state==="memo-callout"||state==="claim-notice", popup=["stop-notice","memo-callout","claim-notice"].includes(state)
  const [open,show]=useState(!state.startsWith("button")&&!popup), [seen,setSeen]=useState([])
  const [shown,pop]=useState(popup)
  const end=id=>setSeen(old=>[...old,id])
  const [tab,setTab]=useState(state.startsWith("memo")?"memo":state.startsWith("claim")?"claim":"todo")
  const count=empty||state==="button-none"?0:total(seen,calm)
  const mark=on=>on&&<TriangleAlert className="size-4 text-warning-fg"/>
  return <>
    <nav aria-label="업무 탭" className="fixed top-0 right-0 left-0 flex h-10 items-center justify-end bg-muted text-table text-muted-foreground"><div className="relative h-full">
      <WorkButton label="알림" icon={<Bell className="size-4"/>} count={count} urgent={!calm} fresh={!open&&(state==="button-new"||popup&&state!=="claim-notice")} aria-expanded={open} onClick={()=>show(!open)}>
        {state==="button-problem" && <WifiOff className="size-4 text-warning-fg"/>}
      </WorkButton>
      {state==="memo-callout" && shown && !open && <Callout onClick={()=>show(true)} onClose={()=>pop(false)}>나를 태그한 메모가 있습니다</Callout>}
    </div></nav>
    {state==="stop-notice" && shown && <StopNotice claims={claimsIn(1)} onOpen={()=>{pop(false);show(true)}} onConfirm={()=>pop(false)}/>}
    {state==="claim-notice" && shown && <ClaimNotice claims={claimsIn(3).filter(c=>freshClaims.includes(c.id))} duration={0} onOpen={()=>{pop(false);setTab("claim");show(true)}} onClose={()=>pop(false)}/>}
    {open && <MemoSheet aria-label="알림">
      <MemoHeader>
        <strong className="type-section flex-1">알림</strong>
        <Button variant="ghost" size="icon-sm" aria-label="닫기" onClick={()=>show(false)}><X/></Button>
      </MemoHeader>
      <div className="flex h-9 shrink-0 px-4">
        <PanelTabs title="알림" value={tab} onChange={setTab} tabs={[
          {id:"todo",label:"확인할 것",indicator:<WorkCount count={count} urgent={!calm} fresh={false}/>},
          {id:"claim",label:"클레임",indicator:mark(failed)},
          {id:"memo",label:"메모",indicator:mark(offline)},
        ]}/>
      </div>
      {tab==="todo"?<Todo empty={empty} calm={calm} seen={seen} end={end}/>
        :tab==="claim"?<Claims failed={failed}/>
        :<Memos offline={offline} seen={seen} end={end} start={state==="memo-phone"?"전화상담":"전체"}/>}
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
      <MemoTabButton open={false} count={memosIn(2).length} fresh={false} tagged={0} alert={false} onToggle={noop} onDismiss={noop}/>
    </div></Strip>
    <Strip title="시안"><div className="ml-2 h-full shrink-0">
      <WorkButton label="알림" icon={<Bell className="size-4"/>} count={total([],false)} urgent fresh={false}/>
    </div></Strip>
  </div>
}

const levels=[
  {n:1,title:"즉각 처리",about:"하던 일을 멈추고 확인합니다.",show:["확인할 때까지 남는 알림","버튼에 빨간 숫자","패널 맨 위 붉은 면"]},
  {n:2,title:"계속 인지",about:"끝날 때까지 잊지 않아야 합니다.",show:["새 태그와 공지만 말풍선 한 번","버튼에 검은 숫자","‘확인할 것’에 끝날 때까지"]},
  {n:3,title:"순서대로 처리",about:"급하지 않으니 시간이 날 때 처리합니다.",show:["새 클레임만 8초 알림","숫자에 세지 않음","클레임·메모 탭에만"]},
  {n:4,title:"조회할 때 확인",about:"주문이나 상품을 열면 저절로 보입니다.",show:["알리지 않음","숫자에 세지 않음","탭 맨 아래에 접어 둠"]},
]
const None=()=><p className="px-2 py-2 text-table text-muted-foreground">없음</p>
/** 단계마다 무엇이 들어가고 어떻게 보이는지 한 장에 놓는다. 아래로 갈수록 면과 글자가 옅어진다. */
export function Levels(){
  const cols="grid grid-cols-[208px_minmax(0,1fr)_minmax(0,1fr)_240px] gap-6"
  return <div className="space-y-2 bg-background p-4 text-body text-foreground">
    <div className={cn(cols,"type-label px-4 text-muted-foreground")}><span>단계</span><span className="px-2">클레임</span><span className="px-2">메모</span><span>표시 방법</span></div>
    {levels.map(({n,title,about,show})=>{
      const quiet=n===4, shownClaims=claimsIn(n), shownMemos=memosIn(n)
      return <section key={n} aria-label={title} className={cn(cols,"rounded-lg p-4",n===1&&"bg-danger-bg",n===2&&"face-panel bg-background")}>
        <div className="space-y-1">
          <h3 className={cn(n<3?"type-section":"type-label",quiet&&"text-muted-foreground")}><span className={cn("mr-2 tabular-nums",n===1?"text-danger-fg":"text-muted-foreground")}>{n}</span>{title}</h3>
          <p className={cn("text-table break-keep",n>1&&"text-muted-foreground")}>{about}</p>
        </div>
        <div>{shownClaims.map(c=><ClaimRow key={c.id} c={c} quiet={quiet}/>)}
          {n===3 && rechecks.slice(0,1).map(r=><RecheckRow key={r.id} item={r} onPick={()=>{}}/>)}</div>
        <div>{shownMemos.length?shownMemos.map(m=><MemoRow key={m.id} m={m} quiet={quiet} onEnd={n===2?()=>{}:undefined}/>):<None/>}</div>
        <ul className={cn("space-y-1 text-table break-keep",quiet&&"text-muted-foreground")}>{show.map(s=><li key={s}>{s}</li>)}</ul>
      </section>
    })}
  </div>
}
