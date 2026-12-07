/*
 * 우측 상세 패널. 표에서 마지막으로 누른(클릭·체크·우클릭) 주문의 처리용 정보와 메모를 보인다.
 *
 * - 화면 오른쪽에 고정하고, ERP 본문 영역에 패널 폭만큼 오른쪽 여백을 줘서 화면을 옆으로 민다(전역 스타일은 main.tsx).
 * - 값은 표와 같은 셀 렌더러로 그린다. 표에서 숨긴 열(배송처, 연락처, 발송예정일…)도 ERP 템플릿·cellFilter로 보인다.
 * - 메모는 ERP 메모 서비스에서 읽기만 한다.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { Check, Copy, ExternalLink, Loader2, Lock, MessageSquareText, PanelRightClose, PanelRightOpen, Pencil, RefreshCw, Send } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ErpGrid, ErpMemo, ErpRow } from "@/bridge/erp-grid"
import { cleanText, htmlToText, parseTemplate, textOf } from "@/bridge/template"
import { CellContent } from "./Cell"
import { COLUMN_EDITS, editBlockReason, type EditStore } from "@/bridge/order-edit"
import { CellEditor, applyEdit, editedText, makeEditRequest, type EditRequest } from "./CellEditor"

export const PANEL_MIN = 320
export const PANEL_MAX = 720
const COLLAPSED_W = 0

interface Field {
  key: string
  /** 비면 줄을 숨긴다. */
  optional?: boolean
  /** 제목을 ERP 열 이름 대신 쓴다. */
  label?: string
  copy?: boolean
}

interface Section {
  title: string
  fields: Field[]
}

const SECTIONS: Section[] = [
  {
    title: "상품",
    fields: [
      { key: "shop_sale_name" },
      { key: "shop_opt_name", optional: true },
      { key: "shop_add_opt_name", optional: true },
      { key: "sale_cnt" },
      { key: "prod_name,attri", label: "SKU", optional: true },
      { key: "sku_cd", optional: true },
      { key: "gift_name", optional: true },
      { key: "ord_bundle_gift_terms_prod", optional: true },
    ],
  },
  {
    title: "수령자",
    fields: [
      { key: "to_name" },
      { key: "to_htel", label: "휴대폰" },
      { key: "to_tel", label: "전화", optional: true },
      { key: "to_addr1", label: "주소" },
      { key: "ship_msg", optional: true },
    ],
  },
  {
    title: "주문자",
    fields: [
      { key: "order_name" },
      { key: "order_htel", label: "휴대폰", optional: true },
      { key: "order_tel", label: "전화", optional: true },
    ],
  },
  {
    title: "금액",
    fields: [{ key: "sales" }, { key: "pay_amt" }, { key: "discount_amt", optional: true }, { key: "ship_cost", optional: true }],
  },
  {
    title: "배송",
    fields: [
      { key: "ship_method" },
      { key: "carr_name", label: "택배사", optional: true },
      { key: "invoice_no", label: "송장번호", optional: true, copy: true },
      { key: "ship_plan_date", optional: true },
      { key: "ship_hope_time", optional: true },
      { key: "depot_name", optional: true },
    ],
  },
  {
    title: "일시",
    fields: [{ key: "ord_time", optional: true }, { key: "pay_time", optional: true }, { key: "wdate" }, { key: "ord_status_mdate" }],
  },
]

const SUMMARY: Field[] = [
  { key: "shop_name" },
  { key: "shop_ord_no", copy: true },
  { key: "bundle_no", copy: true },
]

const BADGES = ["ord_status", "ship_unable_reason", "map_yn"]

function readPref(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

/** 값이 비었는지: 템플릿이 있으면 그 글자, 없으면 cellFilter를 적용한 값. 주소 템플릿에 우편번호가 들어 있어 우편번호 줄은 따로 두지 않는다. */
function isEmpty(grid: ErpGrid, row: ErpRow, key: string): boolean {
  const tpl = grid.cellTemplate(row, key)
  const text = tpl !== null ? textOf(parseTemplate(tpl)) : grid.plainValue(row, grid.fieldColumn(key))
  const s = cleanText(text).trim()
  // 할인금액·배송비처럼 0이면 볼 게 없는 값도 비운 것으로 본다.
  return s === "" || s === "-" || /^0+(\.0+)?$/.test(s.replace(/,/g, ""))
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      className="size-5 shrink-0 text-subtle-foreground hover:text-foreground"
      title="복사"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true)
          window.setTimeout(() => setDone(false), 1200)
        })
      }}
    >
      {done ? <Check className="text-success-fg" /> : <Copy />}
    </Button>
  )
}

interface EditCtx {
  store: EditStore
  unsupported: string | null
  open: (row: ErpRow, keys: string, el: Element) => void
}

function FieldRow({ grid, row, field, edit }: { grid: ErpGrid; row: ErpRow; field: Field; edit?: EditCtx }) {
  const keys = edit ? COLUMN_EDITS[field.key] : undefined
  const uniq = String(row.entity.uniq)
  const dirty = !!keys && keys.some((k) => edit!.store.changed(uniq, k))
  // 고칠 수 있는 항목은 비어 있어도 보인다(채워 넣을 수 있게).
  if (field.optional && !keys && isEmpty(grid, row, field.key)) return null
  const col = grid.fieldColumn(field.key)
  const block = keys ? (edit!.unsupported ?? editBlockReason(row.entity)) : null
  return (
    <div
      className={cn(
        "group/field -mx-2 grid grid-cols-[84px_1fr] items-start gap-x-2 rounded px-2 py-[3px]",
        keys && !block && "hover:bg-muted/60",
        dirty && "bg-edited shadow-[inset_2px_0_0_var(--color-warning)] hover:bg-warning-bg-hover",
      )}
      onDoubleClick={(e) => keys && !block && edit!.open(row, field.key, e.currentTarget)}
    >
      <dt className="pt-px text-label text-muted-foreground">{field.label ?? col.title}</dt>
      <dd className="flex min-w-0 items-start gap-1 break-words [overflow-wrap:anywhere]">
        <span className="min-w-0 flex-1">
          {dirty ? (
            <span className="text-edited-foreground" title={`원래: ${keys!.map((k) => edit!.store.original(row.entity, k)).filter(Boolean).join(" ") || "(비어 있음)"}`}>
              {editedText(edit!.store, row.entity, field.key) || "(비어 있음)"}
            </span>
          ) : keys && keys.every((k) => !edit!.store.value(row.entity, k).trim()) ? (
            <span className="text-subtle-foreground">-</span>
          ) : (
            <CellContent grid={grid} row={row} col={col} />
          )}
        </span>
        {field.copy && <CopyButton text={cleanText(grid.plainValue(row, col)).trim()} />}
        {keys &&
          (block ? (
            <span className="hidden shrink-0 pt-0.5 text-subtle-foreground group-hover/field:inline-flex" title={block}>
              <Lock className="size-3.5" />
            </span>
          ) : (
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-5 shrink-0 text-subtle-foreground opacity-0 group-hover/field:opacity-100 hover:text-info-fg focus-visible:opacity-100"
              title="고치기 (더블클릭)"
              onClick={(e) => edit!.open(row, field.key, e.currentTarget.closest(".group\\/field")!)}
            >
              <Pencil />
            </Button>
          ))}
      </dd>
    </div>
  )
}

function SectionBlock({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="border-t px-4 py-3">
      <div className="mb-1.5 flex items-center gap-2">
        <h3 className="text-label font-semibold text-muted-foreground">{title}</h3>
        {aside && <div className="ml-auto flex items-center gap-1">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

type MemoState = { status: "idle" } | { status: "loading" } | { status: "error"; message: string } | { status: "done"; memos: ErpMemo[] }

function Memos({ grid, row }: { grid: ErpGrid; row: ErpRow }) {
  const uniq = row.entity.uniq
  // 메모가 추가·완료되면 ERP가 행을 다시 불러오며 memo_yn·memo_complete_yn이 바뀐다. 그때 다시 읽는다.
  const sig = `${String(uniq)}:${String(row.entity.memo_yn)}:${String(row.entity.memo_complete_yn)}`
  const [state, setState] = useState<MemoState>({ status: "idle" })
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (uniq == null) return
    let alive = true
    setState({ status: "loading" })
    grid
      .loadMemos(uniq)
      .then((memos) => alive && setState({ status: "done", memos: [...memos].sort((a, b) => b.created.localeCompare(a.created)) }))
      .catch((e: unknown) => alive && setState({ status: "error", message: e instanceof Error ? e.message : String(e) }))
    return () => {
      alive = false
    }
  }, [grid, sig, nonce]) // eslint-disable-line react-hooks/exhaustive-deps

  // 새 화면 틀에서는 ERP 왼쪽 검색바(메모 탭 포함)를 숨기므로 버튼을 뺀다.
  const memoTab = isShell() ? null : grid.findAction(row, /leftTabAction\(\s*2\s*\)/)
  const [draft, setDraft] = useState("")
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState<string | null>(null)
  const post = async () => {
    if (!draft.trim() || posting) return
    setPosting(true)
    setPostError(null)
    try {
      await grid.addMemo(uniq, draft)
      setDraft("")
      setNonce((n) => n + 1)
    } catch (e) {
      setPostError(e instanceof Error ? e.message : String(e))
    } finally {
      setPosting(false)
    }
  }
  const open = state.status === "done" ? state.memos.filter((m) => m.status !== "완료").length : 0

  return (
    <SectionBlock
      title={state.status === "done" ? `메모 ${state.memos.length}${open ? ` · 미완료 ${open}` : ""}` : "메모"}
      aside={
        <>
          <Button variant="ghost" size="icon-xs" className="text-muted-foreground" title="다시 불러오기" onClick={() => setNonce((n) => n + 1)}>
            <RefreshCw className={cn(state.status === "loading" && "animate-spin")} />
          </Button>
          {memoTab && (
            <Button
              variant="outline"
              size="xs"
              className="h-6 px-2 text-label shadow-none"
              title="왼쪽 메모 탭에서 쓰기·완료 처리"
              onClick={(e) => grid.run(memoTab, row, e.nativeEvent)}
            >
              <MessageSquareText /> 메모 탭
            </Button>
          )}
        </>
      }
    >
      <form
        className="mb-2.5"
        onSubmit={(e) => {
          e.preventDefault()
          void post()
        }}
      >
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
              e.preventDefault()
              void post()
            }
          }}
          rows={draft.includes("\n") ? 4 : 2}
          placeholder="새 메모 (Ctrl+Enter로 등록)"
          disabled={posting}
          className="block w-full resize-y rounded-md border bg-background px-2.5 py-1.5 text-table outline-none placeholder:text-subtle-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 disabled:opacity-60"
        />
        <div className="mt-1.5 flex items-center gap-2">
          {postError ? <span className="text-caption text-destructive">{postError}</span> : <span className="text-caption text-muted-foreground">등록하면 이 주문의 메모가 「미완료」가 됩니다.</span>}
          <Button type="submit" size="xs" className="ml-auto h-7 px-3" disabled={!draft.trim() || posting}>
            {posting ? <Loader2 className="animate-spin" /> : <Send />} 등록
          </Button>
        </div>
      </form>
      {state.status === "loading" && (
        <div className="flex items-center gap-1.5 py-2 text-label text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" /> 불러오는 중
        </div>
      )}
      {state.status === "error" && <div className="py-2 text-label text-destructive">메모를 불러오지 못했습니다 ({state.message})</div>}
      {state.status === "done" && state.memos.length === 0 && <div className="py-2 text-label text-muted-foreground">메모가 없습니다.</div>}
      {state.status === "done" && state.memos.length > 0 && (
        <ol className="flex flex-col gap-2">
          {state.memos.map((m) => {
            const done = m.status === "완료"
            return (
              <li key={m.no} className={cn("rounded-md border px-2.5 py-2", done ? "bg-muted/60" : "border-warning-line bg-warning-bg/60")}>
                <div className="mb-1 flex items-center gap-1.5 text-caption text-muted-foreground">
                  <span className="font-medium text-foreground">{m.author || "알 수 없음"}</span>
                  <span className="tabular-nums">{m.created.slice(0, 16)}</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "ml-auto h-[18px] rounded px-1.5 text-caption font-medium",
                      done ? "border-border bg-background text-muted-foreground" : "border-warning-line bg-background text-warning-fg",
                    )}
                  >
                    {m.status || "등록"}
                  </Badge>
                </div>
                <p className={cn("text-table whitespace-pre-wrap [overflow-wrap:anywhere]", done && "text-muted-foreground")}>{htmlToText(m.content)}</p>
              </li>
            )
          })}
        </ol>
      )}
    </SectionBlock>
  )
}

const isShell = () => document.documentElement.getAttribute("data-pa-ux-shell") === "on"

function usePanelTop(grid: ErpGrid) {
  // 원래 틀: 상단 탭 줄(#navbar-main) 아래부터. 새 화면 틀: 표 카드(.a-content-tabs-box) 윗변에 맞춘다.
  const measure = () => {
    if (isShell()) {
      const card = grid.gridEl.closest(".a-content-tabs-box")
      const t = card?.getBoundingClientRect().top
      return t != null && t > 0 ? Math.round(t) : 226
    }
    const nav = document.getElementById("navbar-main")
    const b = nav?.getBoundingClientRect().bottom
    return b && b > 0 ? Math.round(b) : 133
  }
  const [top, setTop] = useState(measure)
  const version = useSyncExternalStore(grid.subscribe, grid.getVersion)
  useEffect(() => {
    const on = () => setTop(measure())
    on()
    window.addEventListener("resize", on)
    window.addEventListener("scroll", on, true)
    // 머리말이 늦게 들어오거나 접히면 표 위치가 바뀐다. 가볍게 따라간다.
    const t = window.setInterval(on, 400)
    return () => {
      window.removeEventListener("resize", on)
      window.removeEventListener("scroll", on, true)
      window.clearInterval(t)
    }
  }, [version])
  return top
}

export function DetailPanel({
  grid,
  store,
  uniq,
  fallback,
}: {
  grid: ErpGrid
  store: EditStore
  uniq: string | null
  fallback: ErpRow | null
}) {
  useSyncExternalStore(store.subscribe, store.getVersion)
  const [editing, setEditing] = useState<{ req: EditRequest; row: ErpRow } | null>(null)
  const editCtx: EditCtx = {
    store,
    unsupported: grid.orderEditUnsupported(),
    open: (r, key, el) => {
      const keys = COLUMN_EDITS[key]
      if (!keys) return
      setEditing({ req: makeEditRequest(store, grid.snapshot().rows.map((x) => x.entity), r.entity, keys, el), row: r })
    },
  }
  // ERP digest마다 다시 그려 최신 행 값을 보인다.
  useSyncExternalStore(grid.subscribe, grid.getVersion)
  const top = usePanelTop(grid)
  const shell = isShell()
  const [open, setOpen] = useState(() => readPref("pa-ux:panel-open", "1") === "1")
  const [width, setWidth] = useState(() => Math.min(PANEL_MAX, Math.max(PANEL_MIN, Number(readPref("pa-ux:panel-w", "380")) || 380)))
  const [resizing, setResizing] = useState(false)
  const widthRef = useRef(width)
  widthRef.current = width

  // ERP 화면을 미는 전역 스타일(main.tsx)이 읽는 값.
  useEffect(() => {
    const html = document.documentElement
    html.setAttribute("data-pa-ux-panel", open ? "open" : "closed")
    html.style.setProperty("--pa-ux-panel-w", `${open ? width : COLLAPSED_W}px`)
    try {
      localStorage.setItem("pa-ux:panel-open", open ? "1" : "0")
      localStorage.setItem("pa-ux:panel-w", String(width))
    } catch {
      /* 저장 못 해도 동작에는 지장 없음 */
    }
  }, [open, width])
  useEffect(
    () => () => {
      document.documentElement.removeAttribute("data-pa-ux-panel")
      document.documentElement.style.removeProperty("--pa-ux-panel-w")
    },
    [],
  )
  // 폭이 바뀌면 ERP가 창 크기 기준으로 다시 계산하도록 resize를 한 번 보낸다(표 높이·툴바 줄바꿈).
  useEffect(() => {
    if (resizing) return
    const t = window.setTimeout(() => window.dispatchEvent(new Event("resize")), 50)
    return () => window.clearTimeout(t)
  }, [open, width, resizing])

  const rows = grid.snapshot().rows
  const fresh = uniq != null ? rows.find((r) => String(r.entity.uniq) === uniq) : undefined
  const row = fresh ?? fallback
  // 페이지를 넘기거나 다시 검색해 이 주문이 표에 없으면, 마지막으로 본 값을 그대로 두고 표시만 한다.
  const stale = !!row && !fresh

  const onResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const startX = e.clientX
    const startW = widthRef.current
    setResizing(true)
    const move = (ev: PointerEvent) => setWidth(Math.min(PANEL_MAX, Math.max(PANEL_MIN, Math.round(startW - (ev.clientX - startX)))))
    const end = () => {
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", end)
      el.removeEventListener("pointercancel", end)
      setResizing(false)
    }
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", end)
    el.addEventListener("pointercancel", end)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{ top: top + 8 }}
        className="fixed right-0 flex cursor-pointer flex-col items-center gap-1 rounded-l-md border border-r-0 bg-background px-1.5 py-2 text-label text-muted-foreground shadow-sm hover:bg-muted/60"
        title="주문 상세 열기"
      >
        <PanelRightOpen className="size-4" />
        <span className="[writing-mode:vertical-rl]">주문 상세</span>
      </button>
    )
  }

  const detail = row ? grid.findAction(row, /showDetail\(/) : null

  return (
    <aside
      style={{ top, width }}
      className={cn(
        "fixed flex flex-col bg-background",
        shell ? "right-5 bottom-3 overflow-hidden rounded-lg border" : "right-0 bottom-0 border-l shadow-[-4px_0_12px_-8px_rgb(0_0_0/0.25)]",
      )}
      aria-label="주문 상세"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="패널 폭 (←/→)"
        aria-valuenow={width}
        aria-valuemin={PANEL_MIN}
        aria-valuemax={PANEL_MAX}
        tabIndex={0}
        onPointerDown={onResizeStart}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
          e.preventDefault()
          const step = (e.shiftKey ? 50 : 10) * (e.key === "ArrowLeft" ? 1 : -1)
          setWidth((w) => Math.min(PANEL_MAX, Math.max(PANEL_MIN, w + step)))
        }}
        className={cn(
          "absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize touch-none outline-none",
          "hover:bg-brand/30 focus-visible:bg-brand/30",
          resizing && "bg-brand/40",
        )}
      />

      <header className="flex h-10 shrink-0 items-center gap-2 border-b px-3">
        <span className="font-semibold">주문 상세</span>
        {stale && (
          <Badge variant="outline" className="h-5 rounded border-warning-line bg-warning-bg px-1.5 text-caption text-warning-fg">
            이 페이지에 없음
          </Badge>
        )}
        <div className="ml-auto flex items-center gap-1">
          {row && detail && (
            <Button variant="outline" size="xs" className="h-7 px-2.5" onClick={(e) => grid.run(detail, row, e.nativeEvent)}>
              <ExternalLink /> ERP 상세
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" className="size-7 text-muted-foreground" title="패널 접기" onClick={() => setOpen(false)}>
            <PanelRightClose />
          </Button>
        </div>
      </header>

      {!row ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 text-center text-muted-foreground">
          <p>표에서 주문을 누르면</p>
          <p>처리에 필요한 정보와 메모가 여기에 나옵니다.</p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="px-4 pt-3 pb-3">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              {BADGES.map((k) =>
                isEmpty(grid, row, k) ? null : (
                  <span key={k} className="inline-flex items-center gap-1 text-label" title={grid.fieldColumn(k).title}>
                    <CellContent grid={grid} row={row} col={grid.fieldColumn(k)} />
                  </span>
                ),
              )}
            </div>
            <dl>
              {SUMMARY.map((f) => (
                <FieldRow key={f.key} grid={grid} row={row} field={f} edit={editCtx} />
              ))}
            </dl>
          </div>
          {SECTIONS.map((s) => (
            <SectionBlock key={s.title} title={s.title}>
              <dl>
                {s.fields.map((f) => (
                  <FieldRow key={f.key} grid={grid} row={row} field={f} edit={editCtx} />
                ))}
              </dl>
            </SectionBlock>
          ))}
          <Memos key={String(row.entity.uniq)} grid={grid} row={row} />
          <div className="h-16" />
        </div>
      )}
      {editing && (
        <CellEditor
          req={editing.req}
          onCancel={() => setEditing(null)}
          onApply={(values) => {
            applyEdit(store, grid.snapshot().rows.map((x) => x.entity), editing.row.entity, values)
            setEditing(null)
          }}
        />
      )}
    </aside>
  )
}
