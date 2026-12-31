import { injector, memoIdentity } from "./erp-shell"
import { htmlToText } from "./template"
import { erpTime } from "@/lib/date"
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
  /** 플레이오토 상태: 등록, 완료 */
  status: string
  /** 주문(uniq)·상품(ol_shop_no, prod_no) 번호와 주문 수집일. 화면 이동에 쓴다. */
  target?: {code:MemoCode; value:string}
  ordered?: string
  shopSaleNo?: string
  saleCode?: string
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
  return {
    id: "erp-" + row.memo_no,
    source: marker ? undefined : logSource(row),
    by: text(row.wname),
    text: marker ? raw.slice(marker[0].length) : raw,
    receipt: marker?.[1],
    time: erpTime(text(row.wdate)) || 0,
    kind: order ? "주문" : ["ol_shop","prod","depot_set"].includes(text(row.memo_type)) || product ? "상품" : "일반",
    modified: text(row.content_mdate || row.wdate),
    title: text(row.ord_order_name) || product || text(row.mend_req_name) || text(row.depot_name) || text(row.wname) || "메모",
    product,
    shop: [row.ord_shop_name || row.ol_shop_shop_name, row.ord_shop_id || row.ol_shop_shop_id].map(text).filter(Boolean).join(" · "),
    number: order ? text(row.ord_shop_ord_no) : "",
    uniq: order ? text(row.uniq) : "",
    status: text(row.memo_status),
    target: memoTarget(row),
    ordered: order ? text(row.ord_wdate).slice(0,10) : undefined,
    shopSaleNo: text(row.ord_shop_sale_no || row.ol_shop_shop_sale_no) || undefined,
    saleCode: text(row.ol_shop_c_sale_cd || row.prod_sku_cd) || undefined,
  }
}

function memoCode(row:RecordData):MemoCode|undefined {
  return row.memo_type === "ord" ? "uniq" : row.memo_type === "ol_shop" ? "ol_shop_no" : row.memo_type === "prod" ? "prod_no" : undefined
}
function memoTarget(row:RecordData):LogMemo["target"] {
  const code = memoCode(row)
  if (code && /^[1-9]\d*$/.test(text(row[code]))) return {code,value:text(row[code])}
}

function logSource(row:RecordData):LogMemo["source"] {
  const code = memoCode(row)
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

/** 내가 아직 확인하지 않은 공지 */
export const noticePending = (n: Note, me: string) => !!n.notice && !n.completed && !n.notice.seen.includes(me)
/** 「확인했습니다」를 기다리는 메모: 나를 태그했거나 공지인데 아직 확인하지 않음 */
export const awaiting = (n: Note, me: string) => requested(n, me) || noticePending(n, me)

export function readVersion({note,log}:TimelineEntry) {
  const last = note?.messages.at(-1)
  return last ? last.seq + ":" + last.at + (note?.messages.map(m=>m.editedAt ? ":"+m.seq+"-"+m.editedAt : "").join("") ?? "") : log?.modified || log?.id || ""
}

/** 같은 주문·상품에 달린 플레이오토 메모를 오래된 순으로 모은다. 누른 메모는 목록이 갱신되기 전에도 보인다. */
export function memoThread(logs:LogMemo[], log:LogMemo) {
  const t = log.target
  const items = t ? logs.filter(l => l.target?.code === t.code && l.target.value === t.value) : []
  if (!items.some(l => l.id === log.id)) items.push(log)
  return items.sort((a,b) => a.time - b.time || a.id.localeCompare(b.id))
}

export type MemoTab = "일반" | "전화상담" | "주문" | "상품"

export function consultationReceipt(note?:Note) {
  return note?.source==="phone" ? note.link : undefined
}

/** 접수한 메모의 사내 기록은 작성자와 접수한 직원만 지운다. 서버도 같은 조건을 확인한다. */
export function canDiscard(note: Note, me?: string) {
  return !!me && !!note.link && (note.link.by === me || note.messages[0]?.by === me)
}

export function memoTab({note,log}:Pick<TimelineEntry,"note"|"log">):MemoTab {
  if (note?.source==="phone" && !note.link) return "전화상담"
  if (log?.kind === "상품") return "상품"
  return log?.kind === "주문" || note?.link || note?.pending || note?.auto ? "주문" : "일반"
}

// 중요 표시된 메모는 완료하기 전까지 메모 창 상단에 고정한다.
// 주문에 접수된 공동 메모는 플레이오토 주문 메모가 완료되면 함께 내려간다.
export function pinned({note,log}:Pick<TimelineEntry,"note"|"log">, flagged:(memo:string)=>boolean = ()=>false) {
  if (note) return !!note.important && !note.completed && (!note.link || log?.status !== "완료")
  return !!log && log.status !== "완료" && flagged(log.id.slice(4))
}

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
  const priority = ({note}:TimelineEntry) => note?.notice && !note.completed ? 3 : note && requested(note,me) ? 2 : note?.completed ? -1 : !note?.link && (note?.pending || note?.auto) ? 1 : 0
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
  if (!api) throw Error("메모관리 서비스를 확인하세요.")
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
