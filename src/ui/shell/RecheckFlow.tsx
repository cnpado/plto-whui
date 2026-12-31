/*
 * 클레임 목록에서 고른 주문재확인을 처리 창에 잇는다. 담당을 정하지 않고 누구나 바로 연다(2026-12-31 사용자 요청).
 * 메모 서버가 이전 버전이면 items가 없고, 클레임 목록은 전처럼 보인다.
 */
import { useEffect, useMemo, useState } from "react"
import { priceRequest as memoRequest } from "@/bridge/price-io"
import { applyRecheck, canRecheck, recheckHistory, recheckIO, saveRecheck } from "@/bridge/recheck"
import { openSeller, readSellers, sellerKey } from "@/bridge/seller-center"
import type { Claim } from "@/lib/claims"
import { toRechecks, type Recheck, type RecheckChange } from "@/lib/recheck"
import { RecheckDialog } from "../Recheck"
import { setRecheckRecords, useRecheckFeed } from "../recheck-feed"

function sellerOf(claim?: Claim) {
  const found = claim ? readSellers().filter(s => s.key === sellerKey(claim.shopCode, claim.account)) : []
  return found.length === 1 ? found[0] : null
}

export function useRechecks({ account, claims, checkedAt, refresh, onPick }: {
  account: string
  claims: Claim[] | null
  /** claims를 조회하기 시작한 시각 */
  checkedAt: number
  refresh: () => void
  /** 목록에서 골랐을 때. 열린 목록을 닫는다 */
  onPick: () => void
}) {
  const feed = useRecheckFeed()
  const [history, setHistory] = useState<Map<string, RecheckChange[]>>(new Map())
  const [active, setActive] = useState<{ item: Recheck; claim?: Claim; seller: boolean } | null>(null)

  const items = useMemo(() => feed && claims && canRecheck() ? toRechecks(claims, checkedAt, feed, history) : undefined, [feed, claims, checkedAt, history])
  const ready = !!items
  const numbers = [...new Set(items?.map(i => i.number))].sort().join("\n")
  // 되돌아온 주문은 다시 조회할 때마다 내역이 늘 수 있다. 목록을 새로 받으면 함께 읽는다.
  useEffect(() => {
    if (!ready || !numbers) return
    let stale = false
    recheckHistory(numbers.split("\n")).then(h => { if (!stale) setHistory(h) }, () => { /* 볼 권한이 없으면 메모 서버의 처리 기록만 보인다. */ })
    return () => { stale = true }
  }, [ready, numbers, checkedAt])

  function open(item: Recheck) {
    onPick()
    const claim = claims?.find(c => c.id === item.id)
    setActive({ item, claim, seller: !!sellerOf(claim) })
  }

  const live = active && (items?.find(i => i.id === active.item.id) ?? active.item)
  const finish = async (op: "later" | "repeat", data: object) => {
    setRecheckRecords(await saveRecheck(memoRequest, op, active!.item.id, data))
    setActive(null)
  }
  const view = live && active ? <RecheckDialog key={active.item.id} item={live} seller={active.seller}
      onSeller={() => {
        const seller = sellerOf(active.claim)
        const opened = !!seller && openSeller(seller)
        if (!opened) setActive({ ...active, seller: false })
        return opened
      }}
      apply={async status => {
        const records = await applyRecheck(recheckIO(account), memoRequest, active.item, status)
        if (records) setRecheckRecords(records)
        refresh()
      }}
      onRepeat={status => finish("repeat", { to: status })}
      onLater={reason => finish("later", { reason })}
      onClose={() => setActive(null)} /> : null
  return { items, open, view }
}
