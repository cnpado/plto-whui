import { injector, memoIdentity } from "./erp-shell"
import { htmlToText } from "./template"
import { changeErpMemo, loadErpMemos, memoActions, type ErpMemo, type MemoCode, type MemoChange } from "./erp-grid"
import type { Note } from "./team-memos"

export type LogMemo = {
  id: string
  by: string
  text: string
  time: number
  kind: string
  modified: string
  title: string
  product: string
  shop: string
  number: string
  uniq: string
  receipt?: string
  source?: {code:MemoCode; target:string; memo:ErpMemo}
}
type RecordData = Record<string, unknown>
function text(value: unknown) {
  return String(value ?? "").trim()
}

export function logMemo(row: RecordData): LogMemo {
  const order = row.memo_type === "ord"
  const product = [row.ord_shop_sale_name || row.ol_shop_shop_sale_name || row.prod_prod_name || row.depot_set_set_name,
    row.ord_shop_opt_name].map(text).filter(Boolean).join(" · ")
  const raw = htmlToText(text(row.content))
  const marker = raw.match(/^\[공동메모 ([0-9a-f-]{36})\]\s*/i)
  const time = text(row.wdate).replace(" ","T")
  return {
    id: "erp-" + row.memo_no,
    source: marker ? undefined : logSource(row),
    by: text(row.wname),
    text: marker ? raw.slice(marker[0].length) : raw,
    receipt: marker?.[1],
    time: Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(time) ? time : time + "+09:00") || 0,
    kind: order ? "주문" : ["ol_shop","prod","depot_set"].includes(text(row.memo_type)) || product ? "상품" : "일반",
    modified: text(row.content_mdate || row.wdate),
    title: text(row.ord_order_name) || product || text(row.mend_req_name) || text(row.depot_name) || text(row.wname) || "메모",
    product,
    shop: [row.ord_shop_name || row.ol_shop_shop_name, row.ord_shop_id || row.ol_shop_shop_id].map(text).filter(Boolean).join(" · "),
    number: order ? text(row.ord_shop_ord_no) : "",
    uniq: order ? text(row.uniq) : "",
  }
}

function logSource(row:RecordData):LogMemo["source"] {
  const code = row.memo_type === "ord" ? "uniq" : row.memo_type === "ol_shop" ? "ol_shop_no" : row.memo_type === "prod" ? "prod_no" : undefined
  if (!code || !/^[1-9]\d*$/.test(text(row[code]))) return
  return {code,target:text(row[code]),memo:{
    no:Number(row.memo_no), writer:text(row.wm_no), status:text(row.memo_status),
    content:String(row.content ?? ""), author:text(row.wname), created:text(row.wdate), modified:text(row.content_mdate),
  }}
}

function permissions(m:ErpMemo) {
  const services = injector()
  return memoActions(m,services?.get("userInfo")?.user,services?.get("$rootScope")?.user_profile?.user_id)
}

export function logActions(log:LogMemo) {
  return log.source && permissions(log.source.memo)
}

export async function changeLog(log:LogMemo,change:MemoChange,current:()=>boolean) {
  const services = injector()
  if (!services || !log.source) throw Error("메모 원본을 확인할 수 없습니다.")
  const {code,target,memo} = log.source
  await changeErpMemo(services.get("memoModel"),memo,change,()=>loadErpMemos(services,target,code),permissions,current)
}

export type TimelineEntry = {id:string; time:number; note?:Note; log?:LogMemo}
export const requested = (n: Note, me: string) => n.messages.some(m => m.to.includes(me) && !m.seen.includes(me))

export function readVersion({note,log}:TimelineEntry) {
  const last = note?.messages.at(-1)
  return last ? last.seq + ":" + last.at + (note?.messages.map(m=>m.editedAt ? ":"+m.seq+"-"+m.editedAt : "").join("") ?? "") : log?.modified || log?.id || ""
}

export type MemoTab = "일반" | "주문" | "상품"

export function memoTab({note,log}:Pick<TimelineEntry,"note"|"log">):MemoTab {
  if (log?.kind === "상품") return "상품"
  return log?.kind === "주문" || note?.link || note?.pending || note?.auto ? "주문" : "일반"
}

export function memoHighlights(entries:TimelineEntry[]) {
  let generalCount = 0
  let waiting = 0
  for (const entry of entries) {
    const {note} = entry
    if (memoTab(entry)==="일반" && !note?.completed) generalCount++
    if (note && !note.link && (note.auto || note.pending)) waiting++
  }
  return {generalCount,waiting}
}

// 중요 표시된 메모는 완료하거나 주문에 연결되기 전까지 메모 창 상단에 고정한다.
export const pinned = (note?: Note) => !!note?.important && !note.completed && !note.link

export function archived({note}:TimelineEntry,me:string) {
  return !!note?.completed && !requested(note,me)
}

export function memoTimeline(notes: Note[], logs: LogMemo[], me = "") {
  const items = new Map<string,TimelineEntry>()
  for (const note of notes) items.set(note.id, {id:note.id, time:note.updated, note})
  for (const log of logs) {
    const item = log.receipt && items.get(log.receipt)
    if (item && item.note && log.uniq && (item.note.link ?? item.note.pending)?.uniq === log.uniq) {
      item.log = log
      item.time = log.time || item.time
    } else items.set(log.id, { id:log.id, time:log.time, log })
  }
  const priority = ({note}:TimelineEntry) => note && requested(note,me) ? 2 : note?.completed ? -1 : !note?.link && (note?.pending || note?.auto) ? 1 : 0
  return [...items.values()].sort((a,b)=>priority(b)-priority(a) || b.time-a.time)
}

export async function orderStatuses(account:string, numbers:string[], signal:AbortSignal) {
  const statuses = new Map<string,string>()
  if (!numbers.length || signal.aborted || memoIdentity()?.account !== account) return statuses
  const services = injector()
  if (services?.get("userInfo")?.permission?.order?.use_yn !== true) return statuses
  const model = services.get("shipmentModel")
  const edate = new Date(Date.now()+9*3600000).toISOString().slice(0,10)
  for (let offset=0; offset<numbers.length; offset+=80) {
    const multi_search_word = numbers.slice(offset,offset+80).join("\n")
    for (let start=0; ; start+=100) {
      if (signal.aborted || memoIdentity()?.account !== account) return statuses
      const {data} = await model.list({page:"integrated",shopType:"domestic",status:["__ALL__"],delay_ship:"",
        start,length:100,orderby:"wdate desc",search_key:"all",search_word:"",search_type:"partial",
        date_type:"wdate",sdate:"2001-01-01",edate,all_yn:0,multi_type:"shop_ord_no",multi_search_word})
      const rows:RecordData[] = data?.results
      if (!Array.isArray(rows)) break
      const before = statuses.size
      for (const row of rows) {
        if (text(row.sol_no) === account.split(":")[0] && row.uniq && row.ord_status)
          statuses.set(text(row.uniq),text(row.ord_status))
      }
      if (rows.length < 100 || statuses.size === before) break
    }
  }
  return statuses
}

export async function loadLog(account: string, start: number) {
  const identity = memoIdentity()
  if (identity?.account !== account) throw Error("계정이 변경되었습니다.")
  const services = injector()
  const api = services?.get("settings")?.pa20ApiUrl
  if (!api) throw Error("메모관리 서비스를 확인해 주세요.")
  const edate = new Date(Date.now()+9*3600000).toISOString().slice(0,10)
  const query = { start, length:100, orderby:"wdate desc", search_key:"all", search_word:"", search_type:"partial",
    date_type:"wdate", sdate:"2001-01-01", edate, memo_type:"total", multi_search_word:"", multi_type:"c_sale_cd" }
  const response = await services?.get("commonSVC").sendUrl("POST",api+"/app/memos/etc/list",query)
  const data = response?.data ?? response
  const rows: RecordData[] = data?.results
  if (!Array.isArray(rows) || memoIdentity()?.account !== account ||
      rows.some(row=>!row.memo_no || String(row.sol_no) !== account.split(":")[0])) throw Error("메모 조회에 실패했습니다.")
  const total = Number(data.countList?.[0]?.total ?? data.recordsTotal)
  return {items: rows.map(logMemo), more:rows.length > 0 && start+rows.length<total}
}
