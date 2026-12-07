import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react"
import { flexRender, getCoreRowModel, useReactTable, type Column, type ColumnDef, type Header } from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ChevronsUpDown, Loader2, Lock, Pencil } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import type { ErpColumn, ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu"
import { CellContent } from "./Cell"
import { RowContextMenuContent, type RowMenuState } from "./RowContextMenu"
import { COLUMN_EDITS, editBlockReason, type EditStore } from "@/bridge/order-edit"
import { CellEditor, applyEdit, editedText, makeEditRequest, type EditRequest } from "./CellEditor"
import { EditBar } from "./EditBar"

const ROW_H = 34
const SELECT_ID = "__select"

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    erp?: ErpColumn
  }
}

function pinStyle(column: Column<ErpRow>): CSSProperties {
  const w = column.getSize()
  const base: CSSProperties = { width: w, minWidth: w, maxWidth: w }
  if (!column.getIsPinned()) return base
  return { ...base, position: "sticky", left: column.getStart("left") }
}

interface HeaderCtx {
  grid: ErpGrid
  allSelected: boolean
  someSelected: boolean
  /** 고정되지 않은(옮길 수 있는 영역의) 열 순서 */
  centerKeys: string[]
  dragKey: string | null
  dropHint: { key: string; side: "before" | "after" } | null
  setDragKey: (k: string | null) => void
  setDropHint: (h: { key: string; side: "before" | "after" } | null) => void
  setWidth: (key: string, w: number) => void
  clearWidth: (key: string) => void
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

function HeaderCell({ header: h, ctx }: { header: Header<ErpRow, unknown>; ctx: HeaderCtx }) {
  const erp = h.column.columnDef.meta?.erp
  const isSelect = h.column.id === SELECT_ID
  const pinned = !!h.column.getIsPinned()
  const lastPinned = pinned && h.column.getIsLastColumn("left")
  const [resizing, setResizing] = useState(false)
  // 폭 조절 중에는 머리칸 끌기(순서 이동)가 시작되지 않게 막는다. 상태 갱신을 기다리지 않도록 ref로 둔다.
  const resizingRef = useRef(false)
  const { grid, dragKey, dropHint } = ctx
  const isDragging = !!erp && dragKey === erp.key
  const hint = erp && dropHint?.key === erp.key ? dropHint.side : null
  const canDrop = !!erp && !pinned && !!dragKey && dragKey !== erp.key

  // ---- 폭 조절: 오른쪽 경계를 끈다. 끄는 동안은 화면에만, 손을 떼면 ERP에 저장한다.
  const onResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!erp) return
    e.preventDefault()
    e.stopPropagation()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const startX = e.clientX
    const startW = h.column.getSize()
    let w = startW
    resizingRef.current = true
    setResizing(true)
    const move = (ev: PointerEvent) => {
      w = clamp(Math.round(startW + ev.clientX - startX), erp.minWidth, erp.maxWidth)
      ctx.setWidth(erp.key, w)
    }
    const end = () => {
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", end)
      el.removeEventListener("pointercancel", end)
      resizingRef.current = false
      setResizing(false)
      if (w !== startW) grid.resizeColumn(erp.key, w)
      // ERP 값이 반영되면 effect가 지운다. 반영되지 않았을 때를 위한 안전장치.
      window.setTimeout(() => ctx.clearWidth(erp.key), 1000)
    }
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", end)
    el.addEventListener("pointercancel", end)
  }

  const onResizeKey = (e: React.KeyboardEvent) => {
    if (!erp || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return
    e.preventDefault()
    const step = (e.shiftKey ? 50 : 10) * (e.key === "ArrowLeft" ? -1 : 1)
    grid.resizeColumn(erp.key, h.column.getSize() + step)
  }

  // ---- 순서 이동: 머리칸을 끌어 다른 머리칸의 앞·뒤에 놓는다. Alt+←/→로도 옮긴다.
  const onHeaderKey = (e: React.KeyboardEvent) => {
    if (!erp?.movable || !e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return
    e.preventDefault()
    const i = ctx.centerKeys.indexOf(erp.key)
    const j = e.key === "ArrowLeft" ? i - 1 : i + 1
    if (i < 0 || j < 0 || j >= ctx.centerKeys.length) return
    grid.moveColumn(erp.key, ctx.centerKeys[j], e.key === "ArrowLeft" ? "before" : "after")
  }

  const label = flexRender(h.column.columnDef.header, h.getContext())

  return (
    <TableHead
      style={pinStyle(h.column)}
      draggable={!!erp?.movable && !resizing}
      onDragStart={(e) => {
        if (!erp?.movable || resizingRef.current) {
          e.preventDefault()
          return
        }
        e.dataTransfer.effectAllowed = "move"
        e.dataTransfer.setData("text/plain", erp.key)
        ctx.setDragKey(erp.key)
      }}
      onDragEnd={() => {
        ctx.setDragKey(null)
        ctx.setDropHint(null)
      }}
      onDragOver={(e) => {
        if (!canDrop) return
        e.preventDefault()
        e.dataTransfer.dropEffect = "move"
        const r = e.currentTarget.getBoundingClientRect()
        const side = e.clientX < r.left + r.width / 2 ? "before" : "after"
        if (dropHint?.key !== erp!.key || dropHint.side !== side) ctx.setDropHint({ key: erp!.key, side })
      }}
      onDrop={(e) => {
        if (!canDrop || !hint) return
        e.preventDefault()
        grid.moveColumn(dragKey!, erp!.key, hint)
        ctx.setDragKey(null)
        ctx.setDropHint(null)
      }}
      className={cn(
        "group/head sticky top-0 z-20 h-9 border-b bg-neutral-50 px-2 text-xs font-semibold text-neutral-700 select-none",
        pinned && "z-30",
        erp?.movable && "cursor-grab active:cursor-grabbing",
        lastPinned && "shadow-[inset_-1px_0_0_var(--color-border)]",
        isDragging && "opacity-40",
        hint === "before" && "shadow-[inset_3px_0_0_var(--color-blue-600)]",
        hint === "after" && "shadow-[inset_-3px_0_0_var(--color-blue-600)]",
        erp?.align === "center" && "text-center",
        erp?.align === "right" && "text-right",
      )}
    >
      {isSelect ? (
        <Checkbox
          aria-label="이 페이지 전체 선택"
          checked={ctx.allSelected ? true : ctx.someSelected ? "indeterminate" : false}
          onCheckedChange={() => grid.setAllSelected(!ctx.allSelected)}
        />
      ) : erp?.sortable ? (
        <button
          type="button"
          className={cn(
            "inline-flex max-w-full cursor-pointer items-center gap-1 rounded-sm hover:text-foreground",
            erp.align === "right" && "flex-row-reverse",
          )}
          onClick={() => grid.sort(erp.key)}
          onKeyDown={onHeaderKey}
          title={erp.movable ? `${erp.title} · 눌러서 정렬, 끌어서 순서 변경(Alt+←/→)` : `${erp.title} · 눌러서 정렬`}
        >
          <span className="truncate">{label}</span>
          {COLUMN_EDITS[erp.key] && <Pencil className="size-3 shrink-0 text-neutral-400" aria-label="수정 가능" />}
          {erp.sort === "asc" ? (
            <ArrowUp className="size-3.5 shrink-0 text-blue-700" />
          ) : erp.sort === "desc" ? (
            <ArrowDown className="size-3.5 shrink-0 text-blue-700" />
          ) : (
            <ChevronsUpDown className="size-3 shrink-0 opacity-40" />
          )}
        </button>
      ) : (
        <span className="flex items-center gap-1 truncate" tabIndex={erp?.movable ? 0 : undefined} onKeyDown={onHeaderKey}>
          <span className="truncate">{label}</span>
          {erp && COLUMN_EDITS[erp.key] && <Pencil className="size-3 shrink-0 text-neutral-400" aria-label="수정 가능" />}
        </span>
      )}

      {erp?.resizable && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={`${erp.title} 열 폭 (←/→, Shift로 크게)`}
          aria-valuenow={h.column.getSize()}
          aria-valuemin={erp.minWidth}
          aria-valuemax={erp.maxWidth}
          tabIndex={0}
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={onResizeStart}
          onKeyDown={onResizeKey}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute top-0 right-0 z-10 h-full w-2 cursor-col-resize touch-none outline-none",
            "after:absolute after:inset-y-1.5 after:right-0 after:w-px after:bg-neutral-300",
            "hover:after:w-0.5 hover:after:bg-blue-500 focus-visible:after:w-0.5 focus-visible:after:bg-blue-500",
            resizing && "after:inset-y-0 after:w-0.5 after:bg-blue-600",
          )}
        />
      )}
    </TableHead>
  )
}

/**
 * 고칠 수 있는 열의 칸. 고친 값이 있으면 노란 배경에 그 값을, 없으면 ERP 템플릿(children)을 보인다.
 * 마우스를 올리면 고칠 수 있는 주문은 연필, 고칠 수 없는 주문은 자물쇠(이유는 툴팁)가 나온다. 더블클릭으로도 연다.
 */
function EditableCell({
  store,
  row,
  colKey,
  unsupported,
  onEdit,
  children,
}: {
  store: EditStore
  row: ErpRow
  colKey: string
  unsupported: string | null
  onEdit: (el: Element) => void
  children: React.ReactNode
}) {
  const keys = COLUMN_EDITS[colKey]
  if (!keys) return <div className="truncate">{children}</div>
  const uniq = String(row.entity.uniq)
  const dirty = keys.some((k) => store.changed(uniq, k))
  const block = unsupported ?? editBlockReason(row.entity)
  const originals = dirty ? keys.map((k) => store.original(row.entity, k)).filter(Boolean).join(" ") : ""
  return (
    <div
      className={cn(
        "group/cell relative -mx-2 flex h-[34px] items-center px-2",
        dirty && "bg-amber-100/80 shadow-[inset_2px_0_0_var(--color-amber-500)]",
      )}
      title={dirty ? `원래: ${originals || "(비어 있음)"}` : undefined}
      onDoubleClick={(e) => {
        if (block) return
        e.stopPropagation()
        getSelection()?.removeAllRanges()
        onEdit(e.currentTarget)
      }}
    >
      <div className="min-w-0 flex-1 truncate">{dirty ? <span className="text-amber-950">{editedText(store, row.entity, colKey)}</span> : children}</div>
      {block ? (
        <span className="ml-1 hidden shrink-0 text-neutral-400 group-hover/cell:inline-flex" title={block}>
          <Lock className="size-3.5" />
        </span>
      ) : (
        <button
          type="button"
          aria-label="고치기"
          title="고치기 (더블클릭)"
          className="ml-1 hidden size-6 shrink-0 cursor-pointer items-center justify-center rounded border bg-white text-neutral-600 shadow-sm group-hover/cell:inline-flex hover:bg-neutral-50 hover:text-blue-700"
          onClick={(e) => {
            e.stopPropagation()
            onEdit(e.currentTarget.parentElement!)
          }}
        >
          <Pencil className="size-3.5" />
        </button>
      )}
    </div>
  )
}

export function OrderTable({
  grid,
  onShowOriginal,
  activeUniq = null,
  onActivate,
  store,
}: {
  grid: ErpGrid
  onShowOriginal: () => void
  /** 상세 패널에 보이는 주문(entity.uniq) */
  activeUniq?: string | null
  /** 행을 누르거나 체크·우클릭하면 그 주문을 상세 패널에 보인다. */
  onActivate?: (row: ErpRow) => void
  /** 표에서 고친 값(저장 전) */
  store: EditStore
}) {
  useSyncExternalStore(store.subscribe, store.getVersion)
  const version = useSyncExternalStore(grid.subscribe, grid.getVersion)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const snap = useMemo(() => grid.snapshot(), [grid, version])

  const allSelected = snap.rows.length > 0 && snap.rows.every((r) => r.isSelected)
  const someSelected = !allSelected && snap.rows.some((r) => r.isSelected)

  const colSig = snap.columns
    .map((c) => `${c.key}:${c.width}:${+c.pinned}:${c.sort ?? ""}:${c.title}:${+c.resizable}${+c.movable}`)
    .join("|")
  const columns = useMemo<ColumnDef<ErpRow>[]>(
    () => [
      { id: SELECT_ID, size: 36, header: () => null, cell: () => null },
      ...snap.columns.map<ColumnDef<ErpRow>>((c) => ({
        id: c.key,
        size: c.width,
        minSize: c.minWidth,
        maxSize: c.maxWidth,
        header: c.title,
        meta: { erp: c },
      })),
    ],
    // 열 구성이 바뀔 때만 다시 만든다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colSig],
  )
  const pinned = useMemo(() => [SELECT_ID, ...snap.columns.filter((c) => c.pinned).map((c) => c.key)], [colSig]) // eslint-disable-line react-hooks/exhaustive-deps

  // 끄는 동안의 폭. 손을 떼면 ERP에 저장하고, ERP 값이 같아지면 지운다.
  const [widthOverride, setWidthOverride] = useState<Record<string, number>>({})
  useEffect(() => {
    setWidthOverride((o) => {
      const next = { ...o }
      for (const c of snap.columns) if (next[c.key] === c.width) delete next[c.key]
      return Object.keys(next).length === Object.keys(o).length ? o : next
    })
  }, [colSig]) // eslint-disable-line react-hooks/exhaustive-deps

  const [dragKey, setDragKey] = useState<string | null>(null)
  const [dropHint, setDropHint] = useState<{ key: string; side: "before" | "after" } | null>(null)
  const centerKeys = useMemo(() => snap.columns.filter((c) => !c.pinned).map((c) => c.key), [colSig]) // eslint-disable-line react-hooks/exhaustive-deps

  const table = useReactTable({
    data: snap.rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (r) => r.uid,
    manualSorting: true,
    manualPagination: true,
    state: { columnPinning: { left: pinned }, columnSizing: widthOverride },
  })

  const headerCtx: HeaderCtx = {
    grid,
    allSelected,
    someSelected,
    centerKeys,
    dragKey,
    dropHint,
    setDragKey,
    setDropHint,
    setWidth: (key, w) => setWidthOverride((o) => ({ ...o, [key]: w })),
    clearWidth: (key) =>
      setWidthOverride((o) => {
        const { [key]: _, ...rest } = o
        return rest
      }),
  }

  const scrollRef = useRef<HTMLDivElement>(null)
  const rows = table.getRowModel().rows
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_H,
    overscan: 12,
  })
  const items = virtualizer.getVirtualItems()
  const padTop = items.length ? items[0].start : 0
  const padBottom = items.length ? virtualizer.getTotalSize() - items[items.length - 1].end : 0

  // 페이지가 바뀌면 맨 위로.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [snap.page, snap.pageSize])

  // ---- 우클릭 메뉴 ------------------------------------------------------
  // 행 우클릭 → ERP가 그 행을 선택에 더하고 메뉴를 만든다(ERP와 같은 동작). 행 밖 우클릭은 메뉴를 열지 않는다.
  const [menu, setMenu] = useState<RowMenuState | null>(null)
  const rowContextRef = useRef(false)

  const buildMenu = (erpRow: ErpRow): RowMenuState => {
    const entries = grid.prepareContextMenu(erpRow)
    const after = grid.snapshot()
    const el = scrollRef.current
    let offscreen = 0
    if (el) {
      const headH = el.querySelector("thead")?.getBoundingClientRect().height ?? 36
      const top = el.scrollTop
      const bottom = top + el.clientHeight - headH
      after.rows.forEach((r, i) => {
        if (!r.isSelected) return
        const y = i * ROW_H
        if (y < top || y + ROW_H > bottom) offscreen++
      })
    }
    return { row: erpRow, entries, selected: after.selectedCount, offscreen }
  }

  const onRowContextMenu = (erpRow: ErpRow) => {
    rowContextRef.current = true
    onActivate?.(erpRow)
    setMenu(buildMenu(erpRow))
  }

  const tableWidth = table.getTotalSize()

  // ---- 칸 편집 ----------------------------------------------------------
  const [editing, setEditing] = useState<{ req: EditRequest; row: ErpRow } | null>(null)
  const editUnsupported = useMemo(() => grid.orderEditUnsupported(), [grid])
  const entities = () => snap.rows.map((r) => r.entity)
  const openEditor = (erpRow: ErpRow, colKey: string, el: Element) => {
    const keys = COLUMN_EDITS[colKey]
    if (!keys || editUnsupported || editBlockReason(erpRow.entity)) return
    onActivate?.(erpRow)
    setEditing({ req: makeEditRequest(store, entities(), erpRow.entity, keys, el), row: erpRow })
  }
  const currentEntities = () => new Map(snap.rows.map((r) => [String(r.entity.uniq), r.entity]))

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-md border bg-background">
      {/* 위: 요약 */}
      <div className="flex h-10 shrink-0 items-center gap-3 border-b px-3">
        <span className="font-semibold">주문 {snap.totalItems.toLocaleString()}건</span>
        <span className="text-muted-foreground">이 페이지 {snap.rows.length.toLocaleString()}행</span>
        <span className={cn("text-muted-foreground", snap.selectedCount > 0 && "font-medium text-blue-700")}>
          선택 {snap.selectedCount.toLocaleString()}
        </span>
        {snap.loading && (
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" /> 불러오는 중
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Badge variant="outline" className="text-[11px] text-muted-foreground">
            새 표 PoC
          </Badge>
          <Button variant="outline" size="xs" className="h-7 px-2.5" onClick={onShowOriginal}>
            원래 표 보기
          </Button>
        </div>
      </div>

      <EditBar grid={grid} store={store} currentEntities={currentEntities} />

      {/* 가운데: 표 */}
      <ContextMenu modal={false} onOpenChange={(open) => !open && setMenu(null)}>
      <ContextMenuTrigger asChild>
      <div
        ref={scrollRef}
        className="relative min-h-0 flex-1 overflow-auto [&>[data-slot=table-container]]:overflow-visible"
        onContextMenu={(e) => {
          // 행에서 시작한 우클릭만 메뉴를 연다(preventDefault하면 Radix가 열지 않는다).
          if (!rowContextRef.current) e.preventDefault()
          rowContextRef.current = false
        }}
      >
        <Table className="table-fixed border-separate border-spacing-0 text-[13px]" style={{ width: tableWidth }}>
          <TableHeader className="[&_tr]:border-b-0">
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="hover:bg-transparent">
                {hg.headers.map((h) => (
                  <HeaderCell key={h.id} header={h} ctx={headerCtx} />
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {padTop > 0 && (
              <tr aria-hidden>
                <td style={{ height: padTop, padding: 0 }} colSpan={columns.length} />
              </tr>
            )}
            {items.map((vi) => {
              const row = rows[vi.index]
              const erpRow = row.original
              const selected = erpRow.isSelected
              const bundleEven = /bundle-even/.test(erpRow.entity._uiGridData?.uiGridClass ?? "")
              const active = activeUniq != null && String(erpRow.entity.uniq) === activeUniq
              return (
                <TableRow
                  key={row.id}
                  data-state={selected ? "selected" : undefined}
                  data-active={active || undefined}
                  className={cn(
                    "cursor-default border-b-0",
                    "[--row-bg:var(--color-white)] hover:[--row-bg:var(--color-neutral-100)]",
                    bundleEven && "[--row-bg:var(--color-neutral-50)]",
                    selected && "[--row-bg:var(--color-blue-50)] hover:[--row-bg:var(--color-blue-100)]",
                  )}
                  style={{ height: ROW_H }}
                  onClick={() => {
                    if (getSelection()?.toString()) return
                    onActivate?.(erpRow)
                    grid.toggleRow(erpRow)
                  }}
                  onContextMenu={() => onRowContextMenu(erpRow)}
                >
                  {row.getVisibleCells().map((cell) => {
                    const erp = cell.column.columnDef.meta?.erp
                    const isSelect = cell.column.id === SELECT_ID
                    const lastPinned = cell.column.getIsPinned() && cell.column.getIsLastColumn("left")
                    // 상세 패널에 보이는 행: 위아래 파란 선. 선택 막대·고정 경계선과 함께 그린다.
                    const shadows = [
                      isSelect && selected && "inset 3px 0 0 var(--color-blue-600)",
                      lastPinned && "inset -1px 0 0 var(--color-border)",
                      active && "inset 0 1px 0 var(--color-blue-500), inset 0 -1px 0 var(--color-blue-500)",
                    ].filter(Boolean)
                    return (
                      <TableCell
                        key={cell.id}
                        style={{ ...pinStyle(cell.column), boxShadow: shadows.length ? shadows.join(", ") : undefined }}
                        className={cn(
                          "h-[34px] overflow-hidden border-b bg-[var(--row-bg)] px-2 py-0",
                          cell.column.getIsPinned() && "z-10",
                          erp?.align === "center" && "text-center",
                          erp?.align === "right" && "text-right tabular-nums",
                        )}
                      >
                        {isSelect ? (
                          <Checkbox
                            aria-label="행 선택"
                            checked={selected}
                            onClick={(e) => e.stopPropagation()}
                            onCheckedChange={() => {
                              onActivate?.(erpRow)
                              grid.toggleRow(erpRow)
                            }}
                          />
                        ) : erp ? (
                          <EditableCell
                            store={store}
                            row={erpRow}
                            colKey={erp.key}
                            unsupported={editUnsupported}
                            onEdit={(el) => openEditor(erpRow, erp.key, el)}
                          >
                            <CellContent grid={grid} row={erpRow} col={erp} />
                          </EditableCell>
                        ) : null}
                      </TableCell>
                    )
                  })}
                </TableRow>
              )
            })}
            {padBottom > 0 && (
              <tr aria-hidden>
                <td style={{ height: padBottom, padding: 0 }} colSpan={columns.length} />
              </tr>
            )}
          </TableBody>
        </Table>
        {snap.rows.length === 0 && (
          <div className="absolute inset-x-0 top-24 text-center text-muted-foreground">
            {snap.loading ? "불러오는 중…" : "조건에 맞는 주문이 없습니다."}
          </div>
        )}
      </div>
      </ContextMenuTrigger>
      <RowContextMenuContent
        menu={menu}
        onSelectOnly={() => {
          if (!menu) return
          grid.selectOnly(menu.row)
          setMenu(buildMenu(menu.row))
        }}
        onShowOriginal={onShowOriginal}
      />
      </ContextMenu>

      {editing && (
        <CellEditor
          req={editing.req}
          onCancel={() => setEditing(null)}
          onApply={(values) => {
            applyEdit(store, entities(), editing.row.entity, values)
            setEditing(null)
          }}
        />
      )}

      {/* 아래: 페이지 */}
      <div className="flex h-11 shrink-0 items-center gap-1 border-t px-3">
        <Button variant="ghost" size="icon-sm" aria-label="첫 페이지" disabled={snap.page <= 1} onClick={() => grid.seek(1)}>
          <ChevronsLeft />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="이전 페이지" disabled={snap.page <= 1} onClick={() => grid.seek(snap.page - 1)}>
          <ChevronLeft />
        </Button>
        <span className="px-2 tabular-nums">
          {snap.page} / {Math.max(snap.totalPages, 1)}
        </span>
        <Button variant="ghost" size="icon-sm" aria-label="다음 페이지" disabled={snap.page >= snap.totalPages} onClick={() => grid.seek(snap.page + 1)}>
          <ChevronRight />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="마지막 페이지" disabled={snap.page >= snap.totalPages} onClick={() => grid.seek(snap.totalPages)}>
          <ChevronsRight />
        </Button>
        {snap.pageSizes.length > 1 && (
          <label className="ml-auto inline-flex items-center gap-2 text-muted-foreground">
            페이지당
            <select
              className="h-8 rounded-md border bg-background px-2 text-foreground"
              value={snap.pageSize}
              onChange={(e) => grid.setPageSize(Number(e.target.value))}
            >
              {snap.pageSizes.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  )
}
