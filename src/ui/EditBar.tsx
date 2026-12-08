/*
 * 고친 내용 안내 줄과 저장 확인 창.
 * 고친 칸이 있으면 표 아래쪽 가운데에 떠 있는 줄로 「수정 N칸 · 주문 M건 [모두 되돌리기] [저장…]」을 보이고(표를 밀지 않고 겹친다),
 * 저장 전에 주문별 「항목: 전 → 후」 목록과 검사 결과를 보여 준 뒤 ERP 저장 함수로 보낸다.
 */
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, Undo2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ErpGrid } from "@/bridge/erp-grid"
import { EDIT_FIELDS, type EditKey, type EditStore } from "@/bridge/order-edit"

type Result = { kind: "ok"; count: number } | { kind: "error"; message: string } | null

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
  store,
  currentEntities,
  bottom,
  onSpace,
}: {
  grid: ErpGrid
  store: EditStore
  currentEntities: () => Map<string, Record<string, unknown>>
  /** 표 영역 아래에서 띄울 거리(px) */
  bottom: number
  onSpace: (px: number) => void
}) {
  useSyncExternalStore(store.subscribe, store.getVersion)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<Result>(null)
  const unsupported = grid.orderEditUnsupported()

  if (!store.size) {
    if (result?.kind === "ok")
      return (
        <FloatingBar bottom={bottom} onSpace={onSpace} className="border-success-line bg-success-bg text-success-fg">
          <CheckCircle2 className="size-4" /> 주문 {result.count}건을 저장했습니다. 주문 상태가 그사이 바뀐 건은 ERP가 반영하지 않습니다(로그에서 확인).
          <Button variant="ghost" size="sm" onClick={() => setResult(null)}>
            닫기
          </Button>
        </FloatingBar>
      )
    return null
  }

  const save = async () => {
    const current = currentEntities()
    if (store.errors(current).length) return
    const list = store.payload(current)
    setSaving(true)
    setResult(null)
    try {
      await grid.saveOrderEdits(list)
      store.clear()
      setOpen(false)
      setResult({ kind: "ok", count: list.length })
      grid.reloadData()
    } catch (e) {
      setResult({ kind: "error", message: e instanceof Error ? e.message : String(e) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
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
            onClick={() => {
              if (window.confirm(`수정한 ${store.cellCount()}칸을 모두 되돌릴까요?`)) store.clear()
            }}
          >
            <Undo2 /> 모두 되돌리기
          </Button>
          <Button size="sm" disabled={!!unsupported} onClick={() => setOpen(true)}>
            저장…
          </Button>
        </div>
      </FloatingBar>
      {open && (
        <SaveDialog
          store={store}
          current={currentEntities()}
          saving={saving}
          error={result?.kind === "error" ? result.message : null}
          onSave={save}
          onClose={() => !saving && setOpen(false)}
        />
      )}
    </>
  )
}

function SaveDialog({
  store,
  current,
  saving,
  error,
  onSave,
  onClose,
}: {
  store: EditStore
  current: Map<string, Record<string, unknown>>
  saving: boolean
  error: string | null
  onSave: () => void
  onClose: () => void
}) {
  const drafts = store.list()
  const errors = store.errors(current)
  const errorsOf = (uniq: string) => errors.filter((e) => e.uniq === uniq)

  return (
    <div className="fixed inset-0 z-[10003] flex items-center justify-center bg-overlay p-6" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="주문 정보 저장"
        className="flex max-h-[80vh] w-[620px] flex-col rounded-lg border bg-background"
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <header className="border-b px-5 py-4">
          <h2 className="text-title font-semibold">주문 정보 저장</h2>
          <p className="mt-1 text-label text-muted-foreground">
            주문 {drafts.length}건 · {store.cellCount()}칸을 ERP 「주문 정보 저장」과 같은 방식으로 저장합니다. 저장 후 목록을 다시 불러옵니다.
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
                    {!current.has(d.uniq) && <span className="text-muted-foreground">· 이 페이지에 없음</span>}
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
          ) : error ? (
            <span className="inline-flex items-center gap-1 text-label text-destructive">
              <AlertTriangle className="size-3.5" /> {error}
            </span>
          ) : null}
          <Button variant="outline" size="sm" className="ml-auto" disabled={saving} onClick={onClose}>
            취소
          </Button>
          <Button size="sm" disabled={saving || errors.length > 0 || drafts.length === 0} onClick={onSave}>
            {saving && <Loader2 className="animate-spin" />}
            주문 {drafts.length}건 저장
          </Button>
        </footer>
      </div>
    </div>
  )
}
