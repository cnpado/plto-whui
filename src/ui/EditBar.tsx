/*
 * 고친 내용 안내 줄과 저장 확인 창.
 * 고친 칸이 있으면 표 아래쪽 가운데에 떠 있는 줄로 「수정 N칸 · 주문 M건 [모두 되돌리기] [저장…]」을 보이고(표를 밀지 않고 겹친다),
 * 저장 전에 주문별 「항목: 전 → 후」 목록과 검사 결과를 보여 준 뒤 ERP 저장 함수로 보낸다.
 * 저장은 order-save.ts가 한다: 저장 직전 다시 불러와 확인하고, 저장 뒤 다시 불러와 주문별로 확인한 주문의 초안만 지운다.
 * 결과는 주문별로 「저장 확인 / 반영 안 됨 / 확인 못 함 / 이번에 빠짐」으로 보인다.
 */
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { AlertTriangle, ArrowRight, CheckCircle2, CircleHelp, Loader2, MinusCircle, Undo2, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useSheetSave } from "./sheet-save"
import { cn } from "@/lib/utils"
import type { ErpGrid } from "@/bridge/erp-grid"
import { EDIT_FIELDS, type EditKey, type EditStore, type SaveOutcome } from "@/bridge/order-edit"
import { saveDrafts, type SavePhase } from "@/bridge/order-save"

type Result =
  | { kind: "report"; outcomes: SaveOutcome[] }
  | { kind: "blocked" }
  | { kind: "error"; message: string }
  | null

const PHASE_TEXT: Record<SavePhase, string> = {
  checking: "저장 직전 ERP 값을 다시 불러오는 중…",
  sending: "ERP에 저장하는 중…",
  verifying: "저장됐는지 주문별로 확인하는 중…",
}

/** 표 아래쪽에 겹쳐 뜨는 줄. 자기 높이에 띄운 거리를 더한 값을 onSpace로 알려 표가 그만큼 빈자리를 두게 한다. */
function FloatingBar({ bottom, onSpace, className, children }: { bottom: number; onSpace: (px: number) => void; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const report = () => onSpace(el.offsetHeight + bottom + 8)
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    return () => {
      ro.disconnect()
      onSpace(0)
    }
  }, [bottom, onSpace])
  return (
    <div className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-3" style={{ bottom }}>
      <div ref={ref} role="status" className={cn("pointer-events-auto flex min-h-10 max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border py-1 pr-1.5 pl-3", className)}>
        {children}
      </div>
    </div>
  )
}

export function EditBar({
  grid,
  sheet,
  store,
  currentEntities,
  bottom,
  onSpace,
}: {
  grid: ErpGrid
  sheet: React.RefObject<HTMLElement | null>
  store: EditStore
  currentEntities: () => Map<string, Record<string, unknown>>
  /** 표 영역 아래에서 띄울 거리(px) */
  bottom: number
  onSpace: (px: number) => void
}) {
  useSyncExternalStore(store.subscribe, store.getVersion)
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<SavePhase | null>(null)
  const [result, setResult] = useState<Result>(null)
  const unsupported = grid.orderEditUnsupported()
  const saving = phase !== null
  const review = useRef<HTMLButtonElement>(null)
  useSheetSave(sheet, review, !unsupported, open || saving)

  const close = () => {
    if (saving) return
    setOpen(false)
    // 결과를 본 뒤 닫으면 결과는 지운다. 모두 저장됐으면 아래 성공 줄로 남긴다.
    if (result?.kind !== "report" || store.size) setResult(null)
  }

  if (!store.size && !open) {
    if (result?.kind === "report")
      return (
        <FloatingBar bottom={bottom} onSpace={onSpace} className="border-success-line bg-success-bg text-success-fg">
          <CheckCircle2 className="size-4" /> 주문 {result.outcomes.length}건이 ERP에 반영된 것을 확인했습니다.
          <Button variant="ghost" size="sm" onClick={() => setResult(null)}>
            닫기
          </Button>
        </FloatingBar>
      )
    return null
  }

  const save = async () => {
    if (store.errors(currentEntities()).length) return
    setResult(null)
    try {
      const report = await saveDrafts(store, {
        reload: () => grid.reloadAndWait(),
        current: () => grid.orderEntities(),
        send: (rows) => grid.saveOrderEdits(rows),
        onPhase: setPhase,
      })
      setResult(report.kind === "blocked" ? { kind: "blocked" } : { kind: "report", outcomes: report.outcomes })
    } catch (e) {
      setResult({ kind: "error", message: e instanceof Error ? e.message : String(e) })
    } finally {
      setPhase(null)
    }
  }

  return (
    <>
      {store.size > 0 && (
        <FloatingBar bottom={bottom} onSpace={onSpace} className="border-warning-line bg-warning-bg text-warning-fg">
          <span className="size-2 rounded-full bg-warning" />
          <span>
            저장하지 않은 수정 <b className="font-semibold">{store.cellCount()}</b>칸 · 주문 <b className="font-semibold">{store.size}</b>건
          </span>
          {unsupported && <span className="text-destructive">· 저장할 수 없음: {unsupported}</span>}
          <div className="ml-2 flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="text-warning-fg hover:bg-warning-bg-hover"
              disabled={saving}
              onClick={() => {
                if (window.confirm(`수정한 ${store.cellCount()}칸을 모두 되돌릴까요?`)) store.clear()
              }}
            >
              <Undo2 /> 모두 되돌리기
            </Button>
            <Button size="sm" ref={review} disabled={!!unsupported || saving}
              aria-keyshortcuts="Control+s" title="저장 내용 확인 (Ctrl+S)"
              onClick={() => {
                setResult(null)
                setOpen(true)
              }}
            >
              저장… <kbd className="text-caption opacity-75">Ctrl+S</kbd>
            </Button>
          </div>
        </FloatingBar>
      )}
      {open &&
        (result?.kind === "report" ? (
          <ResultDialog outcomes={result.outcomes} remaining={store.size} onClose={close} />
        ) : (
          <SaveDialog
            store={store}
            current={currentEntities()}
            phase={phase}
            error={
              result?.kind === "error"
                ? result.message
                : result?.kind === "blocked"
                  ? "저장 직전 ERP 값을 다시 보니 고칠 곳이 생겨 저장하지 않았습니다."
                  : null
            }
            onSave={save}
            onClose={close}
          />
        ))}
    </>
  )
}

const OUTCOME_STYLE: Record<SaveOutcome["status"], { label: string; icon: typeof CheckCircle2; className: string }> = {
  saved: { label: "저장 확인", icon: CheckCircle2, className: "bg-success-fill text-success-fg" },
  mismatch: { label: "반영 안 됨", icon: XCircle, className: "bg-danger-fill text-danger-fg" },
  unverified: { label: "확인 못 함", icon: CircleHelp, className: "bg-warning-fill text-warning-fg" },
  held: { label: "이번에 빠짐", icon: MinusCircle, className: "bg-neutral-fill text-muted-foreground" },
}
const OUTCOME_ORDER: SaveOutcome["status"][] = ["mismatch", "unverified", "held", "saved"]

/** 저장 결과: 주문별로 확인한 결과. 반영되지 않았거나 확인하지 못한 주문의 수정 내역은 남아 있다. */
function ResultDialog({ outcomes, remaining, onClose }: { outcomes: SaveOutcome[]; remaining: number; onClose: () => void }) {
  const count = (s: SaveOutcome["status"]) => outcomes.filter((o) => o.status === s).length
  const sorted = [...outcomes].sort((a, b) => OUTCOME_ORDER.indexOf(a.status) - OUTCOME_ORDER.indexOf(b.status))
  return (
    <div className="fixed inset-0 z-[10003] flex items-center justify-center bg-overlay p-6" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="주문 정보 저장 결과"
        className="flex max-h-[80vh] w-[620px] flex-col rounded-lg border bg-background shadow-elev-3"
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <header className="border-b px-5 py-4">
          <h2 className="text-title font-semibold">저장 결과</h2>
          <p className="mt-1 text-label text-muted-foreground">
            저장 뒤 ERP 목록을 다시 불러와 주문마다 고친 칸을 확인했습니다. 확인된 주문만 수정 내역을 지웠습니다.
          </p>
          <p className="mt-2 flex flex-wrap gap-1.5">
            {OUTCOME_ORDER.filter((s) => count(s)).map((s) => (
              <span key={s} className={cn("inline-flex h-5 items-center rounded px-1.5 text-caption font-medium", OUTCOME_STYLE[s].className)}>
                {OUTCOME_STYLE[s].label} {count(s)}
              </span>
            ))}
          </p>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          <ol className="flex flex-col gap-2">
            {sorted.map((o) => {
              const st = OUTCOME_STYLE[o.status]
              const Icon = st.icon
              return (
                <li key={o.uniq} className="rounded-md border px-3 py-2 text-table">
                  <div className="flex items-center gap-2">
                    <span className={cn("inline-flex h-5 items-center gap-1 rounded px-1.5 text-caption font-medium", st.className)}>
                      <Icon className="size-3" /> {st.label}
                    </span>
                    <span className="font-medium">{o.title}</span>
                  </div>
                  {o.status === "mismatch" && (
                    <dl className="mt-1.5">
                      {o.fields.map((f) => (
                        <div key={f.key} className="grid grid-cols-[96px_1fr] gap-2 py-0.5">
                          <dt className="text-label text-muted-foreground">{EDIT_FIELDS[f.key].label}</dt>
                          <dd className="min-w-0 text-label [overflow-wrap:anywhere]">
                            보낸 값 <b className="font-medium">{f.expected || "(비어 있음)"}</b> · 지금 ERP 값{" "}
                            <b className="font-medium text-destructive">{f.actual || "(비어 있음)"}</b>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {(o.status === "unverified" || o.status === "held") && <p className="mt-1 text-label text-muted-foreground">{o.reason}</p>}
                </li>
              )
            })}
          </ol>
        </div>
        <footer className="flex items-center gap-2 border-t px-5 py-3">
          {remaining > 0 && <span className="text-label text-muted-foreground">남은 수정 내역: 주문 {remaining}건 (다시 저장하거나 되돌릴 수 있습니다)</span>}
          <Button size="sm" className="ml-auto" onClick={onClose}>
            닫기
          </Button>
        </footer>
      </div>
    </div>
  )
}

function SaveDialog({
  store,
  current,
  phase,
  error,
  onSave,
  onClose,
}: {
  store: EditStore
  current: Map<string, Record<string, unknown>>
  phase: SavePhase | null
  error: string | null
  onSave: () => void
  onClose: () => void
}) {
  const drafts = store.list()
  const errors = store.errors(current)
  const saving = phase !== null
  const offPage = drafts.filter((d) => !current.has(d.uniq)).length
  const errorsOf = (uniq: string) => errors.filter((e) => e.uniq === uniq)

  return (
    <div className="fixed inset-0 z-[10003] flex items-center justify-center bg-overlay p-6" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="주문 정보 저장"
        className="flex max-h-[80vh] w-[620px] flex-col rounded-lg border bg-background shadow-elev-3"
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <header className="border-b px-5 py-4">
          <h2 className="text-title font-semibold">주문 정보 저장</h2>
          <p className="mt-1 text-label text-muted-foreground">
            주문 {drafts.length}건 · {store.cellCount()}칸을 ERP 「주문 정보 저장」과 같은 방식으로 저장합니다. 저장 직전 목록을 다시 불러와 지금 ERP 값 위에 고친 칸만 얹어 보내고,
            저장 뒤 다시 불러와 주문마다 반영됐는지 확인합니다.
          </p>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          <ol className="flex flex-col gap-3">
            {drafts.map((d) => {
              const errs = errorsOf(d.uniq)
              const blocked = errs.find((e) => e.key === null)
              return (
                <li key={d.uniq} className={cn("rounded-md border", errs.length && "border-danger-line")}>
                  <div className="flex items-center gap-2 border-b bg-muted/60 px-3 py-1.5 text-label">
                    <span className="font-medium text-foreground">{d.title}</span>
                    {!current.has(d.uniq) && <span className="text-muted-foreground">· 이 페이지에 없음 — 이번에 저장하지 않음</span>}
                    <Button variant="ghost" size="xs" className="ml-auto text-muted-foreground" disabled={saving} onClick={() => store.revert(d.uniq)}>
                      <Undo2 /> 이 주문 되돌리기
                    </Button>
                  </div>
                  {blocked && <p className="px-3 pt-2 text-label text-destructive">{blocked.message}</p>}
                  <dl className="px-3 py-2">
                    {(Object.entries(d.changes) as [EditKey, string][]).map(([k, v]) => {
                      const err = errs.find((e) => e.key === k)
                      const before = d.base[k] == null ? "" : String(d.base[k])
                      return (
                        <div key={k} className="grid grid-cols-[96px_1fr] gap-2 py-1 text-table">
                          <dt className="text-label text-muted-foreground">{EDIT_FIELDS[k].label}</dt>
                          <dd className="min-w-0">
                            <div className="flex items-start gap-1.5 [overflow-wrap:anywhere]">
                              <span className="text-subtle-foreground line-through">{before || "(비어 있음)"}</span>
                              <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-subtle-foreground" />
                              <span className="font-medium">{v || "(비어 있음)"}</span>
                            </div>
                            {err && <p className="text-caption text-destructive">{err.message}</p>}
                          </dd>
                        </div>
                      )
                    })}
                  </dl>
                </li>
              )
            })}
          </ol>
        </div>
        <footer className="flex items-center gap-2 border-t px-5 py-3">
          {errors.length > 0 ? (
            <span className="inline-flex items-center gap-1 text-label text-destructive">
              <AlertTriangle className="size-3.5" /> 고칠 곳 {errors.length}개가 있어 저장할 수 없습니다.
            </span>
          ) : phase ? (
            <span className="inline-flex items-center gap-1 text-label text-muted-foreground">{PHASE_TEXT[phase]}</span>
          ) : error ? (
            <span className="inline-flex items-center gap-1 text-label text-destructive">
              <AlertTriangle className="size-3.5" /> {error}
            </span>
          ) : offPage ? (
            <span className="text-label text-muted-foreground">이 페이지에 없는 주문 {offPage}건은 지금 ERP 값을 확인할 수 없어 저장하지 않습니다.</span>
          ) : null}
          <Button autoFocus variant="outline" size="sm" className="ml-auto" disabled={saving} onClick={onClose}>
            취소
          </Button>
          <Button size="sm" disabled={saving || errors.length > 0 || drafts.length - offPage === 0} onClick={onSave}>
            {saving && <Loader2 className="animate-spin" />}
            주문 {drafts.length - offPage}건 저장
          </Button>
        </footer>
      </div>
    </div>
  )
}
