/*
 * 우측 상세 패널. 표에서 마지막으로 누른(클릭·체크·우클릭) 주문의 처리용 정보와 메모를 보인다.
 *
 * - 작업 영역(Workspace)의 오른쪽 Resizable 칸에 들어간다. 폭·접기는 그쪽이 맡는다.
 * - 안은 위(주문 정보)·아래(메모·로그) 두 칸으로 나누고 사이 선을 끌어 비율을 바꾼다.
 * - 위 칸은 ERP 왼쪽 「요약」 탭(leftContentSummary)과 같은 데이터·구성: 같은 묶음 상품별(이미지·상품명·옵션·수량·SKU·쇼핑몰·주문번호…),
 *   그다음 주문 한 번 값(주문자·수령자·주소·금액·택배). 주문금액은 ERP와 같은 권한 조건으로만 보인다. 상태 배지는 표 셀 렌더러로 그린다.
 * - 메모 조회와 등록은 ERP 메모 서비스를 사용한다.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import type { ErpLog } from "@/bridge/erp-grid"
import { summaryEditor, summaryRows, summaryStatuses, productSummary, deliverySummary } from "@/bridge/grid-summary"
import { SupportPanel } from "@/components/ui/panel"
import { EmptyMessage } from "@/components/ui/empty-message"
import { PanelHeader, PanelTabs } from "./PanelHeader"
import { Check, Loader2, MessageSquareText, Pin, PinOff, RefreshCw, Send, X } from "@/components/icons"
import { MemoActions } from "./MemoActions"
import { notify } from "@/lib/ask"

import { StatusBadge } from "./StatusBadge"
import { StopAlert, useClaimStops } from "./ClaimStop"
import { stopMark } from "@/lib/claims"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/input"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, useDefaultLayout } from "@/components/ui/resizable"
import { isShell } from "@/lib/shell-mode"
import { cn } from "@/lib/utils"
import { submissionFailure } from "@/lib/submission"
import { erpTimeText } from "@/lib/date"
import type { ErpGrid, ErpMemo, ErpRow, MemoChange, MemoCode } from "@/bridge/erp-grid"
import { htmlToText } from "@/bridge/template"
import { CellContent } from "./Cell"
import { injector } from "@/bridge/erp-shell"
import { MEMO_LEVEL_LABEL, canMark, clearAfterComplete, discardable, erpMemoLevel, markOf, pinnedMemo, setImportant, targetLevel, useMemoFlags } from "./memo-flags"
import { ConfirmComplete, MemoBadge, MemoDot } from "./MemoImportant"
import { confirmFocus } from "./confirm-focus"
import type { EditStore } from "@/bridge/order-edit"
import { CellEditor } from "./CellEditor"
import { applyEdit } from "@/bridge/grid-edit"
import type { EditRequest } from "@/lib/editor"
import { Summary, SummaryRows } from "./EditRow"
import { useTableSettings } from "@/lib/table-settings"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { LoadFailed } from "@/components/ui/load-failed"
import { Loading } from "@/components/ui/loading"

const txt = (v: unknown) => (v == null ? "" : String(v)).trim()

function SectionBlock({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="face-card @container/summary mx-2 mb-2 rounded-lg bg-background p-3">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="type-section">{title}</h3>
        {aside && <div className="ml-auto flex items-center gap-1">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

type MemoState = { status: "idle" } | { status: "loading" } | { status: "error"; message: string } | { status: "done"; memos: ErpMemo[] }

type MemoDraft = { text: string; posting?: boolean; error?: string; important?: boolean; review?: boolean; pinFailed?: boolean }
type MemoProps = { log: boolean; setLog?: (value: boolean) => void; grid: ErpGrid; row: ErpRow; code?: MemoCode; close?: () => void }

// 주문을 바꿔도 작성 중인 내용은 이 패널의 메모리에만 보관한다.
export function Memos({ log, setLog, grid, row, code = "uniq", close }: MemoProps) {
  const [drafts, setDrafts] = useState(new Map<string, MemoDraft>())
  const id = JSON.stringify([row.entity.sol_no, code, String(row.entity[code])])
  function update(value: MemoDraft) {
    setDrafts(previous => {
      const next = new Map(previous)
      if (value.text || value.important || value.posting || value.error) next.set(id, value)
      else next.delete(id)
      return next
    })
  }
  // 로그는 읽을 때만 새로 그린다. 탭 자체를 조작했다면 교체된 머리말로 초점도 이어 준다.
  const area = useRef<HTMLDivElement>(null)
  const switching = useRef(false)
  useLayoutEffect(() => {
    if (!switching.current) return
    switching.current = false
    area.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]:not(.hidden *)')?.focus()
  }, [log])
  const props = { grid, row, code, close, log, setLog: setLog && ((next: boolean) => {
    switching.current = next !== log
    setLog(next)
  }) }
  return <div ref={area} className="contents">
    <div className={log ? "hidden" : "h-full"}>
      <RowMemos key={id} {...props} entry={drafts.get(id)} update={update} />
    </div>
    {log && <RowLogs key={id + ":" + row.entity.sol_no} {...props}/>}
  </div>
}

function ActivityTabs({ log, setLog, label, count }: Pick<MemoProps, "log" | "setLog"> & { label: string; count?: number }) {
  return <div className="flex h-full w-28 shrink-0">
    <PanelTabs<"memo" | "log"> title={label}
      tabs={[{ id: "memo", label: count == null ? "메모" : "메모 " + count }, { id: "log", label: "로그" }]}
      value={log ? "log" : "memo"} onChange={tab => setLog?.(tab === "log")} />
  </div>
}

function RowLogs({ grid, row, code = "uniq", close, log, setLog }: MemoProps) {
  const number = row.entity[code]
  const solution = row.entity.sol_no
  const label = code === "uniq" ? "주문 로그" : "상품 로그"
  const [logs, setLogs] = useState<ErpLog[] | null>()
  const [nonce, setNonce] = useState(0)
  useEffect(() => {
    let active = true
    setLogs(undefined)
    grid.loadLogs(code, number, solution).then(
      rows => { if (active) setLogs(rows) },
      () => { if (active) setLogs(null) },
    )
    return () => { active = false }
  }, [grid, code, number, solution, nonce, grid.refreshedAt])

  return <section className="flex h-full min-h-0 flex-col bg-background" aria-label={label}>
    <div className="flex h-10 shrink-0 items-center gap-2 px-4">
      {setLog ? <ActivityTabs {...{ log, setLog, label }}/> : <h3 className="type-section">{label}</h3>}
      <Button variant="ghost" size="icon-xs" className="ml-auto text-muted-foreground" title="로그 새로고침" aria-label="로그 새로고침"
        disabled={logs === undefined} onClick={() => setNonce(n => n + 1)}>
        <RefreshCw className={cn(logs === undefined && "motion-safe:animate-spin")} />
      </Button>
      {close && <Button variant="ghost" size="icon-sm" aria-label="상품 로그 닫기" onClick={close}><X/></Button>}
    </div>
    <div className="shrink-0 truncate px-4 pb-2 text-label">
      {txt(number)} · {txt(row.entity.shop_sale_name || row.entity.prod_name)}
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 type-help" aria-live="polite">
      {logs === undefined && <Loading className="py-3">로그를 불러오는 중…</Loading>}
      {logs === null && <LoadFailed className="py-3" reload={() => setNonce(n => n + 1)}>로그를 불러오지 못했습니다.</LoadFailed>}
      {logs?.length === 0 && <p className="py-3">기록된 로그가 없습니다.</p>}
      {logs?.map((item, i) => <article key={i} className="border-b border-table-line py-3 last:border-0">
        <div className="flex flex-wrap items-center justify-between gap-1 text-caption">
          <strong className="text-foreground">{item.wm_name}</strong>
          <time title={item.wdate}>{erpTimeText(item.wdate)}</time>
        </div>
        <p className={cn("mt-1 whitespace-pre-wrap break-words text-table text-foreground", item.cd_type === "실패" && "text-danger-fg")}>
          {item.cd_type === "실패" && "실패 · "}{htmlToText([item.content, item.note].filter(Boolean).join("\n"))}
        </p>
      </article>)}
    </div>
  </section>
}

// 같은 행의 메모가 오른쪽 패널과 상세 창에 동시에 열려 있을 때 조회만 갱신한다.
// 편집 중인 초안과 작업 상태는 각 화면에 둔다.
const memoUpdates = new Set<(key: string) => void>()

function RowMemos({ log, setLog, grid, row, code = "uniq", close, entry, update }: MemoProps & {
  entry?: MemoDraft
  update: (value: MemoDraft) => void
}) {
  const editor = useRef<HTMLTextAreaElement>(null)
  const postMessage = useId()
  const uniq = row.entity[code]
  const isProduct = code !== "uniq"
  const label = isProduct ? "상품 메모" : "주문 메모"
  // 메모가 추가·완료되면 ERP가 행을 다시 불러오며 memo_yn·memo_complete_yn이 바뀐다. 그때 다시 읽는다.
  const sig = `${String(uniq)}:${String(row.entity.memo_yn)}:${String(row.entity.memo_complete_yn)}`
  const [state, setState] = useState<MemoState>({ status: "idle" })
  const [nonce, setNonce] = useState(0)
  const targetKey = JSON.stringify([row.entity.sol_no, code, String(uniq)])
  useEffect(() => {
    const refresh = (key: string) => { if (key === targetKey) setNonce(n => n + 1) }
    memoUpdates.add(refresh)
    return () => { memoUpdates.delete(refresh) }
  }, [targetKey])
  const [action, setAction] = useState<{memo:ErpMemo; change:MemoChange}>()
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState("")
  const mounted = useRef(false)
  const writing = useRef(false)
  const flags = useMemoFlags()
  const latestFlags = useRef(flags)
  latestFlags.current = flags
  useEffect(()=>{ mounted.current = true; return ()=>{ mounted.current = false } },[])
  function cancel() {
    if (writing.current) return
    setAction(undefined)
    setFailure("")
  }
  async function submit(memo:ErpMemo, change:MemoChange) {
    if (writing.current || posting) return
    writing.current = true
    setPending(true)
    setFailure("")
    // 목록에서 사라지기 전에 함께 지울 사내 기록을 찾아 둔다.
    const receipt = change.type === "delete" && code === "uniq" ? discardable(latestFlags.current, memo, uniq) : undefined
    try {
      await grid.changeMemo(code,uniq,memo,change,()=>mounted.current && row.entity[code] === uniq)
      if (change.type === "toggle" && memo.status !== "완료") await clearAfterComplete(latestFlags.current, memo, code, uniq)
      // 주문 메모는 이미 지웠으므로 여기서 실패해도 삭제 실패로 보이지 않게 따로 알린다.
      if (receipt) await latestFlags.current.discard?.(receipt).catch(() =>
        notify("주문 메모만 삭제했습니다", "메모 목록에는 남아 있습니다. 메모 목록에서 해당 메모를 열어 삭제하세요."))
      setAction(undefined)
      for (const refresh of memoUpdates) refresh(targetKey)
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "메모 변경에 실패했습니다. 새로고침 후 확인하세요.")
    } finally {
      writing.current = false
      setPending(false)
    }
  }
  async function flag(memo:ErpMemo, important:boolean) {
    if (writing.current || posting) return
    writing.current = true
    setPending(true)
    setFailure("")
    try { await setImportant(latestFlags.current, memo, code, uniq, important) }
    catch (err) { setFailure(err instanceof Error ? err.message : "고정을 바꾸지 못했습니다.") }
    finally { writing.current = false; setPending(false) }
  }
  const { text: draft = "", posting = false, error: postError, important = false, review = false, pinFailed = false } = entry ?? {}
  const order = isProduct ? "" : txt(row.entity.shop_ord_no)
  const product = txt(row.entity.shop_sale_name || row.entity.prod_name)

  // Activity 복귀 시 같은 행의 진행 중인 요청과 완료된 결과를 이어 쓴다.
  const request = useRef<{ key: string; result: Promise<ErpMemo[]> } | null>(null)
  const memoKey = JSON.stringify([code, sig, grid.refreshedAt, nonce])
  useEffect(() => {
    if (log || uniq == null || posting || action || pending) return
    let alive = true
    if (request.current?.key !== memoKey) {
      setState({ status: "loading" })
      request.current = { key: memoKey, result: grid.loadMemos(uniq, code) }
    }
    request.current.result
      .then((memos) => alive && setState({ status: "done", memos: [...memos].sort((a, b) =>
        Number(a.status === "완료") - Number(b.status === "완료") || b.created.localeCompare(a.created)) }))
      .catch((e: unknown) => alive && setState({ status: "error", message: e instanceof Error ? e.message : String(e) }))
    return () => {
      alive = false
    }
  }, [grid, log, memoKey, posting, !!action, pending]) // eslint-disable-line react-hooks/exhaustive-deps

  // 새 화면 틀에서는 ERP 왼쪽 검색바(메모 탭 포함)를 숨기므로 버튼을 뺀다.
  const shell = isShell()
  const memoTab = isProduct || shell ? null : grid.findAction(row, /leftTabAction\(\s*2\s*\)/)
  const post = async () => {
    if (uniq == null || !draft.trim() || posting || review || writing.current) return
    if (isProduct) {
      const snap = grid.snapshot()
      const action = grid.templateButton(row, "widget", "메모")
      if (snap.loading || !snap.rows.includes(row) || row.entity[code] !== uniq || !action || action.disabled) {
        update({ text: draft, important, error: "상품 목록이 변경되었습니다. 상품을 다시 선택하세요." })
        return
      }
    }
    writing.current = true
    update({ text: draft, posting: true, important })
    try {
      try {
        await grid.addMemo(uniq, draft, code)
      } catch (e) {
        const failure = submissionFailure(e, "메모 등록 결과를 확인하지 못했습니다.")
        if (!failure?.uncertain) {
          update({ text: draft, important, error: failure?.message })
          return
        }
        // 응답이 없으면 다시 보내지 않는다. 새로 읽은 목록과 원문을 대조한다.
        setState({ status: "loading" })
        setNonce(n => n + 1)
        update({ text: draft, important, review: true, error: failure.message })
        return
      }
      for (const refresh of memoUpdates) refresh(targetKey)
      if (!important) { update({ text: "" }); return }

      // 등록은 끝났다. 읽기·고정 실패가 원문을 다시 보낼 수 있는 초안으로 돌아가면 안 된다.
      try {
        const me = String(injector()?.get("userInfo")?.user?.m_no ?? "")
        if (!me || state.status !== "done") throw Error()
        const existing = new Set(state.memos.map(m => m.no))
        const added = (await grid.loadMemos(uniq, code)).filter(m =>
          !existing.has(m.no) && m.writer === me && htmlToText(m.content).trim() === draft.trim())
        if (added.length !== 1) throw Error()
        await setImportant(latestFlags.current, added[0], code, uniq, true)
        update({ text: "" })
      } catch {
        update({ text: "", pinFailed: true, error: "메모는 등록했습니다. 고정 여부를 확인하고 필요하면 핀을 누르세요." })
      }
    } finally {
      writing.current = false
    }
  }
  const open = state.status === "done" ? state.memos.filter((m) => m.status !== "완료").length : 0

  return (
    <section className="flex h-full min-h-0 flex-col overflow-y-auto bg-background" aria-label={label}>
      <div className="flex h-10 shrink-0 items-center gap-2 px-4">
        {setLog ? <ActivityTabs {...{ log, setLog, label }} count={state.status === "done" ? state.memos.length : undefined}/> : <h3 className="type-section">
          {label} {state.status === "done" && <span className="text-muted-foreground">{state.memos.length}</span>}
        </h3>}
        {open > 0 && <MemoBadge level="open">미완료 {open}</MemoBadge>}
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="icon-xs" className="text-muted-foreground" title="메모 새로고침" aria-label="메모 새로고침"
            disabled={state.status === "loading" || posting || pending || !!action} onClick={() => {setFailure(""); setNonce((n) => n + 1)}}>
            <RefreshCw className={cn(state.status === "loading" && "motion-safe:animate-spin")} />
          </Button>
          {close && <Button variant="ghost" size="icon-sm" aria-label="상품 메모 닫기" onClick={close}><X/></Button>}
          {memoTab && (
            <Button variant="outline" size="xs" title="왼쪽 메모 탭에서 쓰기·완료 처리" onClick={(e) => grid.run(memoTab, row, e.nativeEvent)}>
              <MessageSquareText /> 메모 탭
            </Button>
          )}
        </div>
      </div>
      {isProduct && <div className="shrink-0 px-4 pb-2">
        <strong className="type-section block truncate" title={product}>{product}</strong>
        <div className="truncate text-caption text-muted-foreground">{[row.entity.shop_name, row.entity.sku_cd, txt(uniq)].filter(Boolean).join(" · ")}</div>
      </div>}
      <div className="min-h-12 flex-1 overflow-y-auto overscroll-contain px-4" aria-live="polite">
        {failure && !action && <div className="py-2"><Alert variant="destructive"><AlertDescription>{failure}</AlertDescription></Alert></div>}
        {state.status === "loading" && <Loading className="py-3">메모를 불러오는 중…</Loading>}
        {state.status === "error" && <LoadFailed className="py-3" reload={() => setNonce((n) => n + 1)}>메모를 불러오지 못했습니다. ({state.message})</LoadFailed>}
        {state.status === "done" && (state.memos.length === 0 ? (
          <p className="grid h-full place-items-center type-help">등록된 메모가 없습니다.</p>
        ) : (
          <ol className="divide-y divide-table-line">
            {[...state.memos].sort((a, b) => Number(pinnedMemo(flags, b)) - Number(pinnedMemo(flags, a))).map((m) => {
              const done = m.status === "완료"
              const mark = markOf(flags, m)
              const pinned = !done && !!mark
              const markable = canMark(flags, m)
              const allow = grid.memoActions(m)
              const toggle = done ? "완료 해제" : "완료 처리"
              const current = action?.memo.no === m.no ? action.change : undefined
              const disabled = !!action || pending || posting || review
              return (
                <li key={m.no} className={cn("group/memo py-3", pinned && "memo-pinned -mx-4 bg-danger-bg px-4")} onKeyDown={e=>{
                  if (!current || e.nativeEvent.isComposing) return
                  e.stopPropagation()
                  if (e.key === "Escape") {e.preventDefault(); cancel()}
                }}>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
                    <ConfirmComplete important={pinned} busy={pending} onConfirm={()=>void submit(m,{type:"toggle"})}>
                      <Button variant="ghost" size="icon-xs" className="-mx-1" disabled={disabled || !allow.toggle}
                        title={toggle} aria-label={toggle}>
                        <MemoDot level={erpMemoLevel(flags, m)} label={toggle}/>
                      </Button>
                    </ConfirmComplete>
                    <strong className="truncate text-label font-semibold text-foreground" title={m.author}>{m.author || "작성자 미상"}</strong>
                    <time className="shrink-0 tabular-nums" title={m.created}>{erpTimeText(m.created)}</time>
                    {m.modified && <span title={m.modified} className="shrink-0">수정됨</span>}
                    <div className="ml-auto flex shrink-0 items-center gap-1">
                      {markable && <Button variant="ghost" size="icon-xs" disabled={disabled}
                        title={mark ? "고정 해제" : "진행 중으로 고정 · 완료 처리 전까지 모든 직원의 메모 목록 맨 위에 고정"}
                        aria-label={mark ? "고정 해제" : "진행 중으로 고정"} aria-pressed={!!mark} onClick={()=>void flag(m,!mark)}>
                        {mark ? <PinOff className="text-danger-fg"/> : <Pin className="text-muted-foreground"/>}
                      </Button>}
                      <MemoBadge level={done ? "done" : pinned ? "pinned" : "open"}>{pinned ? "진행 중" : m.status || "미완료"}</MemoBadge>
                      {!disabled && <MemoActions allow={allow}
                        onEdit={()=>{setFailure("");setAction({memo:m,change:{type:"edit",text:htmlToText(m.content)}})}}
                        onDelete={()=>{setFailure("");setAction({memo:m,change:{type:"delete"}})}}/>}
                    </div>
                  </div>
                  {current?.type === "edit" ? <Textarea autoFocus aria-label="메모 수정 내용" className="mt-2 text-table"
                    disabled={pending} value={current.text} onChange={e=>setAction({memo:m,change:{type:"edit",text:e.target.value}})}
                    onKeyDown={e=>{
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                        e.preventDefault()
                        if (current.text.trim() && current.text !== htmlToText(m.content)) void submit(m,current)
                      }
                    }}/> : <p className={cn("mt-1 pl-4 text-table whitespace-pre-wrap [overflow-wrap:anywhere]", done && "text-muted-foreground")}>
                    {htmlToText(m.content)}
                  </p>}
                  {current && failure && <Alert variant="destructive" className="mt-2"><AlertDescription>{failure}</AlertDescription></Alert>}
                  {current && <div className="mt-2 flex items-center justify-end gap-1">
                    {current.type === "delete" && <span className="mr-auto text-label">{!isProduct && discardable(flags, m, uniq) ? "메모 목록에서도 함께 삭제할까요?" : "이 메모를 삭제할까요?"}</span>}
                    <Button {...(current.type === "delete" && confirmFocus)} size="xs" variant="ghost" disabled={pending} onClick={cancel}>취소</Button>
                    <Button loading={pending} size="xs" variant={current.type === "delete" ? "destructive" : "default"}
                      disabled={current.type === "edit" && (!current.text.trim() || current.text === htmlToText(m.content))}
                      onClick={()=>void submit(m,current)}>{current.type === "delete" ? "삭제" : "저장"}</Button>
                  </div>}
                </li>
              )
            })}
          </ol>
        ))}
      </div>
      {/* 원래 화면에서만 우측 하단 ERP 도움말 버튼 자리를 비운다. */}
      {!action && !pending && <form className={cn("@container shrink-0 px-3 py-2", !shell && "pr-16")} onSubmit={(e) => {
        e.preventDefault()
        void post()
      }}>
        {order && <div className="mb-1 flex items-center gap-2 text-caption text-muted-foreground" title={[order, product].filter(Boolean).join(" · ")}>
          <span className="truncate tabular-nums">주문 {order}</span>
          {draft && !posting && !review && <span className="ml-auto shrink-0 text-info-fg">작성 중</span>}
        </div>}
        {postError && <Alert id={postMessage} variant={review || pinFailed ? "warning" : "destructive"} className="mb-2 max-h-36 overflow-auto">
          <AlertDescription>{postError}{review && (state.status === "done"
            ? " 목록에 같은 메모가 있는지 확인하세요."
            : " 메모를 다시 불러와 등록 여부를 확인하세요.")}</AlertDescription>
        </Alert>}
        <div className="flex items-end justify-end gap-1 @max-[224px]:flex-wrap">
          <Textarea
            ref={editor}
            aria-label={"새 " + label}
            aria-describedby={postError ? postMessage : undefined}
            value={draft}
            onChange={(e) => update({ text: e.target.value, important })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void post()
              }
            }}
            rows={1}
            placeholder="메모 작성 (Ctrl+Enter)"
            aria-keyshortcuts="Control+Enter Meta+Enter"
            title="메모 등록 (Ctrl+Enter)"
            disabled={posting || uniq == null}
            readOnly={review}
            className="mr-1 max-h-20 min-h-9 min-w-0 flex-1 field-sizing-content text-table @max-[224px]:mr-0 @max-[224px]:flex-none"
          />
          {flags.ready && <Button type="button" variant="ghost" size="icon-sm" className="mb-1" disabled={posting || review}
            title={important ? "진행 중으로 고정해 등록 · 누르면 해제" : "진행 중으로 고정해 등록 · 완료할 때까지 유지"} aria-label="진행 중으로 고정해 등록" aria-pressed={important}
            onClick={() => update({ text: draft, important: !important })}>
            <Pin className={cn(important ? "fill-danger text-danger-fg" : "text-muted-foreground")}/>
          </Button>}
          <Button type="submit" size="sm" className="mb-1 w-7 px-0 has-[>svg]:px-0 @[320px]:w-auto @[320px]:has-[>svg]:px-2" aria-label="메모 등록" title="미완료 메모 등록 (Ctrl+Enter)" aria-busy={posting} disabled={uniq == null || !draft.trim() || posting || review}>
            {posting ? <Loader2 className="motion-safe:animate-spin" /> : <Send />}<span className="hidden @[320px]:inline">등록</span>
          </Button>
        </div>
        {review && state.status === "done" &&
          <div role="group" aria-label="메모 등록 여부" aria-describedby={postMessage} className="mt-2 flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => {
              update({ text: draft, important })
              editor.current?.focus()
            }}>미등록 · 다시 편집</Button>
            <Button size="sm" variant="outline" onClick={() => {
              update({ text: "" })
              editor.current?.focus()
            }}>등록됨 · 입력 비우기</Button>
          </div>}
      </form>}
    </section>
  )
}



function observeHeight(notify: () => void) {
  window.addEventListener("resize", notify)
  return () => window.removeEventListener("resize", notify)
}

function detailMode() {
  return window.innerHeight < 650 ? "tabs" : window.innerHeight < 800 ? "compact" : "normal"
}

const emptyVersion = () => 0
const noSubscription = () => () => {}

export function DetailPanel({
  section,
  onSection,
  grid,
  store,
  uniq,
  fallback,
  onCollapse,
}: {
  grid: ErpGrid
  store: EditStore
  uniq: string | null
  fallback: ErpRow | null
  section: "info" | "memo" | "log"
  onSection: (section: "info" | "memo" | "log") => void
  /** 패널 접기(작업 영역의 Resizable 칸을 접는다) */
  onCollapse: () => void
}) {
  const hasOrder = uniq !== null || !!fallback
  useSyncExternalStore(hasOrder ? store.subscribe : noSubscription, hasOrder ? store.getVersion : emptyVersion)
  const [editing, setEditing] = useState<{ req: EditRequest; row: ErpRow } | null>(null)
  const edit = summaryEditor(grid, store, hasOrder ? grid.orderEditUnsupported() : null, setEditing)
  // 주문을 처음 누르기 전에는 빈 패널에서 표 전체를 다시 읽지 않는다.
  useSyncExternalStore(hasOrder ? grid.subscribe : noSubscription, hasOrder ? grid.getVersion : emptyVersion)
  const mode = useSyncExternalStore(observeHeight, detailMode)
  const tabs = mode === "tabs"
  const split = useDefaultLayout({ id: "whui:detail-split", storage: localStorage })

  const rows = hasOrder ? grid.snapshot().rows : []
  const settings = useTableSettings()
  const { row, bundle, stale } = summaryRows(rows, uniq, fallback)
  const flags = useMemoFlags()
  const memoLevel = row && targetLevel(flags, "uniq", row.entity.uniq, Number(row.entity.memo_yn) > 0, Number(row.entity.memo_complete_yn) > 0)
  const stops = useClaimStops()
  const stop = row && stopMark(row.entity, stops)

  return (
    <SupportPanel layout="list" className="flex h-full min-h-0 flex-col" aria-label="주문 상세" data-whui-area="주문 상세">
      <PanelHeader<"info" | "memo" | "log"> title="주문 상세" value={section} onChange={onSection} onCollapse={onCollapse}
        tabs={tabs && row ? [
          { id: "info", label: "주문 정보" },
          { id: "memo", label: "메모", indicator: memoLevel && <MemoDot level={memoLevel} label={"메모 · " + MEMO_LEVEL_LABEL[memoLevel]}/> },
          { id: "log", label: "로그" },
        ] : []}>
        {stale && (
          <StatusBadge tone="warning">
            이 페이지에 없음
          </StatusBadge>
        )}
      </PanelHeader>

      {!row ? (
        <EmptyMessage className="m-auto p-panel">표에서 주문을 누르면 처리에 필요한 정보와 메모, 로그가 여기에 나옵니다.</EmptyMessage>
      ) : (
        // 위: 주문 정보 / 아래: 메모·로그. 사이 선을 끌어 나눈다(나눈 비율은 기억).
        <ResizablePanelGroup orientation="vertical" id="whui-detail-split" defaultLayout={split.defaultLayout} onLayoutChanged={mode === "normal" ? split.onLayoutChanged : undefined} className={cn("min-h-0 flex-1",
            tabs && "[&>[data-panel]]:flex-1!",
            tabs && (section === "info" ? "[&>#memo]:hidden!" : "[&>#info]:hidden!")
          )}>
          <ResizablePanel id="info" defaultSize={mode === "compact" ? "50" : "60"} minSize={mode === "compact" ? 100 : 120}>
            <div className="h-full overflow-y-auto overscroll-contain">
              {stop && <div className="px-4 pb-3"><StopAlert mark={stop} /></div>}
              {/* 처리 상태 배지(상태·출고불가 사유·매칭) */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-2 empty:hidden">
                {summaryStatuses(grid, row, settings.badgeImgOn).map(({ title, long, value }, index) =>
                  <span key={index} className={cn("inline-flex min-w-0 items-center gap-1 text-label", long && "text-muted-foreground [overflow-wrap:anywhere]")} title={title}>
                    <CellContent value={value} />
                  </span>
                )}
              </div>
              {/* ERP 요약 탭과 같은 구성: 이 주문과 같은 묶음 상품, 그다음 주문 한 번 값 */}
              <SectionBlock title={bundle.length > 1 ? `상품 · 묶음 ${bundle.length}건` : "상품"}>
                <div className="divide-y divide-table-line">
                  {bundle.map((r, i) => <Summary key={r.uid} block={productSummary(r, settings, edit, i === 0)} />)}
                </div>
              </SectionBlock>
              <SectionBlock title="주문·배송">
                <SummaryRows fields={deliverySummary(grid, row, settings, edit)} />
              </SectionBlock>
            </div>
          </ResizablePanel>
          <ResizableHandle className={tabs ? "hidden!" : undefined} />
          <ResizablePanel id="memo" defaultSize={mode === "compact" ? "50" : "40"} minSize={mode === "compact" ? 212 : 180}>
            <div className="face-card mx-2 h-[calc(100%-8px)] overflow-hidden rounded-lg bg-background">
              <Memos log={section === "log"} setLog={tabs ? undefined : value => onSection(value ? "log" : "memo")} key={grid.gridEl.id} grid={grid} row={row} />
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      )}
      {editing && (
        <CellEditor
          req={editing.req}
          searchAddress={(keyword, page) => grid.searchAddress(keyword, page)}
          onCancel={() => setEditing(null)}
          onApply={(values) => {
            applyEdit(store, grid.snapshot().rows.map((x) => x.entity), editing.row.entity, values)
            setEditing(null)
          }}
        />
      )}
    </SupportPanel>
  )
}
