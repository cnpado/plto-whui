import { RequestError } from "@/lib/submission"
import type { ErpGrid, ErpRow } from "./erp-grid"
import type { RecheckRecord } from "@/lib/recheck"

export type Order = ErpRow["entity"]
export type Message = { by: string; editedAt?: number; author?: string; text: string; at: number; seq: number; to: string[]; seen: string[] }
type Receipt = { uniq: string; number: string; by: string; at: number }
export type Settings = { name: string; phone: string; compare: boolean; auto: boolean }
export type Note = Settings & {
  privateOwner?: string
  source?: "phone"
  id: string; version: number; created: number; updated: number; messages: Message[]
  completed?: {by:string; at:number; author?:string}
  /** 진행 중으로 고정: 완료할 때까지 모두에게 강조 */
  important?: {by:string; at:number; author?:string}
  /** 공지로 고정: 확인한 직원(seen)에게는 강조를 푼다 */
  notice?: {by:string; at:number; author?:string; seen:string[]}
  pending?: Receipt; link?: Receipt
}
export type FlagRecord = { memo: string; code: "uniq"|"ol_shop_no"|"prod_no"; target: string; by: string; at: number; author?: string; reason?: "hold" }
export type Feed = { rechecks?: RecheckRecord[]; prices?: { active: number; due: string[]; alert: number }; privateNotes?:boolean; beeperAlert?:string; consultationNotes?:boolean; consultation?:boolean; deployment?:boolean; phoneAssigned?: boolean; completionActions?: boolean; messageActions?: boolean; receiptDeletion?: boolean; importantActions?: boolean; notices?: boolean; erpFlags?: boolean; holdFlags?: boolean; flags?: FlagRecord[]; staff: string[]; names: Record<string,string>; logins: Record<string,string>; me: string; notes: Note[]; admin?: boolean; assignRoles?: boolean }
export class SessionExpired extends Error {}
export type Session = { url: string; account: string; key?: string; profile?: {login:string;name:string} }

export async function request<T>(session: Session, op: string, data = {}, timeoutMs = 10000): Promise<T> {
  let url: URL
  try { url = new URL(session.url) } catch { throw new Error("사내 서버의 HTTPS 주소를 입력하세요.") }
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash)
    throw new Error("사내 서버의 HTTPS 주소를 입력하세요.")
  const signal = AbortSignal.timeout(timeoutMs)
  const overwriting = op === "image.replace" || op === "image.restore"
  const changing = overwriting || op.startsWith("admin.") && op !== "admin.status" && op !== "admin.phones"
  const unknown = () => new RequestError("변경 결과를 확인하지 못했습니다. 설정을 다시 불러와 확인하세요.")
  try {
    const res = await fetch(url.origin + "/memos", {
      method: "POST", headers: { "Content-Type": "application/json", ...(session.key ? {Authorization: "Bearer " + session.key} : {}) },
      redirect: "error", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
      signal, body: JSON.stringify({ ...data, op, account: session.account, profile: session.profile }),
    })
    if (res.status === 403) throw new SessionExpired(op.startsWith("admin.") ? "관리 권한이 없습니다. 메모 서버 PC에서 계정 권한과 서버 버전을 확인하세요." :
      op === "list" ? "사내 서버에서 메모 접근을 거부했습니다. 15초 후 다시 연결합니다." :
      "사내 서버에서 요청을 거부했습니다. 계정 권한을 확인하세요.")
    if (changing && (res.status === 408 || res.status >= 500)) throw unknown()
    const value = await res.json()
    if (changing && res.ok && !(op === "admin.phoneSave" ? Array.isArray(value?.lines) : overwriting ? Array.isArray(value?.images) : Array.isArray(value?.staff))) throw unknown()
    if (!res.ok) throw new Error(value.error || "서버 연결을 확인하세요.")
    return value
  } catch (err) {
    if (changing && (signal.aborted || err instanceof TypeError || err instanceof SyntaxError || err instanceof DOMException)) throw unknown()
    if (!signal.aborted && !(err instanceof TypeError) && !(err instanceof DOMException && err.name === "TimeoutError")) throw err
    const cause = err instanceof TypeError && !signal.aborted ? "서버에 연결하지 못했습니다." : "서버 응답 시간이 초과됐습니다."
    if (op === "sms.status") throw new Error(cause+" 문자 전송 결과를 다시 조회하세요.")
    if (op === "sms.send") throw new Error(cause+" 중복 발송을 피하려면 최근 전송 결과의 요청 시각을 확인하세요.")
    if (op !== "list" && op !== "admin.status" && !op.startsWith("image.")) throw new Error(cause + " 다시 실행하기 전에 처리 결과를 확인하세요.")
    const permission = await localNetworkPermission()
    if (permission === "denied") throw new Error("플토 사이트 설정에서 로컬 네트워크 접근을 허용하세요.")
    throw new Error(cause + " 사내망 연결과 메모 서버(" + url.host + ")의 실행 상태를 확인하세요." +
      (permission === "prompt" ? " 권한 요청이 뜨면 허용하세요." : ""))
  }
}

export async function localNetworkPermission() {
  try {
    return (await navigator.permissions.query({name:"local-network-access" as PermissionName})).state
  } catch { return undefined }
}

export async function connectTeamServer(session: Session) {
  const permission = await localNetworkPermission()
  return request<Feed>(session, "list", {}, permission === "prompt" ? 60000 : 10000)
}

// 목록 조회만 서버 프로필을 동기화한다. 응답이 유실돼도 쓰기는 반복하지 않는다.
export async function saveMessage<T = Note>(session: Session, me: string, op: "create"|"createPrivate"|"reply"|"editMessage"|"deleteMessage", data: object,
  current: () => boolean, send = request) {
  const login = session.profile?.login
  if (!login || !current()) throw Error("플토 로그인 정보를 다시 확인하세요.")
  const feed = await send<Feed>(session, "list")
  if (!current() || feed.me !== me || feed.logins?.[me] !== login)
    throw Error("로그인 계정과 메모 작성자가 일치하지 않아 저장을 중단했습니다.")
  if (op === "createPrivate" && !feed.privateNotes) throw Error("비공개 메모를 사용하려면 사내 메모 서버를 업데이트하세요.")
  return send<T>(session, op, data)
}

export function samePhone(order: Order, phone: string) {
  return /^0\d{8,10}$/.test(phone) && ["order_tel","order_htel","to_tel","to_htel"].some(key =>
    String(order[key] ?? "").replace(/[\s()-]/g, "") === phone)
}

export function automaticOrder(note: Note, orders: Order[]) {
  if (note.completed || !note.compare || !note.auto || note.pending || note.link) return
  const matches = orders.filter(e => samePhone(e, note.phone))
  if (matches.length !== 1) return
  const e = matches[0]
  const time = String(e.wdate ?? "").trim().replace(" ", "T")
  const collected = Date.parse(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(time) ? time + "+09:00" : time)
  if (e.ord_status === "신규주문" && collected > note.created && collected <= Date.now() &&
      !Number(e.multi_bundle_yn) && !e.gift_dist_seq && e.shop_ord_no && e.shop_id) return e
}

export function receiptText(note: Note) {
  return ["[공동메모 " + note.id + "]", ...note.messages.map(m => (m.author || m.by) + " · " + m.text)].join("\n")
}

// 서버에서 단 한 번 등록권을 얻는다. 저장 응답이 끊겨도 같은 요청을 재전송하지 않는다.
export async function register(session: Session, grid: Pick<ErpGrid,"memoOrders"|"screenStatus"|"loadMemos"|"addMemo">, note: Note, order: Order, auto: boolean,
  active: () => boolean, send = request) {
  const uniq = String(order.uniq)
  const number = String(order.shop_ord_no ?? "")
  const current = () => {
    const orders = grid.memoOrders(session.account)
    if (!active() || !orders.includes(order) || String(order.uniq) !== uniq || String(order.shop_ord_no ?? "") !== number ||
        (auto && (grid.screenStatus !== "신규주문" || automaticOrder(note, orders) !== order)))
      throw new Error("주문 화면이 바뀌었습니다. 다시 확인하세요.")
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
