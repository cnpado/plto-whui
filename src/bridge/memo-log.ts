import { injector, memoIdentity } from "./erp-shell"
import { htmlToText } from "./template"
import type { Note } from "./team-memos"

export type LogMemo = {
  id: string
  by: string
  text: string
  time: number
  status: string
  title: string
  product: string
  shop: string
  number: string
  uniq: string
  receipt?: string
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
    by: text(row.wname),
    text: marker ? raw.slice(marker[0].length) : raw,
    receipt: marker?.[1],
    time: Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(time) ? time : time + "+09:00") || 0,
    status: text(row.memo_status),
    title: text(row.ord_order_name) || product || text(row.mend_req_name) || text(row.depot_name) || text(row.wname) || "메모",
    product,
    shop: [row.ord_shop_name || row.ol_shop_shop_name, row.ord_shop_id || row.ol_shop_shop_id].map(text).filter(Boolean).join(" · "),
    number: order ? text(row.ord_shop_ord_no) : "",
    uniq: order ? text(row.uniq) : "",
  }
}

export type TimelineEntry = {id:string; time:number; note?:Note; log?:LogMemo}
export function memoTimeline(notes: Note[], logs: LogMemo[]) {
  const items = new Map<string,TimelineEntry>()
  for (const note of notes) items.set(note.id, {id:note.id, time:note.updated, note})
  for (const log of logs) {
    const item = log.receipt && items.get(log.receipt)
    if (item && item.note && log.uniq && (item.note.link ?? item.note.pending)?.uniq === log.uniq) {
      item.log = log
      item.time = log.time || item.time
    } else items.set(log.id, { id:log.id, time:log.time, log })
  }
  return [...items.values()].sort((a,b)=>b.time-a.time)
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
