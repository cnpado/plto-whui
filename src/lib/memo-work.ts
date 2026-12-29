/** 업무 탭 줄의 메모 숫자: 무엇을 세고, 무엇이 급하고, 무엇이 새로 들어왔는지. 클레임(lib/claims.ts)과 같은 뜻으로 보인다. */
import { pinned, requested, type LogMemo } from "@/bridge/memo-log"
import type { FlagRecord, Note } from "@/bridge/team-memos"

/**
 * 끝나지 않은 공동 메모(주문 연결 대기·전화상담 포함), 아직 확인하지 않은 태그, 중요 표시한 메모.
 * 플레이오토 메모는 메모 창을 열어야 읽으므로 중요 표시한 것만 센다. 창을 여닫을 때 숫자가 바뀌지 않아야 한다.
 */
export function memoWork(notes: Note[], flags: FlagRecord[], logs: LogMemo[], me: string) {
  const receipts = new Map(logs.flatMap(l => l.receipt ? [[l.receipt, l] as const] : []))
  const done = new Set(logs.filter(l => l.status === "완료").map(l => l.id.slice(4)))
  let count = 0
  let urgent = false
  for (const note of notes) {
    const hot = requested(note, me) || pinned({ note, log: receipts.get(note.id) })
    if (hot || (!note.completed && !note.link)) count++
    urgent ||= hot
  }
  const erp = flags.filter(f => !done.has(f.memo)).length
  return { count: count + erp, urgent: urgent || erp > 0 }
}

/** call: 말풍선으로 알릴 태그. 메모를 열거나 말풍선을 닫을 때까지 남는다 */
export type SeenMemos = { known: string[]; fresh: string[]; call: string[] }

export function parseSeenMemos(raw: string | null): SeenMemos | null {
  try {
    const v = JSON.parse(raw ?? "null")
    const list = (a: unknown) => Array.isArray(a) && a.every(x => typeof x === "string")
    return list(v?.known) && list(v?.fresh) && list(v?.call) ? { known: v.known, fresh: v.fresh, call: v.call } : null
  } catch { return null }
}

/** 다른 직원이 쓴 새 메모와 나를 태그한 메시지만 새 소식이다. 다른 답글까지 넣으면 늘 켜져 있게 된다. */
export function compareMemos(notes: Note[], me: string, seen: SeenMemos | null): SeenMemos {
  const known: string[] = [], active = new Set<string>()
  for (const note of notes) {
    if (note.messages[0] && note.messages[0].by !== me) {
      known.push("n:" + note.id)
      if (!note.completed && !note.link) active.add("n:" + note.id)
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
  return { known, fresh: keep(seen?.fresh, added), call: keep(seen?.call, added.filter(k => k.startsWith("t:"))) }
}

export const freshNote = (note: Note, marks: string[]) => marks.some(k => k.slice(2).split(":")[0] === note.id)
