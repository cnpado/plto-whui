import { useEffect, useState } from "react"
import { timeText } from "@/lib/date"
import { RefreshCw } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { refreshAge, manualRefresh } from "@/bridge/table-refresh"
import type { ErpSearch } from "@/bridge/erp-search"

export function RefreshButton({ at, search, loading }: { at: number; search: ErpSearch; loading: boolean }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!at) return
    let timer: number
    function tick() {
      window.clearTimeout(timer)
      const time = Date.now()
      setNow(time)
      timer = window.setTimeout(tick, 60_000 - Math.max(0, time - at) % 60_000)
    }
    tick()
    document.addEventListener("visibilitychange", tick)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [at])

  const age = refreshAge(at, now)
  if (!age && !loading) return null
  const title = at ? "마지막 갱신 " + timeText(+new Date(at)) : "갱신 중"
  return <Button
    variant={age?.urgent ? "default" : "secondary"} size="sm"
    className="rounded-full px-3 text-label" title={title} aria-keyshortcuts="F5"
    aria-label={loading ? "갱신 중" : age?.text + " · 새로고침 (F5)"}
    disabled={loading} onClick={() => manualRefresh(search.view, () => search.reload())}>
    <RefreshCw className={loading ? "motion-safe:animate-spin" : undefined} />
    {loading ? "갱신 중" : <>
      <span className="hidden @[470px]:inline">{age?.text}</span>
      <span className="hidden @[630px]:inline">새로고침</span>
      <kbd className="hidden font-sans text-caption opacity-80 @[630px]:inline">F5</kbd>
    </>}
  </Button>
}
