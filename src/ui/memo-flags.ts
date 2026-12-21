/**
 * 중요 표시 공용 상태. 공동 메모(사내 서버)와 플레이오토 메모(주문·상품)를 같은 규칙으로 보여 준다.
 * 메모 창(TeamMemos)이 15초마다 받은 목록을 넣고, 주문 표·주문 상세·상품 메모는 읽기만 한다.
 */
import { useSyncExternalStore } from "react"
import type { MemoCode } from "@/bridge/erp-grid"
import type { Note } from "@/bridge/team-memos"

export type Mark = { by: string; at: number; author?: string }
export type Flag = Mark & { memo: string; code: MemoCode; target: string }
/** 플레이오토 메모 한 건에서 쓰는 값 */
export type MemoRef = { no: number; content: string; status: string }

export type MemoFlags = {
  /** 메모 서버가 플레이오토 메모 중요 표시를 지원하는지 */
  ready: boolean
  flags: Flag[]
  notes: Note[]
  names: Record<string, string>
  flag?: (memo: string, code: MemoCode, target: string, important: boolean) => Promise<void>
  note?: (note: Note, important: boolean) => Promise<void>
}

let state: MemoFlags = { ready: false, flags: [], notes: [], names: {} }
const listeners = new Set<() => void>()

export function setMemoFlags(next: Partial<MemoFlags>) {
  state = { ...state, ...next }
  listeners.forEach(l => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function useMemoFlags(): MemoFlags {
  return useSyncExternalStore(subscribe, () => state)
}

/** 공동 메모를 주문에 접수하면 플레이오토 메모 맨 앞에 이 표식이 붙는다. */
export function receiptId(content: string) {
  // 표식은 맨 앞에 글자로만 들어가므로 태그만 걷어 내고 찾는다.
  return content.replace(/<[^>]*>/g, "").trimStart().match(/^\[공동메모 ([0-9a-f-]{36})\]/i)?.[1]
}

export function receiptNote(s: MemoFlags, memo: Pick<MemoRef, "content">) {
  const id = receiptId(memo.content)
  return id ? s.notes.find(n => n.id === id) : undefined
}

export function markOf(s: MemoFlags, memo: Pick<MemoRef, "no" | "content">): Mark | undefined {
  const id = receiptId(memo.content)
  if (id) return s.notes.find(n => n.id === id)?.important
  return s.flags.find(f => f.memo === String(memo.no))
}

/** 완료되지 않은 중요 메모만 강조하고 위로 올린다. */
export function pinnedMemo(s: MemoFlags, memo: MemoRef) {
  return memo.status !== "완료" && !!markOf(s, memo)
}

export function canMark(s: MemoFlags, memo: MemoRef) {
  if (memo.status === "완료") return false
  const id = receiptId(memo.content)
  if (id) { const note = s.notes.find(n => n.id === id); return !!note && !note.completed && !!s.note }
  return s.ready && !!s.flag && Number.isSafeInteger(memo.no) && memo.no > 0
}

export async function setImportant(s: MemoFlags, memo: MemoRef, code: MemoCode, target: unknown, important: boolean) {
  const note = receiptNote(s, memo)
  if (note) {
    if (!s.note) throw Error("메모 서버에 연결된 뒤 다시 시도해 주세요.")
    return s.note(note, important)
  }
  if (!s.flag) throw Error("메모 서버에 연결된 뒤 다시 시도해 주세요.")
  return s.flag(String(memo.no), code, String(target), important)
}

/** 중요 메모를 완료하면 중요 표시도 함께 푼다. 실패해도 완료 처리는 유지되며 목록에서 강조만 남지 않는다. */
export async function clearAfterComplete(s: MemoFlags, memo: MemoRef, code: MemoCode, target: unknown) {
  if (!markOf(s, memo)) return
  try { await setImportant(s, memo, code, target, false) } catch { /* 완료된 메모는 강조하지 않는다 */ }
}

/**
 * 주문·상품에 완료되지 않은 중요 메모가 있는지. 표 행에는 메모별 상태가 없어
 * 모두 완료(memo_complete_yn)면 강조하지 않는다.
 */
export function targetImportant(s: MemoFlags, code: MemoCode, target: unknown, allDone: boolean) {
  if (allDone || target == null) return false
  const key = String(target)
  return s.flags.some(f => f.code === code && f.target === key) ||
    (code === "uniq" && s.notes.some(n => !!n.important && !n.completed && n.link?.uniq === key))
}
