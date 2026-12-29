import { useCallback, useEffect, useRef, useState } from "react"
import type { Feed } from "@/bridge/team-memos"
import { compareMemos, loudNews, parseSeenMemos, type SeenMemos } from "@/lib/memo-work"

/** 새 메모를 계정별로 이 브라우저에 기억한다. 저장값에는 메모 번호만 둔다. 메모를 열면 지우고 목록의 「새」 표시만 남긴다. */
export function useMemoNews(account: string, feed: Feed | undefined, open: boolean) {
  const key = "whui:memos-seen:" + account
  const load = useCallback(() => {
    try { return parseSeenMemos(localStorage.getItem(key)) } catch { return null }
  }, [key])
  const [seen, setSeen] = useState(load)
  const [marks, setMarks] = useState<string[]>([])
  const memory = useRef(seen)
  const wasOpen = useRef(false)
  const save = useCallback((next: SeenMemos) => {
    const raw = JSON.stringify(next)
    if (raw === JSON.stringify(memory.current)) return
    memory.current = next
    setSeen(next)
    try { localStorage.setItem(key, raw) } catch { /* 저장하지 못해도 이 화면에서는 이어진다 */ }
  }, [key])
  useEffect(() => {
    if (!feed) return
    const next = compareMemos(feed.notes, feed.me, load() ?? memory.current)
    // 창을 열어 둔 채 다른 곳을 보는 동안 온 메모는 새 메모로 남긴다.
    if (!open || document.hidden) { wasOpen.current = open; return save(next) }
    const first = !wasOpen.current
    wasOpen.current = true
    if (first || next.fresh.length) setMarks(old => [...new Set([...(first ? [] : old), ...next.fresh])])
    save({ ...next, fresh: [], call: [] })
  }, [feed, open, load, save])
  useEffect(() => {
    const sync = (e: StorageEvent) => { if (e.key === key) { memory.current = parseSeenMemos(e.newValue); setSeen(memory.current) } }
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [key])
  const dismiss = useCallback(() => {
    const now = load() ?? memory.current
    if (now) save({ ...now, call: [] })
  }, [load, save])
  return { fresh: !!feed && loudNews(feed.notes, feed.me, seen), tagged: seen?.call.length ?? 0, marks, dismiss }
}
