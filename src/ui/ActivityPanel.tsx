import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { Loader2, MessageSquareText, Pin, PinOff, RefreshCw, Send, X } from "@/components/icons"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/input"
import { LoadFailed } from "@/components/ui/load-failed"
import { Loading } from "@/components/ui/loading"
import type { ActivitySource, MemoItem, MemoChange, LogLine } from "@/lib/activity"
import { notify } from "@/lib/ask"
import { erpTimeText } from "@/lib/date"
import { isShell } from "@/lib/shell-mode"
import { submissionFailure } from "@/lib/submission"
import { cn } from "@/lib/utils"
import { confirmFocus } from "./confirm-focus"
import { MemoActions } from "./MemoActions"
import { ConfirmComplete, MemoBadge, MemoDot } from "./MemoImportant"
import { PanelTabs } from "./PanelHeader"

type MemoState = { status: "idle" } | { status: "loading" } | { status: "error"; message: string } | { status: "done"; memos: MemoItem[] }

type MemoDraft = { text: string; posting?: boolean; error?: string; important?: boolean; review?: boolean; pinFailed?: boolean }
type MemoProps = { log: boolean; setLog?: (value: boolean) => void; source: ActivitySource; close?: () => void }

// 대상을 바꿔도 작성 중인 내용은 이 패널의 메모리에만 보관한다.
export function Memos({ log, setLog, source, close }: MemoProps) {
  const [drafts, setDrafts] = useState(new Map<string, MemoDraft>())
  const { id } = source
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
  const props = { source, close, log, setLog: setLog && ((next: boolean) => {
    switching.current = next !== log
    setLog(next)
  }) }
  return <div ref={area} className="contents">
    <div className={log ? "hidden" : "h-full"}>
      <RowMemos key={id} {...props} entry={drafts.get(id)} update={update} />
    </div>
    {log && <RowLogs key={id} {...props}/>}
  </div>
}

function ActivityTabs({ log, setLog, label, count }: Pick<MemoProps, "log" | "setLog"> & { label: string; count?: number }) {
  return <div className="flex h-full w-28 shrink-0">
    <PanelTabs<"memo" | "log"> title={label}
      tabs={[{ id: "memo", label: count == null ? "메모" : "메모 " + count }, { id: "log", label: "로그" }]}
      value={log ? "log" : "memo"} onChange={tab => setLog?.(tab === "log")} />
  </div>
}

function RowLogs({ source, close, log, setLog }: MemoProps) {
  const { logLabel: label, owner, logRevision } = source
  const load = useEffectEvent(() => source.loadLogs())
  const [logs, setLogs] = useState<LogLine[] | null>()
  const [nonce, setNonce] = useState(0)
  useEffect(() => {
    let active = true
    setLogs(undefined)
    load().then(
      rows => { if (active) setLogs(rows) },
      () => { if (active) setLogs(null) },
    )
    return () => { active = false }
  }, [owner, logRevision, nonce])

  return <section className="flex h-full min-h-0 flex-col bg-background" aria-label={label}>
    <div className="flex h-10 shrink-0 items-center gap-2 px-4">
      {setLog ? <ActivityTabs {...{ log, setLog, label }}/> : <h3 className="type-section">{label}</h3>}
      <Button variant="ghost" size="icon-xs" className="ml-auto text-muted-foreground" title="로그 새로고침" aria-label="로그 새로고침"
        disabled={logs === undefined} onClick={() => setNonce(n => n + 1)}>
        <RefreshCw className={cn(logs === undefined && "motion-safe:animate-spin")} />
      </Button>
      {close && <Button variant="ghost" size="icon-sm" aria-label={label + " 닫기"} onClick={close}><X/></Button>}
    </div>
    <div className="shrink-0 truncate px-4 pb-2 text-label">
      {source.logSummary}
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 type-help" aria-live="polite">
      {logs === undefined && <Loading className="py-3">로그를 불러오는 중…</Loading>}
      {logs === null && <LoadFailed className="py-3" reload={() => setNonce(n => n + 1)}>로그를 불러오지 못했습니다.</LoadFailed>}
      {logs?.length === 0 && <p className="py-3">기록된 로그가 없습니다.</p>}
      {logs?.map((item, i) => <article key={i} className="border-b border-table-line py-3 last:border-0">
        <div className="flex flex-wrap items-center justify-between gap-1 text-caption">
          <strong className="text-foreground">{item.author}</strong>
          <time title={item.created}>{erpTimeText(item.created)}</time>
        </div>
        <p className={cn("mt-1 whitespace-pre-wrap break-words text-table text-foreground", item.failed && "text-danger-fg")}>
          {item.failed && "실패 · "}{item.text}
        </p>
      </article>)}
    </div>
  </section>
}

// 같은 행의 메모가 오른쪽 패널과 상세 창에 동시에 열려 있을 때 조회만 갱신한다.
// 편집 중인 초안과 작업 상태는 각 화면에 둔다.
const memoUpdates = new Set<(key: string) => void>()

function RowMemos({ log, setLog, source, close, entry, update }: MemoProps & {
  entry?: MemoDraft
  update: (value: MemoDraft) => void
}) {
  const editor = useRef<HTMLTextAreaElement>(null)
  const postMessage = useId()
  const { label, heading, caption, enabled, id: targetKey, owner, revision } = source
  const load = useEffectEvent(() => source.load())
  const [state, setState] = useState<MemoState>({ status: "idle" })
  const [nonce, setNonce] = useState(0)
  useEffect(() => {
    const refresh = (key: string) => { if (key === targetKey) setNonce(n => n + 1) }
    memoUpdates.add(refresh)
    return () => { memoUpdates.delete(refresh) }
  }, [targetKey])
  const [action, setAction] = useState<{memo:MemoItem; change:MemoChange}>()
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState("")
  const mounted = useRef(false)
  const writing = useRef(false)
  const flags = useSyncExternalStore(source.subscribe, source.snapshot)
  useEffect(()=>{ mounted.current = true; return ()=>{ mounted.current = false } },[])
  function cancel() {
    if (writing.current) return
    setAction(undefined)
    setFailure("")
  }
  async function submit(memo:MemoItem, change:MemoChange) {
    if (writing.current || posting) return
    writing.current = true
    setPending(true)
    setFailure("")
    try {
      const warning = await memo.change(change, () => mounted.current)
      if (warning) notify(warning.title, warning.message)
      setAction(undefined)
      for (const refresh of memoUpdates) refresh(targetKey)
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "메모 변경에 실패했습니다. 새로고침 후 확인하세요.")
    } finally {
      writing.current = false
      setPending(false)
    }
  }
  async function flag(memo:MemoItem, important:boolean) {
    if (writing.current || posting) return
    writing.current = true
    setPending(true)
    setFailure("")
    try { await memo.flag(important) }
    catch (err) { setFailure(err instanceof Error ? err.message : "고정을 바꾸지 못했습니다.") }
    finally { writing.current = false; setPending(false) }
  }
  const { text: draft = "", posting = false, error: postError, important = false, review = false, pinFailed = false } = entry ?? {}

  // Activity 복귀 시 같은 행의 진행 중인 요청과 완료된 결과를 이어 쓴다.
  const request = useRef<{ key: string; result: Promise<MemoItem[]> } | null>(null)
  const memoKey = JSON.stringify([revision, nonce])
  useEffect(() => {
    if (log || !enabled || posting || action || pending) return
    let alive = true
    if (request.current?.key !== memoKey) {
      setState({ status: "loading" })
      request.current = { key: memoKey, result: load() }
    }
    request.current.result
      .then((memos) => alive && setState({ status: "done", memos }))
      .catch((e: unknown) => alive && setState({ status: "error", message: e instanceof Error ? e.message : String(e) }))
    return () => {
      alive = false
    }
  }, [owner, log, memoKey, enabled, posting, !!action, pending])

  const shell = isShell()
  const memoTab = shell ? null : source.openTab()
  const post = async () => {
    if (!enabled || !draft.trim() || posting || review || writing.current) return
    const error = source.prepare()
    if (error) {
      update({ text: draft, important, error })
      return
    }
    writing.current = true
    update({ text: draft, posting: true, important })
    try {
      try {
        await source.add(draft)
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
        await source.markAdded(draft, state.status === "done" ? state.memos : undefined)
        update({ text: "" })
      } catch {
        update({ text: "", pinFailed: true, error: "메모는 등록했습니다. 고정 여부를 확인하고 필요하면 핀을 누르세요." })
      }
    } finally {
      writing.current = false
    }
  }
  const open = state.status === "done" ? state.memos.filter((m) => !m.done).length : 0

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
          {close && <Button variant="ghost" size="icon-sm" aria-label={label + " 닫기"} onClick={close}><X/></Button>}
          {memoTab && (
            <Button variant="outline" size="xs" title="왼쪽 메모 탭에서 쓰기·완료 처리" onClick={(e) => memoTab(e.nativeEvent)}>
              <MessageSquareText /> 메모 탭
            </Button>
          )}
        </div>
      </div>
      {heading && <div className="shrink-0 px-4 pb-2">
        <strong className="type-section block truncate" title={heading.title}>{heading.title}</strong>
        <div className="truncate type-help">{heading.subtitle}</div>
      </div>}
      <div className="min-h-12 flex-1 overflow-y-auto overscroll-contain px-4" aria-live="polite">
        {failure && !action && <div className="py-2"><Alert variant="destructive"><AlertDescription>{failure}</AlertDescription></Alert></div>}
        {state.status === "loading" && <Loading className="py-3">메모를 불러오는 중…</Loading>}
        {state.status === "error" && <LoadFailed className="py-3" reload={() => setNonce((n) => n + 1)}>메모를 불러오지 못했습니다. ({state.message})</LoadFailed>}
        {state.status === "done" && (state.memos.length === 0 ? (
          <p className="grid h-full place-items-center type-help">등록된 메모가 없습니다.</p>
        ) : (
          <ol className="divide-y divide-table-line">
            {[...state.memos].sort((a, b) => Number(b.pinned) - Number(a.pinned)).map((m) => {
              const { done, marked: mark, pinned, markable, allow } = m
              const toggle = done ? "완료 해제" : "완료 처리"
              const current = action?.memo.id === m.id ? action.change : undefined
              const disabled = !!action || pending || posting || review
              return (
                <li key={m.id} className={cn("group/memo py-3", pinned && "memo-pinned -mx-4 bg-danger-bg px-4")} onKeyDown={e=>{
                  if (!current || e.nativeEvent.isComposing) return
                  e.stopPropagation()
                  if (e.key === "Escape") {e.preventDefault(); cancel()}
                }}>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
                    <ConfirmComplete important={pinned} busy={pending} onConfirm={()=>void submit(m,{type:"toggle"})}>
                      <Button variant="ghost" size="icon-xs" className="-mx-1" disabled={disabled || !allow.toggle}
                        title={toggle} aria-label={toggle}>
                        <MemoDot level={m.level} label={toggle}/>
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
                        onEdit={()=>{setFailure("");setAction({memo:m,change:{type:"edit",text:m.text}})}}
                        onDelete={()=>{setFailure("");setAction({memo:m,change:{type:"delete"}})}}/>}
                    </div>
                  </div>
                  {current?.type === "edit" ? <Textarea autoFocus aria-label="메모 수정 내용" className="mt-2 text-table"
                    disabled={pending} value={current.text} onChange={e=>setAction({memo:m,change:{type:"edit",text:e.target.value}})}
                    onKeyDown={e=>{
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                        e.preventDefault()
                        if (current.text.trim() && current.text !== m.text) void submit(m,current)
                      }
                    }}/> : <p className={cn("mt-1 pl-4 text-table whitespace-pre-wrap [overflow-wrap:anywhere]", done && "text-muted-foreground")}>
                    {m.text}
                  </p>}
                  {current && failure && <Alert variant="destructive" className="mt-2"><AlertDescription>{failure}</AlertDescription></Alert>}
                  {current && <div className="mt-2 flex items-center justify-end gap-1">
                    {current.type === "delete" && <span className="mr-auto text-label">{m.deletePrompt}</span>}
                    <Button {...(current.type === "delete" && confirmFocus)} size="xs" variant="ghost" disabled={pending} onClick={cancel}>취소</Button>
                    <Button loading={pending} size="xs" variant={current.type === "delete" ? "destructive" : "default"}
                      disabled={current.type === "edit" && (!current.text.trim() || current.text === m.text)}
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
        {caption && <div className="mb-1 flex items-center gap-2 text-caption text-muted-foreground" title={caption.title}>
          <span className="truncate tabular-nums">{caption.text}</span>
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
            disabled={posting || !enabled}
            readOnly={review}
            className="mr-1 max-h-20 min-h-9 min-w-0 flex-1 field-sizing-content text-table @max-[224px]:mr-0 @max-[224px]:flex-none"
          />
          {flags.ready && <Button type="button" variant="ghost" size="icon-sm" className="mb-1" disabled={posting || review}
            title={important ? "진행 중으로 고정해 등록 · 누르면 해제" : "진행 중으로 고정해 등록 · 완료할 때까지 유지"} aria-label="진행 중으로 고정해 등록" aria-pressed={important}
            onClick={() => update({ text: draft, important: !important })}>
            <Pin className={cn(important ? "fill-danger text-danger-fg" : "text-muted-foreground")}/>
          </Button>}
          <Button type="submit" size="sm" className="mb-1 w-7 px-0 has-[>svg]:px-0 @[320px]:w-auto @[320px]:has-[>svg]:px-2" aria-label="메모 등록" title="미완료 메모 등록 (Ctrl+Enter)" aria-busy={posting} disabled={!enabled || !draft.trim() || posting || review}>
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
