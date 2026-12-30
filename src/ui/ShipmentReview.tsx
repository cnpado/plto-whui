import { Fragment, useState } from "react"
import { ChevronDown, ChevronUp, Search } from "@/components/icons"
import { BranchLine } from "@/components/ui/branch-line"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { PhoneLink } from "./ContactActions"
import { tableHeadClass } from "./DataTable"
import { StatusBadge } from "./StatusBadge"
import { EmptyMessage } from "@/components/ui/empty-message"
import { cn, formatCount } from "@/lib/utils"
import type { Parcel } from "@/lib/split-shipment"
import { candidateScore, differences, goodsDifferences, reviewOrders, type Bundle, type Label, type Recipient, type Round } from "@/lib/shipment"
import { Alert, AlertTitle } from "@/components/ui/alert"

function contains(r: Recipient, query: string, id?: string) {
  return [r.name, r.phone, r.address, r.product, r.shop, id].some(value =>
    value?.toLowerCase().replace(/[\s-]/g,"").includes(query.toLowerCase().replace(/[\s-]/g,"")))
}

function RecipientCells({ item }: {item: Recipient}) {
  return <>
    <td className="px-(--table-cell-x) py-2">
      <p className="truncate font-medium" title={item.name}>{item.name || "이름 없음"}</p>
      <p className="text-label text-muted-foreground tabular-nums">{item.phone?<PhoneLink value={item.phone}/>:"연락처 없음"}</p>
    </td>
    <td className="px-(--table-cell-x) py-2"><p className="line-clamp-2 break-words" title={item.address}>{item.address || "주소 없음"}</p></td>
    <td className="px-(--table-cell-x) py-2">
      <p className="line-clamp-2 break-words" title={item.product}>{item.product || "상품명 없음"}</p>
      {item.shop && <p className="truncate text-label text-muted-foreground">{item.shop}</p>}
    </td>
  </>
}

/** 같은 항목을 같은 줄에 놓고 다른 값만 강조한다. */
function Comparison({ row, group }: { row:Label; group:Bundle }) {
  const different = differences(group,row)
  const lines = [["수령자",row.name,group.name],["전화번호",row.phone,group.phone],["주소",row.address,group.address],["상품",row.product,group.product],
    ...(row.itemCount && group.cjItem ? [["수량",row.itemCount+"개",group.cjItem.count+"개"]] : [])]
  return <table className="w-full table-fixed text-left">
    <thead><tr className="text-label text-muted-foreground">
      <th className="w-20 py-1 font-medium"><span className="sr-only">항목</span></th>
      <th className="py-1 pr-4 font-medium">택배사 송장</th><th className="py-1 font-medium">플토 묶음 {group.id}</th>
    </tr></thead>
    <tbody>{lines.map(([label,a,b])=><tr key={label} className="align-top">
      <th className="py-1 font-normal text-muted-foreground">{label}</th>
      {[a,b].map((value,i)=><td key={i} className={cn("break-words py-1 pr-4",different.includes(label) && "font-medium text-warning-fg")}>{value || "없음"}</td>)}
    </tr>)}</tbody>
  </table>
}

type CandidateFilter = { query: string; all: boolean }
function Candidates({ pending, row, choose, busy, packages, filter, update }: {
  filter: CandidateFilter; update: (filter: CandidateFilter) => void
  packages:Map<string,Parcel>
  pending: Bundle[]; row: Label; choose: (id:string)=>void; busy:boolean
}) {
  const { query, all } = filter
  const setQuery = (text: string) => update({ ...filter, query: text })
  const matches = pending.filter(g=>contains(g,query,g.id)).map(g=>({g,score:candidateScore(g,row),different:differences(g,row)}))
    .sort((a,b)=>b.score-a.score)
  // 연락처나 주소가 비슷한 주문만 먼저 보인다. 검색하면 전체에서 찾는다.
  const near = matches.filter(m=>m.score>=3)
  const shown = all || query || !near.length ? matches : near
  return <div>
    <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
      <p className="font-medium">이 송장을 연결할 주문을 고르세요</p>
      {(all || query || matches.length>3 && !near.length) && <Input type="search" aria-label="연결할 주문 검색" className="max-w-64" placeholder="수령자, 주소, 상품, 묶음번호" value={query} onChange={e=>setQuery(e.target.value)} />}
    </div>
    <ul aria-label="연결할 주문 후보" className="divide-y divide-border">
      {!matches.length && <li><EmptyMessage className="py-3">{query ? "일치하는 주문이 없습니다. 다른 수령자나 묶음번호로 찾아보세요." : "남은 주문이 없습니다."}</EmptyMessage></li>}
      {shown.map(({g,different})=><li key={g.id} className="flex items-center gap-4 py-3">
        <div className="min-w-0 flex-1 break-words">
          <p><span className="font-medium">{g.name}</span> <span className="text-muted-foreground tabular-nums">{g.phone}</span></p>
          <p>{g.address}</p>
          <p>{g.product}{g.cjItem && ", "+g.cjItem.count+"개"}{g.addOn && ", 추가구매 "+g.addOn}</p>
          <p className="text-label text-muted-foreground tabular-nums">{g.shop} {g.id}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Button size="sm" variant="outline" disabled={busy} aria-label={`${g.name} · ${g.id} ${packages.has(g.id) ? "분할 포장으로 추가" : "연결"}`} onClick={()=>choose(g.id)}>{packages.has(g.id) ? "분할 포장으로 추가" : "연결"}</Button>
          <span className={cn("text-label",different.length && different.length < 4 ? "text-warning-fg" : "text-muted-foreground")}>{different.length ? different.length > 3 ? "다른 주문" : different.join(", ")+" 다름" : "정보 일치"}</span>
        </div>
      </li>)}
    </ul>
    {shown.length < matches.length && <Button size="sm" variant="ghost" className="mt-1 text-muted-foreground" onClick={()=>update({...filter,all:true})}>다른 주문 {matches.length-shown.length}건 더 보기</Button>}
  </div>
}

/** 송장에서 내려온 선이 고른 묶음에만 닿는다. */
function PackChoice({row,pack,busy,approve,draft,setDraft}:{
  draft:string[]; setDraft:(ids:string[])=>void
  row:Label; pack:Bundle[]; busy:boolean; approve:(ids:string[])=>void
}) {
  const selected = row.approved ?? draft
  const last = pack.reduce((n,g,i)=>selected.includes(g.id) ? i : n,-1)
  return <fieldset className="min-w-0">
    <legend className="font-semibold">{row.approved ? "이 송장으로 보내는 묶음" : "이 송장으로 어느 묶음을 보내나요?"}</legend>
    <p className="mt-1 text-muted-foreground">CJ가 묶음 {pack.length}개를 송장 한 장(내품수량 {row.itemCount}개)으로 출력했습니다. 고르지 않은 묶음은 접수 후 새 송장을 출력합니다.</p>
    <ul className="mt-2">
      {pack.map((g,i)=>{
        const on = selected.includes(g.id)
        return <li key={g.id}><label className="flex h-9 items-center">
          <span className="relative h-full w-6 shrink-0">{i<=last && <BranchLine part={on ? i===last ? "end" : "fork" : "through"}/>}</span>
          <Checkbox className="ml-1" disabled={busy || !!row.approved} checked={on}
            onCheckedChange={checked=>setDraft(checked===true ? [...draft,g.id] : draft.filter(id=>id!==g.id))}/>
          <span className="ml-3 w-40 shrink-0 tabular-nums">{g.id}</span>
          <span className="min-w-0 flex-1 truncate" title={g.product}>{g.product} <span className="text-muted-foreground">{g.shop}</span></span>
          <span className="w-14 shrink-0 text-right font-medium tabular-nums">{g.cjItem?.count}개</span>
          <span className="w-24 shrink-0 text-right text-muted-foreground">{on ? "이 송장" : selected.length ? "새 송장 출력" : ""}</span>
        </label></li>
      })}
    </ul>
    <div className="mt-2 flex justify-end gap-2">
      {row.approved ? <Button size="sm" variant="outline" disabled={busy} onClick={()=>approve([])}>다시 고르기</Button> : <>
        <Button size="sm" disabled={busy} onClick={e=>{if(e.nativeEvent.isTrusted) approve(draft.length ? draft : pack.map(g=>g.id))}}>
          {draft.length && draft.length<pack.length ? "고른 "+draft.length+"개만 이 송장으로" : pack.length+"개 모두 이 송장으로"}
        </Button>
      </>}
    </div>
  </fieldset>
}

// 연결할 수 없는 송장은 무엇을 해야 하는지 알려 준다.
const advice: Record<string,string> = {
  "출력 미확정": "택배사에서 출력을 확정한 뒤 결과 파일을 다시 받아 넣으세요",
  "번호 오류": "송장번호 자릿수가 맞지 않습니다. 택배사에서 번호를 확인하세요",
  "출력시간 없음": "로젠에서 출력한 뒤 출력완료 파일을 다시 받아 넣으세요",
  "중복 운송장번호": "같은 번호가 여러 건에 있습니다. 택배사에서 확인하세요",
  "제외한 송장": "앞에서 빼기로 고른 송장입니다",
}

type View = "linked" | "review" | "pending"

export function ShipmentReview({ rows, pending, byId, packs, candidates, available, ids, round, busy, change, reset, packages, choosePrimary, reprint }: ReturnType<typeof reviewOrders> & {
  packages:Map<string,Parcel>; choosePrimary:(id:string,n:string)=>void
  rows:Label[]; ids:string[]; round?:Round
  busy:boolean; change:(index:number,id:string,approved?:string[])=>void; reset:()=>void
}) {
  const linked = ids.filter(Boolean).length
  const review = rows.length - linked
  const [view,setView] = useState<View>(review ? "review" : "linked")
  const [queries,search] = useState<Partial<Record<View,string>>>({})
  const [opened,expand] = useState<Partial<Record<View,number>>>(()=>({[view]:rows.findIndex(r=>packs.has(r.tracking))}))
  const [drafts,setDrafts] = useState<Record<number,string[]>>({})
  const [filters,setFilters] = useState<Record<number,CandidateFilter>>({})
  const query = queries[view] ?? ""
  const setQuery = (text:string) => search(prev=>({...prev,[view]:text}))
  const expanded = opened[view]
  const setExpanded = (i:number|undefined) => expand(prev=>({...prev,[view]:i}))
  const orders = view === "pending"
  const tabs = [["review","확인 필요",review],["linked","연결됨",linked],["pending","송장 없는 주문",pending.length]] as const
  function assign(i:number,id:string,approved?:string[]) {
    change(i,id,approved)
    const next = id && review === 1 ? "linked" : "review"
    setView(next)
    setDrafts(prev=>({...prev,[i]:[]}))
    setFilters(prev=>({...prev,[i]:{query:"",all:false}}))
    const focus = !id ? i : approved ? rows.findIndex((r,j)=>j!==i && !ids[j] && packs.has(r.tracking)) : undefined
    // 연결 해제나 합포장 승인으로 다음 송장을 직접 열 때는 이전 검색어가 그 줄을 가리지 않게 한다.
    if (focus !== undefined && focus >= 0) search(prev=>({...prev,[next]:""}))
    expand(prev=>({...prev,[view]:undefined,[next]:focus}))
  }
  const pool = round ? available : candidates
  function reason(row:Label) {
    const best = pool.map(g=>({g,score:candidateScore(g,row)})).sort((a,b)=>b.score-a.score)[0]
    if (!best || best.score < 4) return "맞는 주문 없음"
    const different = differences(best.g,row)
    return different.length ? different.join(", ")+" 다름" : "같은 정보의 주문 여러 건"
  }
  // 자동 연결은 수령인만 본다. 상품이나 수량이 다르면 연결된 줄에서도 알린다.
  const mismatch = (row:Label,group?:Bundle) => !group || packs.has(row.tracking) || packages.get(group.id)?.extras.length ? [] :
    goodsDifferences(group,row)
  const suspicious = rows.filter((row,i)=>mismatch(row,byId.get(ids[i])).length).length
  const filtered = rows.map((row,i)=>({row,i,group:byId.get(ids[i]),pack:packs.get(row.tracking)})).filter(({row,i,group,pack})=>
    !!group === (view==="linked") && (contains(row,query,row.tracking) || (group && contains(group,query,ids[i])) ||
      pack?.some(g=>contains(g,query,g.id))))
    .sort((a,b)=>Number(!mismatch(a.row,a.group).length)-Number(!mismatch(b.row,b.group).length))
  const remaining = pending.filter(g=>contains(g,query,g.id))
  return <div className="flex min-h-0 flex-col px-5 pb-4">
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <h3 className="panel-heading">{review ? `송장 ${formatCount(rows.length)}건 중 ${formatCount(review)}건을 확인하세요` : `송장 ${formatCount(rows.length)}건을 모두 연결했습니다`}</h3>
        {round && <p className="truncate text-table text-muted-foreground tabular-nums" title={round.file}>{[round.number+"차",round.time+" 출력",round.file].filter(Boolean).join(", ")}</p>}
      </div>
      <Button variant="outline" size="sm" disabled={busy} onClick={reset}>{round ? "차수 변경" : "결과 파일 변경"}</Button>
    </div>
    {!!suspicious && <Alert variant="warning" className="mt-2 shrink-0"><AlertTitle>연결된 송장 중 {formatCount(suspicious)}건은 상품이나 수량이 주문과 다릅니다</AlertTitle></Alert>}
    <div className="mt-2 mb-2 flex flex-wrap items-center gap-3">
      <ToggleGroup type="single" variant="line" aria-label="연결 상태" className="-ml-3 w-auto min-w-0 shrink"
        value={view} onValueChange={v=>{if(v)setView(v as View)}}>
        {tabs.map(([key,title,n])=><ToggleGroupItem key={key} value={key}>
          {title}<span className={cn("font-medium tabular-nums",key==="review" && n ? "text-warning-fg" : n ? "text-muted-foreground" : "text-subtle-foreground")}>{formatCount(n)}</span>
        </ToggleGroupItem>)}
      </ToggleGroup>
      {rows.length + pending.length > 5 && <div className="relative ml-auto w-64 max-w-full">
        <Search className="absolute top-2 left-2 size-4 text-muted-foreground" />
        <Input type="search" className="pl-8" aria-label="현재 목록 검색" placeholder={orders ? "묶음번호, 수령자, 상품" : "송장번호, 수령자, 상품"} value={query} onChange={e=>setQuery(e.target.value)} />
      </div>}
    </div>
    <div key={view} className="min-h-0 overflow-auto overscroll-contain">
      <table className="w-full min-w-[760px] table-fixed border-separate border-spacing-0 text-left text-table">
        <thead>
          <tr>
            <th scope="col" className={cn(tableHeadClass, "w-44")}>{orders ? "묶음번호" : "운송장번호"}</th>
            <th scope="col" className={cn(tableHeadClass, "w-32")}>수령자</th>
            <th scope="col" className={tableHeadClass}>배송지</th>
            <th scope="col" className={tableHeadClass}>상품</th>
            <th scope="col" className={cn(tableHeadClass, "w-32")}><span className="sr-only">동작</span></th>
          </tr>
        </thead>
        <tbody className="[&>tr:not(:last-child,[data-expanded])>td]:border-b [&_td]:border-table-line">
          {orders ? remaining.map(g=><tr key={g.id}>
            <td className="px-(--table-cell-x) tabular-nums">{g.id}</td><RecipientCells item={g}/>
            <td className="px-(--table-cell-x) text-right text-muted-foreground">{reprint.includes(g) ? "새 송장 출력" : ""}</td>
          </tr>) : filtered.map(({row,i,group,pack})=>{
            const open = expanded===i && !row.problem
            const parcel = packages.get(ids[i])
            const split = !!parcel?.extras.length
            const primary = parcel?.primary === row.tracking
            const different = mismatch(row,group)
            const note = row.problem || (pack ? group ? "묶음 "+row.approved?.length+"개" : "묶음 고르기" :
              split ? primary ? "대표 송장" : "추가 송장, 메모에 기록" : group ? different.length ? different.join(", ")+" 다름" : "" : reason(row))
            return <Fragment key={i}>
              <tr data-expanded={open || !!row.problem || undefined} className={open ? "face-panel bg-background" : ""}>
                <td className="px-(--table-cell-x) py-2">
                  <p className="font-medium tabular-nums">{row.tracking || "번호 없음"}</p>
                  {note && <StatusBadge className="text-label" tone={group && !different.length ? "success" : "warning"}>{note}</StatusBadge>}
                </td>
                <RecipientCells item={group && split ? {...group,product:row.product || group.product} : group ?? row}/>
                <td className="px-(--table-cell-x) text-right">
                  {row.problem ? <span className="text-muted-foreground">접수 불가</span> :
                    <Button variant={group || open ? "ghost" : "outline"} size="sm" aria-expanded={open}
                      onClick={()=>setExpanded(open ? undefined : i)}>
                      {open ? "접기" : pack ? "묶음 고르기" : group ? "비교" : "주문 찾기"}{open ? <ChevronUp/> : <ChevronDown/>}
                    </Button>}
                </td>
              </tr>
              {row.problem && <tr><td colSpan={5} className="px-(--table-cell-x) pb-2 text-muted-foreground">{advice[row.problem] ?? "택배사 파일을 확인한 뒤 다시 넣으세요"}</td></tr>}
              {open && <tr><td colSpan={5} className="face-panel bg-background px-(--table-cell-x) pt-2 pb-3">
                {pack ? <PackChoice row={row} pack={pack} busy={busy}
                  draft={drafts[i]?.filter(id=>pack.some(g=>g.id===id)) ?? []} setDraft={draft=>setDrafts(prev=>({...prev,[i]:draft}))}
                  approve={selected=>assign(i,selected[0] ?? "",selected.length ? selected : undefined)}/> :
                group ? <>
                  <Comparison row={row} group={group}/>
                  {group.addOn && <p className="mt-2">추가구매옵션 {group.addOn}</p>}
                  {split && <p className="mt-2 tabular-nums">대표 {parcel.primary}, 메모에 기록 {parcel.extras.join(", ")}</p>}
                  <div className="mt-2 flex justify-end gap-2">
                    <Button size="sm" variant="ghost" disabled={busy} onClick={()=>assign(i,"")}>연결 해제</Button>
                    {split && !primary && <Button size="sm" variant="outline" disabled={busy} onClick={()=>choosePrimary(group.id,row.tracking)}>대표 송장으로 변경</Button>}
                  </div>
                </> : <Candidates packages={packages} pending={pool} row={row} busy={busy} choose={id=>assign(i,id)}
                  filter={filters[i] ?? {query:"",all:false}} update={filter=>setFilters(prev=>({...prev,[i]:filter}))}/>}
              </td></tr>}
            </Fragment>
          })}
          {!(orders ? remaining.length : filtered.length) && <tr><td colSpan={5} className="py-10 text-center text-muted-foreground">
            <EmptyMessage>{query ? "조건에 맞는 결과가 없습니다." : orders ? "모든 주문에 송장이 있습니다." : view==="linked" ? "아직 연결된 송장이 없습니다." : "확인할 송장이 없습니다."}</EmptyMessage>
            {query && <Button size="sm" variant="link" onClick={()=>setQuery("")}>검색어 지우기</Button>}
          </td></tr>}
        </tbody>
      </table>
    </div>
  </div>
}
