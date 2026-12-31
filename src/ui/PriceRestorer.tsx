/*
 * 예약한 원복을 실행한다. 화면에는 결과 알림만 나온다.
 * 메모 서버는 플토에 로그인할 수 없으므로, 원복일이 지나면 플토를 열어 둔 직원의 탭 하나가 그 직원의 권한으로 원래 가격을 저장한다.
 */
import { useEffect, useRef, useState } from "react"
import { canPrice, priceIO, priceRequest } from "@/bridge/price-io"
import { restorePriceRun } from "@/bridge/price-runs"
import { openOf } from "@/lib/price-run"
import { usePriceFeed } from "./price-feed"
import { RestoreNotice } from "./RestoreNotice"

export function PriceRestorer() {
  const feed = usePriceFeed()
  const busy = useRef(false)
  const stop = useRef<AbortController>(undefined)
  const [done, setDone] = useState<{ restored: number; left: number } | null>(null)

  useEffect(() => {
    const control = stop.current = new AbortController()
    return () => control.abort()
  }, [])
  useEffect(() => {
    if (busy.current || !feed.due.length || !canPrice()) return
    busy.current = true
    void (async () => {
      const total = { restored: 0, left: 0 }
      for (const id of feed.due) {
        try {
          const { run } = await restorePriceRun(priceRequest, priceIO, id, true, { signal: stop.current!.signal, onProgress: () => {} })
          total.restored += run.counts.restored ?? 0
          total.left += openOf(run) + (run.counts.kept ?? 0) + (run.counts.gone ?? 0)
        } catch { /* 다른 탭이 먼저 맡았거나 서버에 닿지 않았다. 다음 조회 때 다시 본다. */ }
      }
      if (total.restored || total.left) setDone(total)
      busy.current = false
    })()
  }, [feed])

  return done && <RestoreNotice {...done} onClose={() => setDone(null)} />
}
