/*
 * 클레임을 3분마다 확인해 「알림」 버튼과 패널의 클레임 탭, 오른쪽 아래 알림에 잇는다. 여기서는 플토의 주문 조회만 쓴다.
 * 주문을 바꾸는 것은 직원이 확인하고 누르는 주문재확인 처리(RecheckFlow)뿐이다.
 * 본 클레임과 알림 설정은 계정별로 이 브라우저에 남긴다. 저장값에는 주문 식별자와 종류만 둔다.
 */
import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { TriangleAlert } from "@/components/icons"
import { dispatchOrders } from "@/bridge/shipment-orders"
import { transitioning, workTabKey } from "@/bridge/erp-shell"
import { openDestination } from "@/bridge/memo-nav"
import { Notice } from "@/components/ui/notice"
import { claimCounts, claimQuery, compareClaims, groupClaims, heldClaims, parseSeen, releaseClaims, toClaim, type Claim, type SeenClaims } from "@/lib/claims"
import { usePortalContainer } from "@/lib/portal"
import { closeAlerts, openAlerts, setClaimSummary, tabOpen, useAlerts } from "../alert-state"
import { ClaimNotice, ClaimPanel } from "../ClaimPanel"
import { setClaimStops, StopNotice } from "../ClaimStop"
import { useRechecks } from "./RecheckFlow"

const EVERY = 180_000
const TICK = 15_000
/** 두 번 넘게 연달아 실패하면 간격을 늘린다(최대 30분). */
const wait = (failures: number) => Math.min(EVERY * 2 ** Math.max(0, failures - 1), 1_800_000)

function store(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* 저장하지 못해도 이 화면에서는 이어진다 */ }
}
function load(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}

export function ClaimCenter({ account, onScreen }: { account: string; onScreen: () => void }) {
  const base = account.replace("whui:tabs:", "whui:claims:")
  const [claims, setClaims] = useState<Claim[] | null>(null)
  const [checkedAt, setCheckedAt] = useState(0)
  const [seen, setSeen] = useState<SeenClaims | null>(() => parseSeen(load(base)))
  const [marks, setMarks] = useState<SeenClaims | null>(null)
  const [failed, setFailed] = useState(false)
  const panel = useAlerts()
  // 전화 상담 창이 덮고 있으면 보지 않는 것으로 친다.
  const open = tabOpen(panel, "claim") && !panel.phone
  const portal = usePortalContainer()
  const [added, setAdded] = useState<Claim[]>([])
  const [problem, setProblem] = useState("")
  const [alerts, setAlerts] = useState(() => load(base + ":alerts") !== "off")
  const memory = useRef(seen)
  const live = useRef({ open, alerts })
  useEffect(() => { live.current = { open, alerts } })
  const checked = useRef(0)
  const failures = useRef(0)
  const busy = useRef(false)

  const save = useCallback((next: SeenClaims) => {
    memory.current = next
    setSeen(next)
    store(base, JSON.stringify(next))
  }, [base])

  /** 본 것으로 저장해도 목록의 점은 패널을 닫을 때까지 남긴다. */
  const mark = useCallback((next: SeenClaims) => setMarks(old => ({ ...next, fresh: [...old?.fresh ?? [], ...next.fresh] })), [])

  const check = useCallback(async (signal: AbortSignal) => {
    if (busy.current || transitioning() || workTabKey() !== account) return
    busy.current = true
    const started = checked.current = Date.now()
    // 보지 않는 탭은 다른 탭이 방금 확인했으면 쉰다(tick).
    store(base + ":at", String(checked.current))
    try {
      const rows = await dispatchOrders(account, claimQuery(), signal)
      if (signal.aborted) return
      const list = rows.flatMap(r => toClaim(r.entity) ?? [])
      // 다른 탭이 먼저 알린 건은 저장값에 이미 있다.
      const result = compareClaims(list, parseSeen(load(base)) ?? memory.current)
      failures.current = 0
      setFailed(false)
      setClaims(list)
      setCheckedAt(started)
      if (live.current.open) {
        mark(result.seen)
        save({ ...result.seen, fresh: [] })
        return
      }
      save(result.seen)
      if (!result.added.length || !live.current.alerts) return
      if (document.hidden) window.dispatchEvent(new CustomEvent("whui:claims", { detail: JSON.stringify({
        account, counts: claimCounts(result.added), stop: result.added.filter(c => c.stop).length,
      }) }))
      else setAdded(old => [...old, ...result.added.filter(c => !c.stop)])
    } catch {
      if (signal.aborted) return
      failures.current++
      // 한 번 놓친 것은 다음 확인 때 풀리므로 알리지 않는다. 목록을 보고 있으면 바로 알린다.
      setFailed(failures.current > 1 || live.current.open)
    } finally { busy.current = false }
  }, [account, base, mark, save])

  const abort = useRef<AbortController>(undefined)
  useEffect(() => {
    const controller = abort.current = new AbortController()
    function tick() {
      const now = Date.now()
      const last = document.hidden ? Math.max(checked.current, Number(load(base + ":at")) || 0) : checked.current
      if (now - last >= wait(failures.current)) void check(controller.signal)
    }
    // 화면을 여는 첫 조회와 겹치지 않게 조금 늦춘다.
    const first = window.setTimeout(tick, 5000)
    const timer = window.setInterval(tick, TICK)
    const sync = (e: StorageEvent) => {
      if (e.key === base) { memory.current = parseSeen(e.newValue); setSeen(memory.current) }
      if (e.key === base + ":alerts") setAlerts(e.newValue !== "off")
    }
    document.addEventListener("visibilitychange", tick)
    window.addEventListener("storage", sync)
    return () => {
      controller.abort()
      window.clearTimeout(first)
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", tick)
      window.removeEventListener("storage", sync)
    }
  }, [base, check])

  useEffect(() => { setClaimStops(claims?.filter(c => c.stop) ?? []) }, [claims])
  // 계정이 바뀌면 이전 계정의 표시를 남기지 않는다.
  useEffect(() => () => setClaimStops([]), [])

  useEffect(() => {
    if (!open) return
    setAdded([])
    if (memory.current?.fresh.length) {
      mark(memory.current)
      save({ ...memory.current, fresh: [] })
    }
    // 처리한 건이 남아 보이지 않게 볼 때 다시 확인한다.
    if (Date.now() - checked.current > 10_000 && abort.current) void check(abort.current.signal)
  }, [open, check, mark, save])
  useEffect(() => { if (!panel.open) setMarks(null) }, [panel.open])
  useEffect(() => {
    const { stop, pinned } = groupClaims(claims ?? [])
    setClaimSummary({ count: stop.length + pinned.length, urgent: stop.length > 0, fresh: !open && !!seen?.fresh.length, failed })
  }, [claims, seen, open, failed])
  useEffect(() => () => setClaimSummary(null), [])
  useEffect(() => {
    // Windows 알림을 누르면 이 탭으로 돌아와 목록을 연다.
    const on = (e: Event) => { if ((e as CustomEvent).detail === account) openAlerts("claim") }
    window.addEventListener("whui:open-claims", on)
    return () => window.removeEventListener("whui:open-claims", on)
  }, [account])

  function pick(claim: Claim) {
    // 직접 열어 본 취소요청은 확인한 것으로 친다.
    if (claim.stop) confirm([claim])
    closeAlerts()
    setProblem("")
    openDestination({ kind: "claim", number: claim.number, ordered: claim.ordered })
      .catch(e => setProblem(e instanceof Error ? e.message : "클레임 화면을 열지 못했습니다."))
  }

  const rechecks = useRechecks({ account, claims, checkedAt, onPick: closeAlerts,
    refresh: () => { if (abort.current) void check(abort.current.signal) } })

  const held = alerts ? heldClaims(claims ?? [], seen) : []
  // 확인을 누르는 사이 다른 탭이 저장한 새 건을 지우지 않도록 화면에 보인 건만 뺀다.
  const confirm = (list = held) => {
    const now = parseSeen(load(base)) ?? memory.current
    if (now) save(releaseClaims(now, list))
  }

  return <>
    {open && portal && createPortal(<ClaimPanel claims={claims} seen={marks} failed={failed}
      onRefresh={() => { if (abort.current) void check(abort.current.signal) }}
      onPick={pick} onScreen={() => { closeAlerts(); onScreen() }}
      alerts={alerts} onAlerts={on => { setAlerts(on); store(base + ":alerts", on ? "on" : "off") }}
      rechecks={rechecks.items} onRecheck={rechecks.open} />, portal)}
    {rechecks.view}
    <ClaimNotice key={added.map(c => c.id).join()} claims={added} onOpen={() => openAlerts("claim")} onClose={() => setAdded([])} />
    {/* 클레임 탭을 보는 동안에는 맨 위 붉은 면이 같은 내용을 보여 준다. */}
    <StopNotice claims={open ? [] : held} onOpen={() => { confirm(); openAlerts("claim") }} onConfirm={() => confirm()} />
    {problem && <Notice icon={TriangleAlert} tone="warning" title="클레임을 열지 못했습니다" onClose={() => setProblem("")}>{problem}</Notice>}
  </>
}
