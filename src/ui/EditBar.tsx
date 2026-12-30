/*
 * 고친 내용 안내 줄과 저장 확인 창.
 * 고친 칸이 있으면 표 아래쪽 가운데에 떠 있는 줄로 「수정 N칸 · 주문 M건 [모두 되돌리기] [저장]」을 보이고(표를 밀지 않고 겹친다),
 * 저장 전에 주문별 「항목: 전 → 후」 목록과 검사 결과를 보여 준 뒤 ERP 저장 함수로 보낸다.
 * 저장은 order-save.ts가 한다: 저장 직전 다시 불러와 확인하고, 저장 뒤 다시 불러와 주문별로 확인한 주문의 초안만 지운다.
 * 전부 반영되면 표에서 바로 이어 간다. 결과가 섞이면 주문별로 보여 주고 그 자리에서 다시 확인한다.
 */
import { useRef, useState, useSyncExternalStore } from "react"
import { CircleCheck, CircleHelp, CircleMinus, Undo2, CircleX } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { SheetEditBar } from "./SheetEditBar"
import { DialogFrame } from "./DialogFrame"
import { ChangeRow, ReviewItem, ReviewList } from "./SaveReview"
import { confirmFocus } from "./confirm-focus"
import { useSheetSave } from "./sheet-save"
import { holdHint, orderReport, orderReview } from "./order-review"
import { formatCount } from "@/lib/utils"
import { DialogTitle } from "./DialogTitle"
import type { ErpGrid } from "@/bridge/erp-grid"
import { EDIT_FIELDS, type EditStore, type SaveOutcome } from "@/bridge/order-edit"
import { recheckDrafts, saveDrafts, type SavePhase } from "@/bridge/order-save"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { DialogFooter } from "./DialogFooter"
import { Badge } from "@/components/ui/badge"
import type { ToneKey } from "./tone"

type Result =
  | { kind: "report"; outcomes: SaveOutcome[]; version: number }
  | { kind: "blocked" }
  | { kind: "error"; message: string }
  | null

const PHASE_TEXT: Record<SavePhase, string> = {
  checking: "저장 직전 플토 값을 다시 불러오는 중…",
  sending: "플토에 저장하는 중…",
  verifying: "저장됐는지 주문별로 확인하는 중…",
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
  const version = useSyncExternalStore(store.subscribe, store.getVersion)
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<SavePhase | null>(null)
  const [result, setResult] = useState<Result>(null)
  const unsupported = grid.orderEditUnsupported()
  const saving = phase !== null
  const busy = useRef(false)
  const editable = store.list().filter(d => !d.pending)
  const pending = store.size - editable.length
  const current = editable.length || open ? currentEntities() : null
  const scope = current ? store.saveScope(current) : null
  const outside = scope?.held.filter(row => row.cause === "page").length
  const review = useRef<HTMLButtonElement>(null)
  useSheetSave(sheet, review, !unsupported, open || saving)

  const close = () => {
    if (saving) return
    setOpen(false)
    setResult(null)
  }

  const showReport = (rows: SaveOutcome[], previous?: SaveOutcome[]) => {
    const { outcomes, complete } = orderReport(rows, previous)
    setResult({ kind: "report", outcomes, version: store.getVersion() })
    setOpen(!complete)
  }

  // 새로 편집한 뒤 되돌려도 이전 저장 완료 안내가 다시 나타나지 않게 한다.
  const confirmed = !open && result?.kind === "report" && result.version === version
    ? { done: result.outcomes.length, issues: [], details: () => setOpen(true), close }
    : null

  const check = async () => {
    if (!pending || busy.current || unsupported) return
    busy.current = true
    try {
      const outcomes = await recheckDrafts(store, {
        reload: () => grid.reloadAndWait(), current: () => grid.orderEntities(), onPhase: setPhase,
      })
      showReport(outcomes, open && result?.kind === "report" ? result.outcomes : undefined)
    } finally {
      grid.finishEdit()
      busy.current = false
      setPhase(null)
    }
  }

  const save = async (reviewed: ReadonlySet<string>) => {
    if (busy.current || !reviewed.size || version !== store.getVersion() || store.errors(currentEntities()).length) return
    busy.current = true
    setResult(null)
    try {
      const report = await saveDrafts(store, {
        reload: () => grid.reloadAndWait(),
        current: () => grid.orderEntities(),
        send: (rows) => grid.saveOrderEdits(rows),
        onPhase: setPhase,
      }, reviewed)
      if (report.kind === "blocked") setResult({ kind: "blocked" })
      else showReport(report.outcomes)
    } catch (e) {
      setResult({ kind: "error", message: e instanceof Error ? e.message : String(e) })
    } finally {
      grid.finishEdit()
      busy.current = false
      setPhase(null)
    }
  }

  return (
    <>
      {(store.size > 0 || confirmed) && <SheetEditBar kind="주문" bottom={bottom} onSpace={onSpace} result={confirmed} actions={store.size ? {
        cells: store.cellCount(editable), items: editable.length, outside, reviewOnly: !scope?.eligible.length,
        busy: saving, blocked: !!unsupported, review,
        check: pending ? { count: pending, busy: saving && !open, reload: () => void check() } : undefined,
        revert: () => store.clear(), open: () => { setResult(null); setOpen(true) },
      } : undefined}>
        {unsupported && <p className="text-table text-danger-fg">{unsupported}</p>}
      </SheetEditBar>}
      {open && current && scope &&
        (result?.kind === "report" ? (
          <ResultDialog outcomes={result.outcomes} remaining={editable.length} pending={pending}
            checking={saving} unsupported={unsupported} onCheck={check} onClose={close} />
        ) : (
          <SaveDialog
            store={store}
            current={current}
            scope={scope}
            phase={phase}
            error={
              result?.kind === "error"
                ? result.message
                : result?.kind === "blocked"
                  ? "저장 직전 플토 값을 다시 보니 고칠 곳이 생겨 저장하지 않았습니다."
                  : null
            }
            onSave={save}
            onClose={close}
          />
        ))}
    </>
  )
}

const OUTCOME_STYLE: Record<SaveOutcome["status"], { label: string; icon: typeof CircleCheck; tone: ToneKey }> = {
  saved: { label: "저장 확인", icon: CircleCheck, tone: "success" },
  mismatch: { label: "반영 안 됨", icon: CircleX, tone: "danger" },
  unverified: { label: "확인 못 함", icon: CircleHelp, tone: "warning" },
  held: { label: "이번에 빠짐", icon: CircleMinus, tone: "muted" },
}
const OUTCOME_ORDER: SaveOutcome["status"][] = ["mismatch", "unverified", "held", "saved"]

/** 저장 결과: 주문별로 확인한 결과. 반영되지 않았거나 확인하지 못한 주문의 수정 내역은 남아 있다. */
function ResultDialog({ outcomes, remaining, pending, checking, unsupported, onCheck, onClose }: {
  outcomes: SaveOutcome[]
  remaining: number
  pending: number
  checking: boolean
  unsupported: string | null
  onCheck: () => void
  onClose: () => void
}) {
  const canCheck = pending > 0 && !unsupported
  const count = (s: SaveOutcome["status"]) => outcomes.filter((o) => o.status === s).length
  const sorted = [...outcomes].sort((a, b) => OUTCOME_ORDER.indexOf(a.status) - OUTCOME_ORDER.indexOf(b.status))
  return (
    <DialogFrame label="주문 정보 저장 결과" onClose={checking ? undefined : onClose} outside className="w-[600px]">
      <div className="flex max-h-[80vh] flex-col overflow-y-auto">
        <DialogTitle title="주문 정보 저장 결과" onClose={onClose} disabled={checking}>
          <p className="text-label text-muted-foreground">
            {outcomes.some(o => o.status !== "saved") ? "저장이 확인된 주문만 초안에서 뺐습니다." : "보낸 내용과 현재 주문 정보가 일치합니다."}
          </p>
          <p className="mt-2 flex flex-wrap gap-2">
            {OUTCOME_ORDER.filter((s) => count(s)).map((s) => (
              <Badge key={s} tone={OUTCOME_STYLE[s].tone} className="tabular-nums">{OUTCOME_STYLE[s].label} {formatCount(count(s))}건</Badge>
            ))}
          </p>
        </DialogTitle>
        <ReviewList>
          {sorted.map((o) => {
            const st = OUTCOME_STYLE[o.status]
            const Icon = st.icon
            return (
              <ReviewItem key={o.uniq} warning={o.status === "mismatch"}>
                <div className="flex items-center gap-2">
                  <Badge tone={st.tone}><Icon aria-hidden /> {st.label}</Badge>
                  <span className="font-medium">{o.title}</span>
                </div>
                {o.status === "mismatch" && (
                  <dl className="mt-2">
                    {o.fields.map((f) => (
                      <div key={f.key} className="grid grid-cols-[96px_1fr] gap-2 py-0">
                        <dt className="text-label text-muted-foreground">{EDIT_FIELDS[f.key].label}</dt>
                        <dd className="min-w-0 text-label [overflow-wrap:anywhere]">
                          보낸 값 <b className="font-medium">{f.expected || "(비어 있음)"}</b> · 지금 플토 값{" "}
                          <b className="font-medium text-danger-fg">{f.actual || "(비어 있음)"}</b>
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {(o.status === "unverified" || o.status === "held") && <p className="mt-1 text-label text-muted-foreground">{o.reason}</p>}
              </ReviewItem>
            )
          })}
        </ReviewList>
        <DialogFooter>
          {pending > 0 ? <span className="mr-auto min-w-0 flex-1 text-label text-muted-foreground">
            {unsupported || (checking ? "주문을 다시 불러오는 중…" : `미확인 ${formatCount(pending)}건의 반영 여부만 조회합니다.`)}
          </span> : remaining > 0 && <span className="mr-auto text-label text-muted-foreground">초안에 남은 주문 {formatCount(remaining)}건을 검토하세요.</span>}
          <Button {...(!canCheck && confirmFocus)} variant={canCheck ? "outline" : "default"} disabled={checking} onClick={onClose}>닫기</Button>
          {canCheck && <Button loading={checking} onClick={onCheck}>저장 결과 확인</Button>}
        </DialogFooter>
      </div>
    </DialogFrame>
  )
}

function SaveDialog({
  store,
  current,
  scope,
  phase,
  error,
  onSave,
  onClose,
}: {
  store: EditStore
  current: Map<string, Record<string, unknown>>
  scope: ReturnType<EditStore["saveScope"]>
  phase: SavePhase | null
  error: string | null
  onSave: (reviewed: ReadonlySet<string>) => void
  onClose: () => void
}) {
  const drafts = store.list().filter(d => !d.pending)
  const errors = store.errors(current)
  const saving = phase !== null
  const { held, eligible } = scope
  const groups = orderReview(drafts, errors, held)
  const saveBlocked = errors.length > 0 || !eligible.length
  const onlyHeld = !saving && !eligible.length

  return (
    <DialogFrame label="주문 정보 저장" onClose={saving ? undefined : onClose} outside className="w-[600px]">
      <div className="flex max-h-[80vh] flex-col overflow-y-auto">
        <DialogTitle title="주문 정보 저장" onClose={onClose} disabled={saving}>
          <p className="text-label text-muted-foreground">
            수정 {formatCount(drafts.length)}건 · {formatCount(store.cellCount(drafts))}칸
            {held.length > 0 && <span className="ml-2 text-warning-fg">이번 저장 제외 {formatCount(held.length)}건</span>}
          </p>
        </DialogTitle>
        <ReviewList>
          {groups.map(({ scope, uniq, parts, titles, warning, excluded }) => {
            const bundle = scope === "bundle"
            return <ReviewItem key={scope + uniq} warning={warning}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{bundle ? `합포장 ${formatCount(titles.length)}건 · 수령 정보` : titles[0]}</span>
                {excluded && <span className="text-label text-warning-fg">{excluded}</span>}
                <Button variant="ghost" size="xs" className="ml-auto text-muted-foreground" disabled={saving}
                  onClick={() => {
                    store.revert(uniq, scope)
                    if (!store.list().some(d => !d.pending)) onClose()
                  }}>
                  <Undo2 /> {bundle ? "수령 정보 되돌리기" : "되돌리기"}
                </Button>
              </div>
              {parts.map(({ title, blocked, fields }, index) => (
                <div key={index}>
                  {bundle && <p className="text-label text-muted-foreground">{parts.length === 1 ? titles.join(" · ") : title}</p>}
                  {blocked && <p className="text-label text-danger-fg">{blocked}</p>}
                  <dl>
                    {fields.map(({ key, before, after, error }) => <ChangeRow key={key} label={EDIT_FIELDS[key].label}
                      before={before || "(비어 있음)"} after={after || "(비어 있음)"} error={error} />)}
                  </dl>
                </div>
              ))}
            </ReviewItem>
          })}
        </ReviewList>
        <DialogFooter notice={errors.length > 0 ? <Alert variant="destructive"><AlertTitle>고칠 곳 {formatCount(errors.length)}개가 있어 저장할 수 없습니다</AlertTitle></Alert>
          : !phase && error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}>
          <p role="status" className="mr-auto min-w-0 text-label text-muted-foreground">{phase ? PHASE_TEXT[phase]
            : !errors.length && !error ? holdHint(held) : ""}</p>
          {onlyHeld ? <Button {...confirmFocus} onClick={onClose}>표로 돌아가기</Button> : <>
            <Button {...(saveBlocked && !saving && confirmFocus)} variant="outline" disabled={saving} onClick={onClose}>
              취소
            </Button>
            <Button {...(!saveBlocked && !saving && confirmFocus)} loading={saving} disabled={saveBlocked}
              onClick={() => onSave(new Set(eligible.map(draft => draft.uniq)))}>
              주문 {formatCount(eligible.length)}건 저장
            </Button>
          </>}
        </DialogFooter>
      </div>
    </DialogFrame>
  )
}
