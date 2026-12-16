import type { ErpGrid, ErpRow } from "./erp-grid"

export type Order = ErpRow["entity"]
export type Message = { by: string; text: string; at: number; seq: number; to: string[]; seen: string[] }
type Receipt = { uniq: string; number: string; by: string; at: number }
export type Settings = { name: string; phone: string; compare: boolean; auto: boolean }
export type Note = Settings & {
  id: string; version: number; created: number; updated: number; messages: Message[]
  pending?: Receipt; link?: Receipt
}
export type Feed = { staff: string[]; me: string; notes: Note[]; admin?: boolean }
export class SessionExpired extends Error {}
export type Session = { url: string; account: string; key: string }

export async function request<T>(session: Session, op: string, data = {}): Promise<T> {
  const url = new URL(session.url)
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash)
    throw new Error("사내 서버의 HTTPS 주소를 입력하세요.")
  const res = await fetch(url.origin + "/memos", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.key },
    redirect: "error", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(10000), body: JSON.stringify({ ...data, op, account: session.account }),
  })
  const value = await res.json()
  if (res.status === 403) throw new SessionExpired("접근 권한과 연결 키를 확인하세요.")
  if (!res.ok) throw new Error(value.error || "서버 연결을 확인하세요.")
  return value
}

export function samePhone(order: Order, phone: string) {
  return /^0\d{8,10}$/.test(phone) && ["order_tel","order_htel","to_tel","to_htel"].some(key =>
    String(order[key] ?? "").replace(/[\s()-]/g, "") === phone)
}

export function automaticOrder(note: Note, orders: Order[]) {
  if (!note.compare || !note.auto || note.pending || note.link) return
  const matches = orders.filter(e => samePhone(e, note.phone))
  if (matches.length !== 1) return
  const e = matches[0]
  const time = String(e.wdate ?? "").trim().replace(" ", "T")
  const collected = Date.parse(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(time) ? time + "+09:00" : time)
  if (e.ord_status === "신규주문" && collected > note.created && collected <= Date.now() &&
      !Number(e.multi_bundle_yn) && !e.gift_dist_seq && e.shop_ord_no && e.shop_id) return e
}

export function receiptText(note: Note) {
  return ["[공동메모 " + note.id + "]", ...note.messages.map(m => m.by + " · " + m.text)].join("\n")
}

// 서버에서 단 한 번 등록권을 얻는다. 저장 응답이 끊겨도 같은 요청을 재전송하지 않는다.
export async function register(session: Session, grid: ErpGrid, note: Note, order: Order, auto: boolean,
  active: () => boolean, send = request) {
  const uniq = String(order.uniq)
  const number = String(order.shop_ord_no ?? "")
  const current = () => {
    const orders = grid.memoOrders(session.account)
    if (!active() || !orders.includes(order) || String(order.uniq) !== uniq || String(order.shop_ord_no ?? "") !== number ||
        (auto && (grid.screenStatus !== "신규주문" || automaticOrder(note, orders) !== order)))
      throw new Error("주문 화면이 바뀌었습니다. 다시 확인해 주세요.")
  }
  current()
  const key = { id: note.id, version: note.version, uniq }
  async function verify() {
    current()
    const memos = await grid.loadMemos(order.uniq)
    if (!memos.some(m => m.content.includes("[공동메모 " + note.id + "]")))
      throw new Error("주문에서 접수 기록을 찾지 못했습니다. 중복 방지를 위해 담당자 확인이 필요합니다.")
  }
  if (note.pending) {
    if (note.pending.uniq !== uniq || note.pending.number !== number) throw new Error("접수 대상이 다릅니다.")
    await verify()
    return send(session, "finish", key)
  }
  const claimed = await send<Note>(session, "claim", { ...key, number, auto })
  try {
    current()
  } catch (err) {
    // 아직 ERP에 전송하지 않은 경우에만 예약을 해제한다.
    await send(session, "release", { ...key, version: claimed.version })
    throw err
  }
  await grid.addMemo(order.uniq, receiptText(note))
  await verify()
  await send(session, "finish", { ...key, version: claimed.version })
}
