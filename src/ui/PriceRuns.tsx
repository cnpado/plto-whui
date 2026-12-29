/*
 * 가격 일괄 조정 창의 「진행 중」과 「지난 기록」. 왼쪽에서 조정을 고르고 오른쪽에서 상품별 가격과 이력을 보고 원복한다.
 */
import { Fragment, useEffect, useRef, useState } from "react"
import { Loader2, RefreshCw, RotateCcw } from "@/components/icons"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { ListButton } from "@/components/ui/list-button"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { PriceProduct } from "@/bridge/price-products"
import type { PriceHooks, RestoreReport } from "@/bridge/price-runs"
import { dayText, daysLeft, logText, openOf, runStatus, runTitle, timeText, totalOf, type PriceItemState, type PriceRun, type PriceRunItem } from "@/lib/price-run"
import { saleStatus } from "@/bridge/sale-status"
import { cn } from "@/lib/utils"
import { RestoreDate } from "./RestoreDate"
import { StatusBadge } from "./StatusBadge"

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

export function PriceRuns({ book, runs, failed, done, onRuns, onBusy }: {
  book: PriceBook
  /** 보이는 기록. 아직 받지 못했으면 null */
  runs: PriceRun[] | null
  failed: string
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
    <p role="alert" className="text-danger-fg">{failed}</p>
    <Button variant="outline" size="sm" onClick={() => void onRuns()}><RotateCcw />다시 불러오기</Button>
  </div>
  if (!runs) return <p role="status" className="m-auto flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" />기록을 불러오는 중…</p>
  if (!run) return <div className="face-panel flex min-h-0 flex-1 items-center justify-center rounded-lg bg-background">
    <EmptyMessage>{done ? "끝난 가격 조정이 없습니다." : "진행 중인 가격 조정이 없습니다. ‘새 조정’에서 시작하세요."}</EmptyMessage>
  </div>
  return <div className="flex min-h-0 flex-1 gap-4 max-md:flex-col">
    <ul aria-label={done ? "지난 가격 조정" : "진행 중인 가격 조정"} className="w-80 shrink-0 space-y-1 overflow-y-auto p-px max-lg:w-64 max-md:max-h-48 max-md:w-full">
      {runs.map(r => {
        const status = runStatus(r), on = r.id === run.id
        return <li key={r.id}><ListButton picked={on} aria-pressed={on} disabled={busy && !on} className="w-full flex-col items-stretch gap-1 px-3" onClick={() => setPicked(r.id)}>
          <span className="flex items-center justify-between gap-2">
            <b className="font-semibold">{runTitle(r)} · {totalOf(r.counts)}개</b>
            <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
          </span>
          <span className="truncate text-muted-foreground" title={r.title}>{r.title}</span>
          <span className="truncate text-label text-muted-foreground">{r.shops.join(", ")} · {dayText(r.at)} {r.by}</span>
        </ListButton></li>
      })}
    </ul>
    <RunDetail key={run.id} book={book} run={run} onRuns={onRuns} onBusy={lock} />
  </div>
}

function RunDetail({ book, run, onRuns, onBusy }: { book: PriceBook; run: PriceRun; onRuns: () => Promise<void>; onBusy: (busy: boolean) => void }) {
  const [items, setItems] = useState<PriceRunItem[] | null>(null)
  const [now, setNow] = useState<ReadonlyMap<string, PriceProduct> | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState("")
  const [ask, setAsk] = useState<"restore" | "close" | null>(null)
  const [working, setWorking] = useState<"restore" | "save" | null>(null)
  const [sent, setSent] = useState(0)
  const [stopping, setStopping] = useState(false)
  const [issues, setIssues] = useState<string[]>([])
  const stop = useRef<AbortController | null>(null)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const check = async (list: PriceRunItem[]) => {
    setChecking(true)
    try {
      const found = await book.current(list)
      if (alive.current) setNow(new Map(found.map(p => [p.id, p])))
    } catch (e) { if (alive.current) setError(message(e)) }
    if (alive.current) setChecking(false)
  }
  const read = async () => {
    setError("")
    try {
      const { items: list } = await book.items(run.id)
      if (!alive.current) return
      setItems(list)
      if (list.length <= AUTO_CHECK) await check(list)
    } catch (e) { if (alive.current) setError(message(e)) }
  }
  // 다른 탭이나 직원이 바꾸면 상품 목록도 다시 받는다.
  useEffect(() => {
    if (!stop.current) void read()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.id, run.state, run.busy])

  useEffect(() => {
    if (!working) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [working])

  const change = async (kind: "restore" | "save", work: () => Promise<unknown>) => {
    if (working) return
    setWorking(kind)
    setAsk(null)
    setError("")
    onBusy(true)
    try { await work() } catch (e) { if (alive.current) setError(message(e)) }
    stop.current = null
    onBusy(false)
    await onRuns()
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

  return <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
    <section className="shrink-0 space-y-2">
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="text-body font-semibold">{runTitle(run)} · 쇼핑몰 상품 {totalOf(run.counts)}개</h3>
        <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
        {live && !working && run.state === "active" && !run.error && run.due != null && run.due > Date.now() && <span className="text-label text-muted-foreground">{daysLeft(run.due)}일 남음</span>}
      </div>
      {stuck && <Alert variant="warning"><AlertTitle>{run.state === "applying" ? "가격을 저장하는 도중에 화면이 닫혔습니다." : "원복하는 도중에 화면이 닫혔습니다."}</AlertTitle>
        <AlertDescription>원래 가격은 모두 남아 있습니다. ‘지금 원복’을 누르면 새 가격이 저장된 상품만 되돌립니다.</AlertDescription></Alert>}
      {run.error && live && <Alert variant="destructive"><AlertTitle>쇼핑몰 상품 {open}개를 원복하지 못했습니다.</AlertTitle><AlertDescription>{run.error}</AlertDescription></Alert>}
      {issues.length > 0 && !run.error && <Alert variant="destructive"><AlertTitle>확인할 상품이 있습니다.</AlertTitle><AlertDescription>{issues.map((text, i) => <p key={i}>{text}</p>)}</AlertDescription></Alert>}
      {run.transfer && <Alert variant="warning"><AlertTitle>원복한 가격은 플토에만 저장됐습니다.</AlertTitle>
        <AlertDescription>상품 목록에서 수정대기인 상품을 골라 상품전송하세요. 보낸 뒤 ‘상품전송 완료’를 누르면 확인 목록에서 빠집니다.</AlertDescription></Alert>}
      {live && !stuck && !run.busy && movedCount > 0 && <Alert variant="warning"><AlertTitle>조정한 뒤 가격이 다시 바뀐 상품이 {movedCount}개 있습니다.</AlertTitle>
        <AlertDescription>이 상품은 원복해도 지금 가격을 그대로 둡니다.</AlertDescription></Alert>}
      {error && <p role="alert" className="text-danger-fg">{error}</p>}
    </section>

    <div className="face-panel min-h-0 flex-1 overflow-y-auto rounded-lg bg-background">
      {!items ? <p role="status" className="flex h-full items-center justify-center gap-2 p-4 text-muted-foreground">{error ? <Button variant="outline" size="sm" onClick={() => void read()}><RotateCcw />다시 불러오기</Button> : <><Loader2 className="size-4 animate-spin" />상품을 불러오는 중…</>}</p>
      : <table className="w-full table-fixed text-table">
        <TableHeader className="sticky top-0 z-10 bg-background">
          <TableRow>
            <TableHead className="pl-3">상품 {products}개</TableHead>
            <TableHead className="w-20 text-right">조정 전</TableHead>
            <TableHead className="w-20 text-right">조정가</TableHead>
            <TableHead className="w-28 text-right"><span className="inline-flex items-center gap-1">지금 가격
              <Button variant="ghost" size="icon-xs" aria-label="지금 가격 다시 확인" title="지금 가격 다시 확인" disabled={checking || !!working} onClick={() => { setError(""); void check(items) }}><RefreshCw className={cn(checking && "animate-spin")} /></Button></span></TableHead>
            <TableHead className="w-24">판매 상태</TableHead>
            <TableHead className="w-28 pr-3">처리</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...groups].map(([product, list]) => <Fragment key={product}>
            <TableRow className="bg-muted"><TableCell colSpan={6} className="px-3"><p className="truncate" title={list[0].title}><b className="font-semibold">{list[0].title}</b> <span className="text-label text-muted-foreground">{list[0].masterCode}</span></p></TableCell></TableRow>
            {list.map(i => {
              const p = now?.get(i.id), [label, bad] = stateText(i)
              return <TableRow key={i.id}>
                <TableCell className="pl-3"><p className="truncate" title={[i.shop, i.account, i.code].join(" · ")}>{i.shop} <span className="text-muted-foreground">{i.account} · {i.code}</span></p></TableCell>
                <TableCell className="text-right tabular-nums">{won(i.before)}</TableCell>
                <TableCell className="text-right tabular-nums">{won(i.after)}</TableCell>
                <TableCell className={cn("text-right font-semibold tabular-nums", moved(i) && "text-warning-fg")}>{p ? won(p.price) : now ? "없음" : "-"}</TableCell>
                <TableCell>{p ? <StatusBadge tone={saleStatus(p.status)?.tone ?? null}>{p.status || "-"}</StatusBadge> : "-"}</TableCell>
                <TableCell className={cn("pr-3", bad ? "text-danger-fg" : "text-muted-foreground")}>{label}</TableCell>
              </TableRow>
            })}
          </Fragment>)}
        </TableBody>
      </table>}
    </div>

    <ol aria-label="처리 이력" className="max-h-24 shrink-0 space-y-1 overflow-y-auto text-label">
      {[...run.log].reverse().map((entry, i) => <li key={i} className="flex gap-3">
        <time className="w-36 shrink-0 text-muted-foreground tabular-nums">{timeText(entry.at)}</time>
        <span className="min-w-0 break-words">{logText(entry)}{entry.by && <span className="text-muted-foreground"> · {entry.by}</span>}{entry.error && <span className="text-danger-fg"> · {entry.error}</span>}</span>
      </li>)}
    </ol>

    {(live || run.transfer || working) && <footer className="flex min-h-7 shrink-0 flex-wrap items-center gap-2">
      <p role="status" className="min-w-0 flex-1 text-label text-muted-foreground">{
        working === "restore" ? stopping ? "멈추는 중입니다. 보낸 상품은 저장됐는지 확인합니다." : `원복하는 중 ${sent} / ${open}`
        : run.busy ? "다른 화면에서 처리하고 있습니다. 끝나면 결과가 보입니다."
        : ask === "restore" ? `조정한 가격 그대로인 상품을 조정 전 가격으로 플토에 저장합니다. 대상 ${open}개.`
        : ask === "close" ? "지금 가격을 그대로 두고 기록을 끝냅니다. 자동 원복도 취소됩니다."
        : unsent > 0 ? `수정대기 ${unsent}개는 상품전송해야 쇼핑몰에 반영됩니다.` : ""}</p>
      {working === "restore" ? <Button variant="outline" size="sm" disabled={stopping} onClick={() => { stop.current?.abort(); setStopping(true) }}>멈추기</Button>
      : ask ? <>
        <Button variant="outline" size="sm" onClick={() => setAsk(null)}>취소</Button>
        {/* 확인 버튼이 「지금 원복」과 같은 자리에 나온다. 두 번 누른 것으로 바로 실행되지 않게 한다. */}
        {ask === "restore" ? <Button size="sm" onClick={e => { if (e.detail < 2) void restore() }}>{open}개 원복</Button>
          : <Button size="sm" onClick={e => { if (e.detail < 2) void change("save", () => book.close(run)) }}>원복하지 않고 끝내기</Button>}
      </> : run.transfer ? <Button size="sm" disabled={!!working} onClick={() => change("save", () => book.sent(run))}>상품전송 완료</Button>
      : live && !run.busy && <>
        <Button variant="ghost" size="sm" disabled={!!working} onClick={() => setAsk("close")}>원복하지 않고 끝내기</Button>
        <RestoreDate due={run.due} disabled={!!working} label={run.due == null ? "원복일 정하기" : "원복일 바꾸기"} clear={run.due != null}
          onChange={due => change("save", () => book.setDue(run, due))} />
        <Button size="sm" disabled={!!working} onClick={() => setAsk("restore")}>지금 원복</Button>
      </>}
    </footer>}
  </div>
}
