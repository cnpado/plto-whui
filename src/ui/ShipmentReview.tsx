import {PhoneLink} from "./ContactActions"
import { Fragment, useState } from "react"
import { ChevronDown, ChevronUp, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { tableHeadClass } from "./DataTable"
import { StatusBadge } from "./StatusBadge"
import { cn } from "@/lib/utils"
import type { Parcel } from "@/lib/split-shipment"
import { candidateScore, reviewOrders, type Bundle, type Label, type Recipient, type Round } from "@/lib/shipment"

function contains(r: Recipient, query: string, id?: string) {
  return [r.name, r.phone, r.address, r.product, r.shop, id].some(value =>
    value?.toLowerCase().replace(/[\s-]/g,"").includes(query.toLowerCase().replace(/[\s-]/g,"")))
}

function RecipientCells({ item }: {item: Recipient}) {
  return <>
    <td className="px-3 py-3">
      <p className="truncate font-medium" title={item.name}>{item.name || "이름 없음"}</p>
      <p className="text-label text-muted-foreground tabular-nums">{item.phone?<PhoneLink value={item.phone}/>:"연락처 없음"}</p>
    </td>
    <td className="px-3 py-3"><p className="line-clamp-2 break-words" title={item.address}>{item.address || "주소 없음"}</p></td>
    <td className="px-3 py-3">
      <p className="line-clamp-2 break-words" title={item.product}>{item.product || "상품명 없음"}</p>
      {item.shop && <p className="truncate text-label text-muted-foreground">{item.shop}</p>}
    </td>
  </>
}

function Comparison({ title, item, id }: { title:string; item:Recipient; id:string }) {
  return <div className="min-w-0 space-y-1 break-words">
    <p className="text-label font-medium text-muted-foreground">{title} · {id}</p>
    <p><strong>{item.name}</strong>　{item.phone}</p>
    <p>{item.address}</p>
    <p>{item.product} {item.shop && " · " + item.shop}</p>
  </div>
}

function Candidates({ pending, row, choose, busy, packages }: {
  packages:Map<string,Parcel>
  pending: Bundle[]; row: Label; choose: (id:string)=>void; busy:boolean
}) {
  const [query,setQuery] = useState("")
  const matches = pending.filter(g=>contains(g,query,g.id)).map(g=>({g,score:candidateScore(g,row)}))
    .sort((a,b)=>b.score-a.score)
  return <div className="space-y-2">
    <div className="flex items-center justify-between gap-3">
      <strong>연결할 주문 {matches.length}건</strong>
      <Input aria-label="연결할 주문 검색" className="max-w-72 bg-card" placeholder="수령자, 주소, 상품, 묶음번호" value={query} onChange={e=>setQuery(e.target.value)} />
    </div>
    <div className="face-card max-h-52 divide-y divide-table-line overflow-auto rounded-lg bg-background">
      {!matches.length && <p className="p-4 text-muted-foreground">연결할 수 있는 주문이 없습니다.</p>}
      {matches.map(({g})=><div key={g.id} className="flex items-center gap-4 px-3 py-2 hover:bg-row-hover focus-within:bg-row-hover">
        <div className="min-w-0 flex-1 break-words">
          <p><strong>{g.name}</strong>　{g.phone}　<span className="text-muted-foreground">{g.shop} · {g.id}</span></p>
          <p>{g.address}</p><p>{g.product}{g.cjItem && " · 주문 "+g.cjItem.count+"개"}</p>
          {g.addOn && <p>추가구매옵션 · {g.addOn}</p>}
        </div>
        <Button size="sm" variant="outline" disabled={busy} onClick={()=>choose(g.id)}>{packages.has(g.id) ? "분할 포장으로 추가" : "이 주문 연결"}</Button>
      </div>)}
    </div>
  </div>
}

type View = "linked" | "review" | "pending"

export function ShipmentReview({ rows, pending, byId, packs, candidates, available, ids, round, busy, change, reset, packages, choosePrimary }: ReturnType<typeof reviewOrders> & {
  packages:Map<string,Parcel>; choosePrimary:(id:string,n:string)=>void
  rows:Label[]; ids:string[]; round?:Round
  busy:boolean; change:(index:number,id:string)=>void; reset:()=>void
}) {
  const linked = ids.filter(Boolean).length
  const review = rows.length - linked
  const [view,setView] = useState<View>(review ? "review" : "linked")
  const [query,setQuery] = useState("")
  const [expanded,setExpanded] = useState<number>()
  const orders = view === "pending"
  const tabs = [["linked","연결됨",linked],["review","확인 필요",review],["pending","미연결 주문",pending.length]] as const
  function switchView(key: View) {
    setView(key)
    setQuery("")
    setExpanded(undefined)
  }
  function assign(i:number,id:string) {
    change(i,id)
    switchView(id && review === 1 ? "linked" : "review")
    if (!id) setExpanded(i)
  }
  const filtered = rows.map((row,i)=>({row,i,group:byId.get(ids[i]),pack:packs.get(row.tracking)})).filter(({row,i,group,pack})=>
    !!group === (view==="linked") && (contains(row,query,row.tracking) || (group && contains(group,query,ids[i])) ||
      pack?.some(g=>contains(g,query,g.id))))
  const remaining = pending.filter(g=>contains(g,query,g.id))
  return <div className="flex min-h-0 flex-col">
    <div className="face-panel mx-5 flex flex-wrap items-center gap-2 rounded-lg bg-background p-3">
      <strong>{round ? round.number + "차" : "결과 파일"} 송장 {rows.length}건</strong>
      {!!packs.size && <span className="text-info-fg">합포장 대상 {packs.size}건 · 접수 전 묶음과 수량을 확인하세요.</span>}
      {round && <span className="text-muted-foreground tabular-nums">{round.time} 출력</span>}
      {round && <span className="min-w-0 flex-1 truncate text-table text-muted-foreground" title={round.file}>{round.file}</span>}
      <Button variant="outline" size="sm" disabled={busy} className="ml-auto" onClick={reset}>{round ? "차수 변경" : "결과 파일 변경"}</Button>
    </div>
    <div className="flex flex-wrap items-center gap-x-3 px-5">
      <div role="group" aria-label="연결 상태" className="flex gap-2">
        {tabs.map(([key,title,n])=><Button key={key} variant="ghost" aria-pressed={view===key}
          className={cn("h-9 rounded-none border-b-2 border-transparent px-2 hover:bg-transparent aria-pressed:bg-transparent",
            view===key ? "border-foreground font-semibold" : "text-muted-foreground")}
          onClick={()=>switchView(key)}>
          {title}<span className={cn("tabular-nums",key==="review" && n ? "text-warning-fg" : key==="linked" && n ? "text-success-fg" : "")}>{n}</span>
        </Button>)}
      </div>
      <div className="relative my-2 ml-auto w-64 max-w-full">
        <Search className="absolute top-2 left-2 size-4 text-muted-foreground" />
        <Input className="pl-8" aria-label="현재 목록 검색" placeholder={orders ? "묶음번호, 수령자, 상품 검색" : "송장번호, 수령자, 상품 검색"} value={query} onChange={e=>setQuery(e.target.value)} />
      </div>
    </div>
    <div key={view} className="mx-5 min-h-0 overflow-auto overscroll-contain">
      <table className="w-full min-w-[760px] table-fixed border-separate border-spacing-0 text-left text-table">
        <thead>
          <tr>
            <th className={cn(tableHeadClass, "w-44 px-3")}>{orders ? "묶음번호" : "운송장번호"}</th>
            <th className={cn(tableHeadClass, "w-36 px-3")}>수령자</th>
            <th className={cn(tableHeadClass, "px-3")}>배송지</th>
            <th className={cn(tableHeadClass, "px-3")}>상품 / 쇼핑몰</th>
            <th className={cn(tableHeadClass, "w-28 px-3 text-right")}>{orders ? "상태" : "상세"}</th>
          </tr>
        </thead>
        <tbody className="[&>tr:not(:last-child,[data-expanded])>td]:border-b [&_td]:border-table-line">
          {orders ? remaining.map(g=><tr key={g.id} className="hover:bg-row-hover">
            <td className="px-3 tabular-nums">{g.id}</td><RecipientCells item={g}/>
            <td className="px-3 text-right text-muted-foreground">송장 없음</td>
          </tr>) : filtered.map(({row,i,group,pack})=>{
            const open = expanded===i
            const parcel = packages.get(ids[i])
            const split = !!parcel?.extras.length
            const primary = parcel?.primary === row.tracking
            return <Fragment key={i}>
              <tr data-expanded={open || undefined} className={open ? "face-panel bg-background" : "hover:bg-row-hover"}>
                <td className="px-3 py-3">
                  <strong className="tabular-nums">{row.tracking || "번호 없음"}</strong>
                  <div className="text-label">
                    <StatusBadge tone={group && !row.problem ? "success" : "warning"}>
                      {row.problem || (pack && group ? "합포장 "+pack.length+"묶음 · "+row.itemCount+"개" :
                        split ? primary ? "대표 송장" : "추가 송장 · 메모" : group ? "연결됨" : "확인 필요")}
                    </StatusBadge>
                  </div>
                </td>
                <RecipientCells item={group && split ? {...group,product:row.product || group.product} : group ?? row}/>
                <td className="px-3 text-right">
                  <Button variant={group ? "ghost" : "outline"} size="sm" aria-expanded={open}
                    onClick={()=>setExpanded(open ? undefined : i)}>
                    {pack ? "합포장" : group || row.problem ? "비교" : "주문 찾기"}{open ? <ChevronUp/> : <ChevronDown/>}
                  </Button>
                </td>
              </tr>
              {open && <tr><td colSpan={5} className="face-panel bg-background px-3 pb-4">
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-6">
                    <Comparison title={row.itemCount ? "CJ 내품수량 "+row.itemCount+"개" : "택배사 송장"} item={row} id={row.tracking}/>
                    {pack ? <div className="space-y-3">
                      {pack.map(g=><Comparison key={g.id} title={"주문 "+g.cjItem?.count+"개"} item={g} id={g.id}/>)}
                    </div> : group && <Comparison title="플레이오토 묶음" item={group} id={group.id}/>}
                  </div>
                  {group?.addOn && <p>추가구매옵션 · {group.addOn}</p>}
                  {split && <p>대표 {parcel.primary} · 메모 {parcel.extras.join(", ")}</p>}
                  {pack ? <div className="flex items-center justify-between gap-2">
                    <span>{group ? "같은 송장번호를 "+pack.length+"개 묶음에 함께 등록합니다." : "다시 연결하기 전까지 이 묶음들은 접수에서 제외됩니다."}</span>
                    <Button size="sm" variant="outline" disabled={busy} onClick={()=>assign(i,group ? "" : pack[0].id)}>
                      {group ? "합포장 연결 해제" : "합포장 다시 연결"}
                    </Button>
                  </div> : group ? <div className="flex justify-end gap-2">
                    {split && !primary && <Button size="sm" disabled={busy} onClick={()=>choosePrimary(group.id,row.tracking)}>대표 송장으로 변경</Button>}
                    <Button size="sm" variant="outline" disabled={busy} onClick={()=>assign(i,"")}>연결 해제</Button>
                  </div> : !row.problem && <Candidates packages={packages} pending={round ? available : candidates} row={row} busy={busy} choose={id=>assign(i,id)}/>}
                </div>
              </td></tr>}
            </Fragment>
          })}
          {!(orders ? remaining.length : filtered.length) && <tr><td colSpan={5} className="py-10 text-center text-muted-foreground">
            {query ? "검색 결과가 없습니다." : orders ? "미연결 주문이 없습니다." : review && !linked ? "연결된 송장이 없습니다." : "확인할 송장이 없습니다."}
          </td></tr>}
        </tbody>
      </table>
    </div>
  </div>
}
