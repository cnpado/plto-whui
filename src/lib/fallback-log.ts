/*
 * 원래 화면 전환 기록: 직원이 언제, 어느 화면에서, 왜 새 화면을 두고 원래 ERP 화면으로 돌아가는지 남긴다.
 * 새 화면이 부족한 곳을 찾는 첫 지표다(docs 대신 여기 적는다).
 *
 * - 남기는 것: 화면 이름(main.order_… 와 제목), 전환 종류, 고른 이유와 짧은 의견, 직전 동작 5개(버튼 이름만),
 *   화면에 들어온 뒤 걸린 시간, 다시 새 화면으로 돌아오기까지 걸린 시간.
 * - 남기지 않는 것: 주문·고객 정보. 표 행을 누르면 「표」, 주문 상세·공동 메모 안을 누르면 그 영역 이름만 남긴다
 *   (data-whui-area). 버튼 이름의 세 자리 이상 숫자는 #로 바꾼다.
 * - 보내는 곳: 공동 메모 서버(op "event"). 실패하면 이 PC에 30건까지 쌓아 두고 다음 기록 때 다시 보낸다.
 *   전송은 업무와 따로 돌고, 실패해도 화면 전환은 그대로 된다.
 */
import { currentState, memoIdentity } from "@/bridge/erp-shell"
import { request, type Session } from "@/bridge/team-memos"

export const MEMO_SERVER = "https://apps.khplaza.co.kr:8743"

export type FallbackKind = "shell" | "table" | "edit"
export type FallbackReason = "missing" | "hard" | "error" | "habit" | "skip"
export type FallbackEvent = {
  kind: FallbackKind | "return"
  from?: FallbackKind
  screen: string
  title: string
  reason?: FallbackReason
  note?: string
  actions: string[]
  screenMs?: number
  backMs?: number
}

const QUEUE_KEY = "whui:fallback-queue"
const OPEN_KEY = "whui:fallback-open"
const ASKED_KEY = "whui:fallback-asked"
const MAX_ACTIONS = 5
const MAX_QUEUE = 30

/** 버튼 이름을 기록용으로 줄인다: 공백 정리, 세 자리 이상 숫자는 #, 24자까지. */
export function cleanLabel(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/\d[\d,.:-]{2,}/g, "#").slice(0, 24)
}

/** 의견 글: 숫자(전화·주문번호)는 #로 바꾸고 100자까지. */
export function cleanNote(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/\d[\d,.:-]{2,}/g, "#").slice(0, 100)
}

const CONTROL_ROLES = new Set(["menuitem", "menuitemcheckbox", "menuitemradio", "tab", "option", "checkbox", "switch", "radio"])

type Node = { tagName?: string; id?: string; classList?: { contains(c: string): boolean }; getAttribute?(n: string): string | null; textContent?: string | null }

/** 누른 곳(composedPath)을 기록할 이름으로. 새 화면 밖이면 null. */
export function actionLabel(path: readonly unknown[]): string | null {
  const nodes = path.filter((n): n is Node => !!n && typeof (n as Node).getAttribute === "function")
  const ours = nodes.some((n) => n.id === "whui-shell" || n.id === "whui-frame" || n.classList?.contains("whui-table-host") || n.classList?.contains("whui-page-header"))
  if (!ours) return null
  // 표 행과 개인 정보가 보이는 영역은 내용 대신 자리 이름만.
  if (nodes.some((n) => n.tagName === "TR" || n.getAttribute!("role") === "row" || n.getAttribute!("role") === "gridcell")) return "표"
  const area = nodes.find((n) => n.getAttribute!("data-whui-area"))
  if (area) return area.getAttribute!("data-whui-area")
  for (const n of nodes) {
    const role = n.getAttribute!("role") ?? ""
    if (n.tagName === "BUTTON" || n.tagName === "A" || CONTROL_ROLES.has(role)) {
      return cleanLabel(n.getAttribute!("aria-label") || n.textContent || "") || (n.tagName ?? "").toLowerCase()
    }
  }
  return null
}

/** 같은 화면에서는 하루 한 번만 이유를 묻는다. */
export function shouldAsk(asked: Record<string, string>, screen: string, today: string): boolean {
  return asked[screen] !== today
}

const today = () => new Date().toLocaleDateString("sv-SE")

let actions: string[] = []
let screen = ""
let screenSince = Date.now()

function read<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null")
    return v ?? fallback
  } catch {
    return fallback
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 저장 못 해도 업무는 계속 */
  }
}

function remember(label: string) {
  if (actions.at(-1) === label) return
  actions = [...actions, label].slice(-MAX_ACTIONS)
}

/** ERP 화면 전환이 끝났을 때(main.tsx hookStateEvents). */
export function noteScreen({ name, title } = currentState()) {
  if (!name || name === screen) return
  screen = name
  screenSince = Date.now()
  remember("화면: " + cleanLabel(title || name))
}

let started = false
/** 누른 버튼을 기억하기 시작하고, 쌓인 기록을 보낸다. 한 번만 붙는다. */
export function startFallbackLog() {
  if (started) return
  started = true
  document.addEventListener("click", (e) => {
    try {
      const label = actionLabel(e.composedPath())
      if (label) remember(label)
    } catch {
      /* 기록 실패는 무시 */
    }
  }, true)
  window.setTimeout(() => void flush(), 10000)
}

function snapshot(kind: FallbackEvent["kind"]): FallbackEvent {
  noteScreen()
  const { title } = currentState()
  return { kind, screen, title: cleanLabel(title), actions: [...actions], screenMs: Date.now() - screenSince }
}

/** 이유와 의견은 사용자가 전송을 골랐을 때만 함께 기록한다. */
export function fallbackFeedback(reason?: FallbackReason, note?: string): Pick<FallbackEvent, "reason" | "note"> {
  if (!reason) return {}
  if (reason === "skip") return { reason }
  const text = cleanNote(note ?? "")
  return text ? { reason, note: text } : { reason }
}

/** 원래 화면으로 바꿀 때. 이유는 물은 경우에만. */
export function logFallback(kind: FallbackKind, reason?: FallbackReason, note?: string) {
  const event = { ...snapshot(kind), ...fallbackFeedback(reason, note) }
  if (kind !== "edit") {
    const open = read<Record<string, number>>(OPEN_KEY, {})
    write(OPEN_KEY, { ...open, [kind]: Date.now() })
  }
  enqueue(event)
}

/** 새 화면으로 돌아올 때. 원래 화면에 머문 시간을 남긴다. */
export function logReturn(kind: Exclude<FallbackKind, "edit">) {
  const open = read<Record<string, number>>(OPEN_KEY, {})
  const at = open[kind]
  if (!at) return
  delete open[kind]
  write(OPEN_KEY, open)
  const event = snapshot("return")
  event.from = kind
  event.backMs = Math.max(0, Date.now() - at)
  delete event.screenMs
  enqueue(event)
}

/** 이 화면에서 오늘 이유를 물어야 하는지. 물었다면 markAsked. */
export function needsReason(): boolean {
  noteScreen()
  return shouldAsk(read<Record<string, string>>(ASKED_KEY, {}), screen || "unknown", today())
}
export function markAsked() {
  const d = today()
  const asked = Object.fromEntries(Object.entries(read<Record<string, string>>(ASKED_KEY, {})).filter(([, v]) => v === d))
  write(ASKED_KEY, { ...asked, [screen || "unknown"]: d })
}

type Queued = { event: FallbackEvent; tries: number }

function enqueue(event: FallbackEvent) {
  const queue = read<Queued[]>(QUEUE_KEY, [])
  write(QUEUE_KEY, [...queue, { event, tries: 0 }].slice(-MAX_QUEUE))
  void flush()
}

let flushing = false
async function flush() {
  if (flushing) return
  const identity = memoIdentity()
  if (!identity) return
  const session: Session = { account: identity.account, url: MEMO_SERVER, profile: identity }
  flushing = true
  try {
    for (;;) {
      const queue = read<Queued[]>(QUEUE_KEY, [])
      if (!queue.length) break
      try {
        await request(session, "event", { event: queue[0].event }, 5000)
        write(QUEUE_KEY, read<Queued[]>(QUEUE_KEY, []).slice(1))
      } catch {
        // 서버가 없거나 거부하면 다음 기록 때 다시 보낸다. 다섯 번 실패한 기록은 버려 뒤 기록이 막히지 않게 한다.
        const [head, ...rest] = read<Queued[]>(QUEUE_KEY, [])
        write(QUEUE_KEY, head && head.tries + 1 < 5 ? [{ ...head, tries: head.tries + 1 }, ...rest] : rest)
        break
      }
    }
  } finally {
    flushing = false
  }
}
