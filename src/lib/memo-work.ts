/** 업무 탭 줄의 메모 숫자: 무엇을 세고, 무엇이 새로 들어왔는지. */
import { awaiting, noticePending, pinned, type LogMemo } from "@/bridge/memo-log"
import type { FlagRecord, Note } from "@/bridge/team-memos"

/**
 * 꼭 봐야 하는 메모만 센다: 확인하지 않은 태그와 공지, 고정한 진행 중 메모(2026-12-29 사용자 요청).
 * 끝나지 않은 일반 메모까지 세면 숫자가 늘 떠 있어 무시하게 된다. 일반 메모는 메모 창에서만 보인다.
 * 주문보류 때 자동으로 고정된 메모도 뺀다. 보류 주문은 보류 화면에서 따로 본다.
 */
export function memoWork(notes: Note[], flags: FlagRecord[], logs: LogMemo[], me: string) {
  const receipts = new Map(logs.flatMap(l => l.receipt ? [[l.receipt, l] as const] : []))
  const done = new Set(logs.filter(l => l.status === "완료").map(l => l.id.slice(4)))
  return notes.filter(note => awaiting(note, me) || pinned({ note, log: receipts.get(note.id) })).length +
    flags.filter(f => f.reason !== "hold" && !done.has(f.memo)).length
}

/** call: 말풍선으로 알릴 태그와 공지. 메모를 열거나 말풍선을 닫을 때까지 남는다 */
export type SeenMemos = { known: string[]; fresh: string[]; call: string[] }

export function parseSeenMemos(raw: string | null): SeenMemos | null {
  try {
    const v = JSON.parse(raw ?? "null")
    const list = (a: unknown) => Array.isArray(a) && a.every(x => typeof x === "string")
    return list(v?.known) && list(v?.fresh) && list(v?.call) ? { known: v.known, fresh: v.fresh, call: v.call } : null
  } catch { return null }
}

/** 다른 직원이 쓴 새 메모, 새 공지, 나를 태그한 메시지만 새 소식이다. 다른 답글까지 넣으면 늘 켜져 있게 된다. */
export function compareMemos(notes: Note[], me: string, seen: SeenMemos | null): SeenMemos {
  const known: string[] = [], active = new Set<string>()
  for (const note of notes) {
    if (note.messages[0] && note.messages[0].by !== me) {
      known.push("n:" + note.id)
      if (!note.completed && !note.link) active.add("n:" + note.id)
    }
    if (note.notice && note.notice.by !== me) {
      const key = "p:" + note.id + ":" + note.notice.at
      known.push(key)
      if (noticePending(note, me)) active.add(key)
    }
    for (const m of note.messages) if (m.by !== me && m.to.includes(me)) {
      const key = "t:" + note.id + ":" + m.seq
      known.push(key)
      if (!m.seen.includes(me)) active.add(key)
    }
  }
  // 처음 쓰는 PC에서는 쌓여 있던 메모를 새 소식으로 알리지 않는다.
  const added = seen ? known.filter(k => !seen.known.includes(k)) : []
  const keep = (old: string[] = [], more: string[]) => [...new Set([...old, ...more])].filter(k => active.has(k))
  return { known, fresh: keep(seen?.fresh, added), call: keep(seen?.call, added.filter(k => !k.startsWith("n:"))) }
}

export const freshNote = (note: Note, marks: string[]) => marks.some(k => k.slice(2).split(":")[0] === note.id)

/** 숫자를 채운 원으로 바꿀 새 소식. 일반 메모가 새로 와도 목록에만 「새」를 붙인다. */
export const loudNews = (notes: Note[], me: string, seen: SeenMemos | null) =>
  !!seen && notes.some(n => (awaiting(n, me) || pinned({ note: n })) && freshNote(n, seen.fresh))
