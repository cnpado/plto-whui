/*
 * 주문재확인을 알리고, 먼저 맡은 한 명이 쇼핑몰을 확인해 플토를 같은 상태로 맞추게 한다.
 * 누가 맡았는지는 메모 서버가 정한다. 서버가 이전 버전이면 items가 없고, 클레임 목록은 전처럼 보인다.
 */
import { useEffect, useMemo, useRef, useState } from "react"
import { TriangleAlert } from "@/components/icons"
import { priceRequest as memoRequest } from "@/bridge/price-io"
import { applyRecheck, canRecheck, recheckHistory, recheckIO } from "@/bridge/recheck"
import { openSeller, readSellers, sellerKey } from "@/bridge/seller-center"
import { Notice } from "@/components/ui/notice"
import type { Claim } from "@/lib/claims"
import { mine, toRechecks, type Recheck, type RecheckChange, type RecheckRecord } from "@/lib/recheck"
import { RecheckDialog, RecheckMineNotice, RecheckNotice, RecheckTakenNotice } from "../Recheck"
import { setRecheckRecords, useRecheckFeed } from "../recheck-feed"

const text = (e: unknown) => e instanceof Error ? e.message : "메모 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요."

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
  const [taken, setTaken] = useState<Recheck | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState("")
  const working = useRef(false)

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

  async function call(op: string, id: string, data: object = {}) {
    const { rechecks } = await memoRequest<{ rechecks: RecheckRecord[] }>("recheck." + op, { id, ...data })
    setRecheckRecords(rechecks)
    return rechecks.find(r => r.id === id)
  }

  /** 맡고 처리 창을 연다. 이미 다른 직원이 맡았으면 누구인지 알린다. */
  async function take(item: Recheck) {
    if (working.current || !feed) return
    working.current = true
    setBusy(true)
    setProblem("")
    setTaken(null)
    onPick()
    try {
      const owner = (await call("take", item.id))?.owner
      if (owner && owner.by !== feed.me) setTaken({ ...item, owner: { name: feed.names[owner.by] ?? owner.by, mine: false, minutes: owner.minutes } })
      else {
        const claim = claims?.find(c => c.id === item.id)
        setActive({ item, claim, seller: !!sellerOf(claim) })
      }
    } catch (e) { setProblem(text(e)) } finally {
      working.current = false
      setBusy(false)
    }
  }

  const live = active && (items?.find(i => i.id === active.item.id) ?? active.item)
  const finish = async (op: string, data: object) => {
    await call(op, active!.item.id, data)
    setActive(null)
  }
  const others = feed ? feed.staff.filter(id => id !== feed.me) : []
  const view = <>
    {live && active && feed ? <RecheckDialog key={active.item.id} item={live} seller={active.seller} staff={others.map(id => feed.names[id] ?? id)}
      onSeller={() => {
        const seller = sellerOf(active.claim)
        const opened = !!seller && openSeller(seller)
        if (!opened) setActive({ ...active, seller: false })
        return opened
      }}
      apply={async status => {
        const records = await applyRecheck(recheckIO(account), memoRequest, feed.me, active.item, status)
        if (records) setRecheckRecords(records)
        refresh()
      }}
      onRepeat={status => finish("repeat", { to: status })}
      onLater={reason => finish("later", { reason })}
      onHand={name => finish("hand", { to: others.find(id => (feed.names[id] ?? id) === name) })}
      onClose={() => setActive(null)} />
    : items && (mine(items).length
      // 맡은 건을 끝내야 다음 건을 맡는다.
      ? <RecheckMineNotice items={items} busy={busy} onOpen={item => void take(item)} />
      : <RecheckNotice items={items} busy={busy} onTake={item => void take(item)} />)}
    {taken && <RecheckTakenNotice key={taken.id} item={taken} onClose={() => setTaken(null)} />}
    {problem && <Notice icon={TriangleAlert} tone="warning" title="주문재확인을 맡지 못했습니다" onClose={() => setProblem("")}>{problem}</Notice>}
  </>
  return { items, take, view }
}
