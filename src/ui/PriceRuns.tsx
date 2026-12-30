/*
 * 가격 일괄 조정 창의 「진행 중」과 「지난 기록」. 왼쪽에서 조정을 고르고 오른쪽에서 상품별 가격과 이력을 보고 원복한다.
 */
import { useEffect, useRef, useState } from "react"
import { RefreshCw } from "@/components/icons"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { ListButton } from "@/components/ui/list-button"
import type { PriceProduct } from "@/bridge/price-products"
import type { PriceHooks, RestoreReport } from "@/bridge/price-runs"
import { daysLeft, logText, openOf, runStatus, runTitle, totalOf, type PriceItemState, type PriceRun, type PriceRunItem } from "@/lib/price-run"
import { dayText, timeText } from "@/lib/date"
import { saleStatus } from "@/bridge/sale-status"
import { cn } from "@/lib/utils"
import { GroupTable } from "./GroupTable"
import { RestoreDate } from "./RestoreDate"
import { StatusBadge } from "./StatusBadge"
import { LoadFailed, ReloadWarning } from "@/components/ui/load-failed"
import { Loading } from "@/components/ui/loading"

export interface PriceBook {
  list: () => Promise<PriceRun[]>
  items: (id: string) => Promise<{ run: PriceRun; items: PriceRunItem[] }>
  /** 다른 조정에 들어 있어 지금 고를 수 없는 상품 */
  held: () => Promise<{ id: string; due: number | null }[]>
  /** 플토의 지금 가격과 상태 */
  current: (items: PriceRunItem[]) => Promise<PriceProduct[]>
  restore: (id: string, hooks: PriceHooks) => Promise<RestoreReport>
  setDue: (run: PriceRun, due: number | null) => Promise<PriceRun>
  close: (run: PriceRun) => Promise<PriceRun>
  sent: (run: PriceRun) => Promise<PriceRun>
}

/** 이보다 많으면 창을 열 때마다 조회하지 않고 버튼을 눌렀을 때만 확인한다. */
const AUTO_CHECK = 300
const won = (n: number) => n.toLocaleString("ko-KR")
const message = (error: unknown) => error instanceof Error ? error.message : "가격 조정 기록을 불러오지 못했습니다."
const STATE: Record<PriceItemState, string> = {
  waiting: "저장 확인 못 함", changed: "조정됨", failed: "저장 안 됨", restored: "원복됨", kept: "그대로 둠", gone: "찾을 수 없음",
}

export function PriceRuns({ book, runs, failed, reading, done, onRuns, onBusy }: {
  book: PriceBook
  /** 보이는 기록. 아직 받지 못했으면 null */
  runs: PriceRun[] | null
  failed: string
  reading: boolean
  /** 지난 기록인지 */
  done: boolean
  /** 목록을 다시 받는다. */
  onRuns: () => Promise<void>
  onBusy: (busy: boolean) => void
}) {
  const [picked, setPicked] = useState<string>()
  const [busy, setBusy] = useState(false)
  const run = runs?.find(r => r.id === picked) ?? runs?.[0]
  const lock = (on: boolean) => { setBusy(on); onBusy(on) }

  if (failed && !runs) return <div className="face-panel flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-lg bg-background">
    <LoadFailed reading={reading} reload={() => void onRuns()}>{failed}</LoadFailed>
  </div>
  if (!runs) return <Loading className="m-auto">기록을 불러오는 중…</Loading>
  if (!run) return <div className="face-panel flex min-h-0 flex-1 items-center justify-center rounded-lg bg-background">
    <EmptyMessage>{failed
      ? done ? "마지막 조회 때 끝난 가격 조정은 없었습니다." : "마지막 조회 때 진행 중인 가격 조정은 없었습니다."
      : done ? "끝난 가격 조정이 없습니다." : "진행 중인 가격 조정이 없습니다. ‘새 조정’에서 시작하세요."}</EmptyMessage>
  </div>
  return <div className="flex min-h-0 flex-1 gap-4 max-md:flex-col">
    <ul aria-label={done ? "지난 가격 조정" : "진행 중인 가격 조정"} className="face-panel w-80 shrink-0 space-y-1 overflow-y-auto rounded-lg bg-background p-2 max-lg:w-64 max-md:max-h-48 max-md:w-full">
      {runs.map(r => {
        const status = runStatus(r), on = r.id === run.id
        return <li key={r.id}><ListButton picked={on} aria-pressed={on} disabled={busy && !on} className="w-full flex-col items-stretch gap-1 px-3" onClick={() => setPicked(r.id)}>
          <span className="flex items-center justify-between gap-2">
            <b className="font-semibold">{runTitle(r)} · {won(totalOf(r.counts))}개</b>
            <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
          </span>
          <span className="truncate text-muted-foreground" title={r.title}>{r.title}</span>
          <span className="truncate text-label text-muted-foreground">{r.shops.join(", ")} · {dayText(r.at)} {r.by}</span>
        </ListButton></li>
      })}
    </ul>
    <RunDetail key={run.id} stale={!!failed} book={book} run={run} onRuns={onRuns} onBusy={lock} />
  </div>
}

function RunDetail({ book, run, stale, onRuns, onBusy }: { stale: boolean; book: PriceBook; run: PriceRun; onRuns: () => Promise<void>; onBusy: (busy: boolean) => void }) {
  const [items, setItems] = useState<PriceRunItem[] | null>(null)
  const [now, setNow] = useState<ReadonlyMap<string, PriceProduct> | null>(null)
  const [checking, setChecking] = useState(false)
  const [reading, setReading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const latest = useRef(0)
  const [error, setError] = useState("")
  const [ask, setAsk] = useState<"restore" | "close" | null>(null)
  const [working, setWorking] = useState<"restore" | "save" | null>(null)
  const [sent, setSent] = useState(0)
  const [stopping, setStopping] = useState(false)
  const [issues, setIssues] = useState<string[]>([])
  const stop = useRef<AbortController | null>(null)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const check = async (list: PriceRunItem[], ticket = ++latest.current) => {
    setChecking(true)
    try {
      const found = await book.current(list)
      if (alive.current && ticket === latest.current) {
        setNow(new Map(found.map(p => [p.id, p])))
        setLoadError("")
      }
    } catch (e) {
      if (alive.current && ticket === latest.current) setLoadError(message(e))
    } finally {
      if (alive.current && ticket === latest.current) setChecking(false)
    }
  }
  const read = async () => {
    const ticket = ++latest.current
    setReading(true)
    setChecking(false)
    try {
      const { items: list } = await book.items(run.id)
      if (!alive.current || ticket !== latest.current) return
      setItems(list)
      setLoadError("")
      if (list.length <= AUTO_CHECK) await check(list, ticket)
      else setNow(null)
    } catch (e) {
      if (alive.current && ticket === latest.current) setLoadError(message(e))
    } finally {
      if (alive.current && ticket === latest.current) setReading(false)
    }
  }
  // 다른 직원이 같은 상태에서 원복일이나 상품을 바꿔도 이전 확인을 이어서 쓸 수 없다.
  useEffect(() => {
    setAsk(null)
    if (!stop.current) void read()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.id, run.version, run.state, run.busy])

  useEffect(() => {
    if (!working) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [working])

  const blocked = stale || reading || checking || !!loadError || !items || !!working || run.busy
  const change = async (kind: "restore" | "save", work: () => Promise<unknown>) => {
    if (blocked) return
    setWorking(kind)
    setAsk(null)
    setError("")
    onBusy(true)
    try { await work() } catch (e) { if (alive.current) setError(message(e)) }
    stop.current = null
    await onRuns()
    onBusy(false)
    if (!alive.current) return
    setWorking(null)
    if (kind === "restore") await read()
  }
  const restore = () => change("restore", async () => {
    const control = stop.current = new AbortController()
    setSent(0)
    setStopping(false)
    setIssues([])
    const report = await book.restore(run.id, { signal: control.signal, onProgress: setSent })
    if (alive.current) setIssues(report.issues)
  })

  const status = runStatus(working === "restore" ? { ...run, state: "restoring", busy: true } : run), open = openOf(run), live = run.state !== "done"
  const products = items ? new Set(items.map(i => i.product)).size : null
  const groups = new Map<number, PriceRunItem[]>()
  for (const i of items ?? []) groups.set(i.product, [...groups.get(i.product) ?? [], i])
  const moved = (i: PriceRunItem) => { const p = now?.get(i.id); return !!p && (i.state === "changed" || i.state === "waiting") && p.price !== i.after && p.price !== i.before }
  const movedCount = (items ?? []).filter(moved).length
  /** 저장이 끊긴 상품은 지금 가격으로 어디까지 됐는지 알려 준다. */
  const stateText = (i: PriceRunItem): [string, boolean] => {
    const price = now?.get(i.id)?.price
    if (i.state === "waiting" && price === i.after) return [STATE.changed, false]
    if (i.state === "waiting" && price === i.before) return [STATE.failed, false]
    if (i.state === "changed" && run.error && live) return ["원복 못 함", true]
    return [STATE[i.state], ["failed", "waiting", "gone"].includes(i.state)]
  }
  const unsent = !live && !run.transfer ? 0 : (items ?? []).filter(i => i.state !== "failed" && now?.get(i.id)?.status === "수정대기").length
  const stuck = live && !run.busy && run.state !== "active"

  return <div role="group" aria-label="고른 가격 조정" className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
    <section className="shrink-0 space-y-2">
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="panel-heading">{runTitle(run)} · 쇼핑몰 상품 {won(totalOf(run.counts))}개</h3>
        <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
        {live && !working && run.state === "active" && !run.error && run.due != null && run.due > Date.now() && <span className="text-label text-muted-foreground">{daysLeft(run.due)}일 남음</span>}
      </div>
    </section>

    <div className="-mr-3 min-h-0 flex-1 overflow-y-auto pr-3">
      {!items ? loadError ? <LoadFailed className="h-full justify-center p-4" reading={reading} reload={() => void read()}>{loadError}</LoadFailed> : <Loading className="h-full p-4">상품을 불러오는 중…</Loading>
      : <GroupTable label="조정한 상품"
          columns={[{ key: "name", title: `상품 ${won(products ?? 0)}개` }, { key: "before", title: "조정 전", className: "w-20", align: "right" }, { key: "after", title: "조정가", className: "w-20", align: "right" },
            { key: "now", className: "w-28", align: "right", title: <span className="inline-flex items-center gap-1">지금 가격
              <Button variant="ghost" size="icon-xs" aria-label="지금 가격 다시 확인" title="지금 가격 다시 확인" disabled={checking || reading || !!working || !!loadError} onClick={() => void check(items)}><RefreshCw className={cn(checking && "motion-safe:animate-spin")} /></Button></span> },
            { key: "status", title: "판매 상태", className: "w-24" }, { key: "state", title: "처리", className: "w-28" }]}
          groups={[...groups].map(([product, list]) => ({
            key: String(product), title: list[0].title, code: list[0].masterCode,
            rows: list.map(i => {
              const p = now?.get(i.id), [label, bad] = stateText(i)
              return { key: i.id, cells: [
                <p className="truncate" title={[i.shop, i.account, i.code].join(" · ")}>{i.shop} <span className="text-muted-foreground">{i.account} · {i.code}</span></p>,
                won(i.before), won(i.after),
                <span className={cn("font-semibold", moved(i) && "text-warning-fg")}>{p ? won(p.price) : now ? "없음" : "-"}</span>,
                p ? <StatusBadge tone={saleStatus(p.status)?.tone ?? null}>{p.status || "-"}</StatusBadge> : "-",
                <span className={bad ? "text-danger-fg" : "text-muted-foreground"}>{label}</span>,
              ] }
            }),
          }))} />}
    </div>

    <section className="face-panel shrink-0 space-y-2 rounded-lg bg-background p-3">
    <h4 className="text-label font-semibold">처리 이력</h4>
    <ol aria-label="처리 이력" className="max-h-20 space-y-1 [@media(max-height:720px)]:max-h-9 overflow-y-auto text-label">
      {[...run.log].reverse().map((entry, i) => <li key={i} className="flex gap-3">
        <time className="w-36 shrink-0 text-muted-foreground tabular-nums">{timeText(entry.at)}</time>
        <span className="min-w-0 break-words">{logText(entry)}{entry.by && <span className="text-muted-foreground"> · {entry.by}</span>}{entry.error && <span className="text-danger-fg"> · {entry.error}</span>}</span>
      </li>)}
    </ol>
    </section>

    {/* 원복할지 정하기 전에 읽을 것이라 버튼 바로 위에 둔다. */}
    <div className="shrink-0 space-y-2 empty:hidden">
      {stuck && <Alert variant="warning"><AlertTitle>{run.state === "applying" ? "가격을 저장하는 도중에 화면이 닫혔습니다." : "원복하는 도중에 화면이 닫혔습니다."}</AlertTitle>
        <AlertDescription>원래 가격은 모두 남아 있습니다. ‘지금 원복’을 누르면 새 가격이 저장된 상품만 되돌립니다.</AlertDescription></Alert>}
      {run.error && live && <Alert variant="destructive"><AlertTitle>쇼핑몰 상품 {won(open)}개를 원복하지 못했습니다.</AlertTitle><AlertDescription>{run.error}</AlertDescription></Alert>}
      {issues.length > 0 && !run.error && <Alert variant="destructive"><AlertTitle>확인할 상품이 있습니다.</AlertTitle><AlertDescription>{issues.map((text, i) => <p key={i}>{text}</p>)}</AlertDescription></Alert>}
      {run.transfer && <Alert variant="warning"><AlertTitle>원복한 가격은 플토에만 저장됐습니다.</AlertTitle>
        <AlertDescription>상품 목록에서 수정대기인 상품을 골라 상품전송하세요. 보낸 뒤 ‘상품전송 완료’를 누르면 확인 목록에서 빠집니다.</AlertDescription></Alert>}
      {live && !stuck && !run.busy && movedCount > 0 && <Alert variant="warning"><AlertTitle>조정한 뒤 가격이 다시 바뀐 상품이 {won(movedCount)}개 있습니다.</AlertTitle>
        <AlertDescription>이 상품은 원복해도 지금 가격을 그대로 둡니다.</AlertDescription></Alert>}
      {loadError && items && <ReloadWarning reload={() => void read()} reading={reading}>
        상품이나 가격을 갱신하지 못했습니다. 다시 불러온 뒤 변경할 수 있습니다.
      </ReloadWarning>}
      {error && items && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    </div>
    {(live || run.transfer || working) && <footer className="flex min-h-7 shrink-0 flex-wrap items-center gap-2">
      <p role="status" className="min-w-0 flex-1 text-label text-muted-foreground">{
        working === "restore" ? stopping ? "멈추는 중입니다. 보낸 상품은 저장됐는지 확인합니다." : `원복하는 중 ${sent} / ${open}`
        : run.busy ? "다른 화면에서 처리하고 있습니다. 끝나면 결과가 보입니다."
        : ask === "restore" ? `조정한 가격 그대로인 상품을 조정 전 가격으로 플토에 저장합니다. 대상 ${won(open)}개.`
        : ask === "close" ? "지금 가격을 그대로 두고 기록을 끝냅니다. 자동 원복도 취소됩니다."
        : unsent > 0 ? `수정대기 ${won(unsent)}개는 상품전송해야 쇼핑몰에 반영됩니다.` : ""}</p>
      {working === "restore" ? <Button variant="outline" size="sm" disabled={stopping} onClick={() => { stop.current?.abort(); setStopping(true) }}>멈추기</Button>
      : ask ? <>
        <Button variant="outline" size="sm" onClick={() => setAsk(null)}>취소</Button>
        {/* 확인 버튼이 「지금 원복」과 같은 자리에 나온다. 두 번 누른 것으로 바로 실행되지 않게 한다. */}
        {ask === "restore" ? <Button size="sm" disabled={blocked} onClick={e => { if (e.detail < 2) void restore() }}>{won(open)}개 원복</Button>
          : <Button size="sm" disabled={blocked} onClick={e => { if (e.detail < 2) void change("save", () => book.close(run)) }}>원복하지 않고 끝내기</Button>}
      </> : run.transfer ? <Button size="sm" disabled={blocked} onClick={() => change("save", () => book.sent(run))}>상품전송 완료</Button>
      : live && !run.busy && <>
        <Button variant="ghost" size="sm" disabled={blocked} onClick={() => setAsk("close")}>원복하지 않고 끝내기</Button>
        <RestoreDate due={run.due} disabled={blocked} label={run.due == null ? "원복일 정하기" : "원복일 바꾸기"} clear={run.due != null}
          onChange={due => change("save", () => book.setDue(run, due))} />
        <Button size="sm" disabled={blocked} onClick={() => setAsk("restore")}>지금 원복</Button>
      </>}
    </footer>}
  </div>
}
