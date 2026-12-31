import { CellIconButton, ExpandButton } from "@/components/ui/cell-button"
import { productTree, visibleProducts, type ProductBranch } from "@/bridge/product-tree"
import { ProductToggle } from "./ProductBranch"
import { BranchLine } from "@/components/ui/branch-line"
import { bundleKey } from "@/lib/order-bundle"
import { fitPinned } from "@/lib/order-layout"
import { OrderLayoutSettings, useOrderLayout } from "./OrderLayoutSettings"
import { expandableBundles, groupOrders, latestOrderGroups, visibleOrders } from "@/bridge/bundle-products"
import { Fragment, memo, useId, useLayoutEffect, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from "react"
import { notify } from "@/lib/ask"
import { rowPositions, visibleRows } from "./table-window"
import { bodyColumns, columnOrigin, columnWidth, contentWidth, previewOffsets, widthByKey, type DropHint } from "./column-geometry"
import { flexRender, getCoreRowModel, useReactTable, type Column, type ColumnDef, type Header } from "@tanstack/react-table"
import { useVirtualizer, type Virtualizer } from "@tanstack/react-virtual"
import { ChevronsDown, ChevronsUp, StickyNote, Unlink } from "@/components/icons"

import { beforeRefresh } from "@/bridge/table-refresh"
import { trackDrag } from "@/lib/drag-label"
import { assignButton, assignToCategory, endCategoryDrag, mastersFor, startCategoryDrag } from "@/bridge/category-assign"
import { dialogOpen } from "@/bridge/quick-actions"
import { DispatchGrid } from "@/bridge/dispatch"
import { RefreshButton } from "./RefreshButton"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { SortableHeader } from "./DataTable"
import { TablePager } from "./TablePager"
import { TABLE } from "@/lib/table-tokens"
import { screenTiming } from "@/lib/diag"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { isDefaultOrderSort, type ErpColumn, type ErpGrid, type ErpRow } from "@/bridge/erp-grid"
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu"
import { cellValue } from "@/bridge/grid-cell"
import { CellContent, highlight } from "./Cell"
import { RelatedPopover } from "./RelatedPopover"
import { relatedNumber } from "@/bridge/related"
import { EmptyState } from "./EmptyState"
import { LoadFailed } from "@/components/ui/load-failed"
import { readSellers, sellerKey, type Seller } from "@/bridge/seller-center"
import { SellerLink } from "./SellerCenter"
import { SkeletonRows } from "./Skeletons"
import { watchDetailOpen } from "@/bridge/detail-target"
import { rowActions, ProductMemo } from "./RowActions"
import { StopBadge, useClaimStops } from "./ClaimStop"
import { stopMark, type StopMark } from "@/lib/claims"
import { MEMO_LEVEL_LABEL, targetImportant, targetLevel, useMemoFlags } from "./memo-flags"
import { MemoButton, MemoIcon } from "./MemoImportant"
import { memoRank, segments, sortGroups } from "@/bridge/memo-sort"
import { RowContextMenuContent, type RowMenuContent } from "./RowContextMenu"
import { gridNoun, readActionModel, toolbarSource, selectionSummary } from "@/bridge/action-model"
import { COLUMN_EDITS, editBlockReason, editTargets, validate, type EditKey, type EditStore } from "@/bridge/order-edit"
import { cleanText } from "@/bridge/template"
import { fallbackPhone } from "@/lib/orderer-phone"
import { CellBubble, InlineEditor, type EditMove } from "./InlineEditor"
import { CellEditor } from "./CellEditor"
import { applyEdit, editedText, makeEditRequest } from "@/bridge/grid-edit"
import type { EditRequest } from "@/lib/editor"
import { EditBar } from "./EditBar"
import type { BarPosition } from "@/components/ui/floating-bar"
import { TableToolbar } from "./TableToolbar"
import { FilterChips, HeaderFilterButton, useHeaderFilters, type FilterCounts } from "./HeaderFilter"
import { PRODUCT_STATES, type ErpSearch, type HeaderFilter } from "@/bridge/erp-search"
import { Emphasis } from "./TableSettings"
import { emphasized, useTableSettings, type TableSettings } from "@/lib/table-settings"
import { Loading } from "@/components/ui/loading"

const ROW_H = TABLE.rowHeight
const EXTRA_H = 80
/** 묶음과 묶음 사이 간격. 묶음 안의 줄은 연결선이 이어지도록 붙여 둔다. */
const GROUP_GAP = TABLE.groupGap
/** 회색 줄 위의 버튼·칩. 줄과 같은 회색이면 묻히므로 지금 보는 줄에서는 버튼 면을 희게, 마우스를 올린 묶음에서는 한 단계 짙게 바꾼다. */
const ON_CURRENT = "[--field:var(--color-background)] [--field-hover:var(--color-neutral)] [--accent:var(--color-neutral)] [--neutral-fill:var(--color-neutral)] [--muted-foreground:var(--color-neutral-fg)] [--subtle-foreground:var(--color-muted-foreground)]"
const ON_HOVER = "data-hover:[--field:var(--color-border)] data-hover:[--field-hover:var(--color-neutral)] data-hover:[--accent:var(--color-border)]"
type BundleResult = Awaited<ReturnType<ErpGrid["bundleProducts"]>> | "loading" | "error"
const SELECT_ID = "__select"
const BUNDLE_ID = "__bundle"
const MEMO_ID = "__memo"

function OrderMemo({ row, open }: { row: ErpRow; open: () => void }) {
  const flags = useMemoFlags()
  if (!(Number(row.entity.memo_yn) > 0)) return null
  const level = targetLevel(flags, "uniq", row.entity.uniq, true, Number(row.entity.memo_complete_yn) > 0)!
  const label = "주문 메모 보기 · " + MEMO_LEVEL_LABEL[level]
  return <MemoButton mark={<MemoIcon level={level} label={label}/>} title={label} aria-label={label} onClick={open} />
}
/**
 * 새 표에서 보이지 않는 ERP 열. 도구(상세·메모·주문분할)는 오른쪽 상세 패널과 묶음 줄의 링크 해제 버튼이 대신한다.
 * ERP 표에는 그대로 남아 있어 템플릿(주문분할 버튼 등)은 계속 쓸 수 있다.
 */
const HIDDEN_COLUMNS = new Set(["widget"])
/** 좁은 열에서 잘리는 긴 머리 이름 → 짧은 이름(띄어쓰기를 뺀 ERP 이름으로 찾음). 전체 이름은 머리에 올리면 보인다. */
const SHORT_TITLES: Record<string, string> = {
  출고가능여부: "출고가능",
  수령자휴대폰번호: "휴대폰",
  주문수량: "수량",
  묶음주문여부: "묶음",
}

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
  bundles: { expand: boolean; toggle: () => void } | null
  offsets: Map<string,number>
  fit: (col:ErpColumn,header:HTMLTableCellElement)=>void
  move: (id: string, target: string, side: "before" | "after") => void
  resize: (id: string, width: number) => void
  allSelected: boolean
  selectionDisabled: boolean
  someSelected: boolean
  setAll: (selected: boolean) => void
  /** 고정되지 않은(옮길 수 있는 영역의) 열 순서 */
  centerKeys: string[]
  dragKey: string | null
  setDragKey: (k: string | null) => void
  setDropHint: (h: DropHint | null) => void
  setWidth: (key: string, w: number) => void
  clearWidth: (key: string, expected?: number) => void
  /** 이 열의 머리 필터 버튼(없으면 null) */
  filterFor: (key: string) => ReactNode
  /** 메모 열 정렬(중요 > 메모 있음 > 없음). 페이지 안에서만 옮긴다. */
  memoSort: boolean
  setMemoSort: (on: boolean) => void
}

function HeaderCell({ header: h, ctx }: { header: Header<ErpRow, unknown>; ctx: HeaderCtx }) {
  const erp = h.column.columnDef.meta?.erp
  const isSelect = h.column.id === SELECT_ID
  const isBundle = h.column.id === BUNDLE_ID
  const isMemo = h.column.id === MEMO_ID
  const pinned = !!h.column.getIsPinned()
  const lastPinned = pinned && h.column.getIsLastColumn("left")
  const [resizing, setResizing] = useState(false)
  // 폭 조절 중에는 머리칸 끌기(순서 이동)가 시작되지 않게 막는다. 상태 갱신을 기다리지 않도록 ref로 둔다.
  const resizingRef = useRef(false)
  const { grid, dragKey } = ctx
  const isDragging = !!erp && dragKey === erp.key
  const shift = ctx.offsets.get(h.column.id)
  const fit = (el:HTMLElement) => {
    const head = el.closest("th")
    if (head && erp) ctx.fit(erp,head)
  }

  // ---- 폭 조절: 오른쪽 경계를 끈다. 끄는 동안은 화면에만, 손을 떼면 ERP에 저장한다.
  const onResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!erp || e.button !== 0 || resizingRef.current) return
    e.preventDefault()
    e.stopPropagation()
    const el = e.currentTarget
    const { pointerId, clientX: startX } = e
    el.setPointerCapture(pointerId)
    const startW = h.column.getSize()
    let w = startW
    resizingRef.current = true
    setResizing(true)
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const next = ev.clientX === startX ? startW : columnWidth(startW + ev.clientX - startX, erp.minWidth, erp.maxWidth, "drag")
      if (w === next) return
      w = next
      ctx.setWidth(erp.key, w)
    }
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", end)
      el.removeEventListener("pointercancel", end)
      el.removeEventListener("lostpointercapture", end)
      resizingRef.current = false
      setResizing(false)
      if (ev.type !== "pointerup" || w === startW) {
        ctx.clearWidth(erp.key)
        return
      }
      ctx.resize(erp.key, w)
      // ERP 반영이 늦어도 그 사이 사용자가 다시 조절한 폭은 지우지 않는다.
      window.setTimeout(() => ctx.clearWidth(erp.key, w), 1000)
    }
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", end)
    el.addEventListener("pointercancel", end)
    el.addEventListener("lostpointercapture", end)
  }

  const onResizeKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!erp || (e.key !== "Enter" && e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return
    e.stopPropagation()
    if (e.altKey || e.ctrlKey || e.metaKey || resizingRef.current) return
    e.preventDefault()
    if (e.key === "Enter") { fit(e.currentTarget); return }
    const current = h.column.getSize()
    const next = widthByKey(current, erp.minWidth, erp.maxWidth, e.key, e.shiftKey)
    if (next !== current) ctx.resize(erp.key, next)
  }

  // ---- 순서 이동: 머리칸을 끌어 다른 머리칸의 앞·뒤에 놓는다. Alt+←/→로도 옮긴다.
  const onHeaderKey = (e: React.KeyboardEvent) => {
    if (!erp?.movable || !e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return
    e.preventDefault()
    const i = ctx.centerKeys.indexOf(erp.key)
    const j = e.key === "ArrowLeft" ? i - 1 : i + 1
    if (i < 0 || j < 0 || j >= ctx.centerKeys.length) return
    ctx.move(erp.key, ctx.centerKeys[j], e.key === "ArrowLeft" ? "before" : "after")
  }

  const label = flexRender(h.column.columnDef.header, h.getContext())

  return (
    <TableHead role="columnheader"
      aria-sort={isMemo ? (ctx.memoSort ? "other" : undefined) : erp?.sort === "asc" ? "ascending" : erp?.sort === "desc" ? "descending" : undefined}
      data-column={erp?.key}
      style={{...pinStyle(h.column),transform:shift ? `translateX(${shift}px)` : undefined}}
      draggable={!!erp?.movable && !resizing}
      onDragStart={(e) => {
        if (!erp?.movable || resizingRef.current) {
          e.preventDefault()
          return
        }
        e.dataTransfer.effectAllowed = "move"
        e.dataTransfer.setData("text/plain", erp.key)
        e.dataTransfer.setDragImage(document.createElement("canvas"),0,0)
        ctx.setDragKey(erp.key)
      }}
      onDragEnd={() => {
        ctx.setDragKey(null)
        ctx.setDropHint(null)
      }}
      className={cn(
        // 머리칸은 면 없이 아래 선 하나로 나눈다. 스크롤한 줄이 비치지 않게 바탕은 불투명하게 둔다.
        "group/head sticky top-0 z-20 border-b border-border bg-background select-none",
        pinned && "z-30",
        isSelect && "px-1",
        (isBundle || isMemo) && "px-0",
        erp?.movable && "cursor-grab active:cursor-grabbing",
        // 고정 열 경계선은 옆으로 밀었을 때만(아래 행과 같은 규칙)
        lastPinned && "in-data-[scrolled-x]:shadow-[inset_-1px_0_0_var(--color-border)]",
        isDragging && "z-40 bg-field-hover text-foreground shadow-[inset_1px_0_var(--color-ring),inset_-1px_0_var(--color-ring),inset_0_2px_var(--color-ring)]",
        erp?.align === "center" && "text-center",
        erp?.align === "right" && "text-right",
      )}
    >
      <div className="flex items-center gap-1">
      <div className="min-w-0 flex-1">
      {isMemo ? (
        <Button variant="ghost" size="icon-xs" aria-pressed={ctx.memoSort}
          aria-label={(ctx.grid.isOrderList ? "주문 메모" : "상품 메모") + (ctx.memoSort ? " 정렬 해제" : " 정렬")}
          title={ctx.memoSort ? "메모 정렬 중 · 고정 > 메모 있음 > 없음\n다시 누르면 원래 순서" : "메모 · 빨간 핀 진행 중(고정), 빨간 @ 나에게 확인 요청, 주황 메모지 미완료, 회색 메모지 완료\n눌러서 고정 > 메모 있음 > 없음 순으로 정렬"}
          className={cn("mx-auto flex rounded text-inherit hover:bg-field-hover hover:text-foreground", ctx.memoSort && "bg-accent text-foreground")}
          onKeyDown={e => e.stopPropagation()} onClick={() => ctx.setMemoSort(!ctx.memoSort)}>
          <StickyNote className="size-4" />
        </Button>
      ) : isBundle ? (
        ctx.bundles && <Button variant="ghost" size="icon-xs"
          title={ctx.grid.productQuery ? (ctx.bundles.expand ? "쇼핑몰 상품 모두 펼치기" : "쇼핑몰 상품 모두 접기") : (ctx.bundles.expand ? "이 페이지 합포장 모두 펼치기" : "이 페이지 합포장 모두 접기")}
          className="mx-auto flex rounded text-inherit hover:bg-field-hover hover:text-foreground"
          onKeyDown={e => e.stopPropagation()} onClick={ctx.bundles.toggle}>
          {ctx.bundles.expand ? <ChevronsDown className="size-4" /> : <ChevronsUp className="size-4" />}
        </Button>
      ) : isSelect ? (
        // 아래 행의 체크 칸과 같은 상자(좌우 2px, 가운데 맞춤)라야 세로로 줄이 맞는다.
        <div className="flex h-7 items-center justify-center">
          <Checkbox
            aria-label={grid instanceof DispatchGrid ? "검색 결과 전체 선택" : "이 페이지 전체 선택"}
            title={grid instanceof DispatchGrid ? "모든 페이지의 검색 결과 선택" : undefined}
            disabled={ctx.selectionDisabled}
            checked={ctx.allSelected ? true : ctx.someSelected ? "indeterminate" : false}
            onCheckedChange={() => ctx.setAll(!ctx.allSelected)}
          />
        </div>
      ) : erp?.sortable ? (
        <SortableHeader column={erp} label={label} hint={erp.movable ? `${erp.title} · 눌러서 정렬, 끌어서 순서 변경(Alt+←/→)` : `${erp.title} · 눌러서 정렬`} onSort={() => { ctx.setMemoSort(false); grid.sort(erp.key) }} onHeaderKey={onHeaderKey} />
      ) : (
        <span className="flex items-center gap-1 truncate" tabIndex={erp?.movable ? 0 : undefined} onKeyDown={onHeaderKey} title={erp?.title}>
          <span className="truncate">{label}</span>
        </span>
      )}
      </div>
      {erp && ctx.filterFor(erp.key)}
      </div>

      {erp?.resizable && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={`${erp.title} 열 폭 (←/→ 8px, Shift와 함께 48px, Enter로 자동 맞춤)`}
          aria-valuenow={h.column.getSize()}
          aria-valuemin={erp.minWidth}
          aria-valuemax={erp.maxWidth}
          tabIndex={0}
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
          title="끌기 또는 ←/→로 폭 조절 · Shift로 크게 · 더블클릭 또는 Enter로 내용에 맞춤"
          onDoubleClick={e=>{e.stopPropagation();fit(e.currentTarget)}}
          onPointerDown={onResizeStart}
          onKeyDown={onResizeKey}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute top-0 right-0 z-10 h-full w-2 cursor-col-resize touch-none outline-none",
            // 마우스를 올리면 면, 키보드로 들어오면 2px 선으로 잡는 자리를 표시한다.
            "after:absolute after:inset-y-1 after:right-0 after:w-2 after:rounded after:transition-colors group-hover/head:after:bg-field-hover group-focus-within/head:after:bg-field-hover",
            "hover:after:bg-ring-soft! focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
            resizing && "after:bg-ring!",
          )}
        />
      )}
    </TableHead>
  )
}

// ---- 칸: 입력칸처럼 보이는 칸 ------------------------------------------------
//
// 기본은 표와 같은 면, 고칠 수 있는 칸은 마우스를 올리면 field 면, 고른 칸(포커스)은 테두리.
// Enter·F2·더블클릭으로 고치기 시작한다. 값 하나는 칸 안 입력칸, 주소처럼 여러 값은 칸 아래 작은 창.
// 고칠 수 없는 칸(열 자체, 또는 주문 상태 때문에)은 읽기만 하고, 고치려 하면 이유를 잠깐 보인다.

type CellDraft = {
  original: string
  value: string
  validate: (value: string) => string | null
  commit: (value: string) => void
}
type EditKind = { kind: "none" } | { kind: "blocked"; reason: string } | { kind: "inline"; key: EditKey } | { kind: "popover"; keys: EditKey[] }
  | { kind: "custom"; draft: CellDraft }

function editKindOf(colKey: string, entity: Record<string, unknown>, unsupported: string | null): EditKind {
  const keys = COLUMN_EDITS[colKey]
  if (!keys) return { kind: "none" }
  const block = unsupported ?? editBlockReason(entity)
  if (block) return { kind: "blocked", reason: block }
  return keys.length === 1 ? { kind: "inline", key: keys[0] } : { kind: "popover", keys }
}

function kindOf(grid: ErpGrid, row: ErpRow, col: string, cellDraft: CellDraftOf | undefined, unsupported: string | null): EditKind {
  if (!cellDraft) return grid.isOrderList ? editKindOf(col, row.entity, unsupported) : { kind: "none" }
  const draft = cellDraft(row, col)
  return draft ? { kind: "custom", draft } : { kind: "none" }
}

type BundlePos = { part: "head" | "child" | "last"; index: number; size: number }

/** 묶음 줄 중 링크 해제 버튼을 둘 줄: 두 건이면 아래 줄, 세 건 이상이면 가운데 줄(짝수면 가운데 두 줄 중 아래). */
const splitIndexOf = (size: number) => Math.floor(size / 2)

/**
 * 묶음의 아래 줄: 체크박스 대신 맨 위 줄에서 내려오는 세로선. 마지막 줄에서만 오른쪽으로 둥글게 꺾인다(BranchLine).
 * 링크 해제 아이콘은 묶음에 하나, 두 건이면 아래 줄·세 건 이상이면 가운데 줄에 둔다(평소 아이콘만, 마우스를 올리면 면이 생기는 아이콘 버튼).
 * 줄 면과 같은 바탕이라 선이 아이콘 뒤로 지나간다.
 * 누르면 그 줄의 ERP 도구 열 「주문분할」 버튼을 그대로 누른다(선택 등 다른 조작 없이). 이후는 ERP 기본 동작:
 * 확인 창을 띄우고, 두 건짜리 묶음이면 둘 다, 세 건 이상이면 그 주문 하나를 묶음에서 뗀다.
 * ERP가 그 버튼을 막아 두었으면(권한 등) 선만 그린다.
 */
function BundleLink({ grid, row, pos, focused }: { grid: ErpGrid; row: ErpRow; pos: BundlePos; focused: boolean }) {
  const last = pos.part === "last"
  const here = pos.index === splitIndexOf(pos.size)
  const split = here ? grid.templateButton(row, "widget", "주문분할") : null
  const canSplit = !!split && !split.disabled
  return (
    <div className={cn("flex h-7 items-center justify-center rounded", focused && "outline-2 -outline-offset-2 outline-ring")}>
      {/* 마지막 줄에 버튼이 있으면 꺾이는 곳이 버튼에 가리므로 선을 버튼에서 끝낸다. */}
      <BranchLine part={!last ? "through" : canSplit ? "stop" : "end"} />
      {split && canSplit && (
        <CellIconButton compact
          tabIndex={-1}
          title="주문분할"
          aria-label="주문분할"
          onClick={(e) => {
            e.stopPropagation()
            split.click(e.nativeEvent)
          }}
          onDoubleClick={(e) => e.stopPropagation()}
          className="relative z-10 bg-[var(--row-bg)]"
        >
          <Unlink className="size-4" />
        </CellIconButton>
      )}
    </div>
  )
}

/** 글자 위계: 상품 이름은 조금 굵게, 번호·날짜·연락처·쇼핑몰 같은 보조 정보는 회색. 송장번호는 자주 확인하므로 본문 색 그대로 둔다. */
function cellWeight(key: string) {
  if (key === "shop_sale_name" || key === "prod_name") return "font-medium"
  if (key !== "invoice_no" && /(?:_no|_cd|date|_time|htel|_tel|^shop_name)$/.test(key))
    return "text-muted-foreground in-data-[state=selected]:text-neutral-fg"
}

function DataCell({
  seller,
  store,
  row,
  colKey,
  label,
  orders,
  kind,
  focused,
  editing,
  onCommit,
  onCancel,
  children,
}: {
  store: EditStore
  row: ErpRow
  colKey: string
  label: string
  orders: number
  kind: EditKind
  focused: boolean
  editing: boolean
  onCommit: (value: string, move: EditMove) => void
  onCancel: () => void
  children: React.ReactNode
  seller?: Seller
}) {
  if (editing && kind.kind === "inline") {
    return <InlineEditor label={label} orders={orders} initial={store.value(row.entity, kind.key)} validate={value => validate(kind.key, value)} onCommit={onCommit} onCancel={onCancel} />
  }
  if (editing && kind.kind === "custom") {
    return <InlineEditor label={label} initial={kind.draft.value} validate={kind.draft.validate} onCommit={onCommit} onCancel={onCancel} />
  }
  const keys = kind.kind === "none" || kind.kind === "custom" ? undefined : COLUMN_EDITS[colKey]
  const uniq = String(row.entity.uniq)
  const draft = kind.kind === "custom" ? kind.draft : null
  const dirty = draft ? draft.value !== draft.original : !!keys && keys.some((k) => store.changed(uniq, k))
  const editable = !!draft || kind.kind === "inline" || kind.kind === "popover"
  const originals = draft?.original ?? (dirty ? keys!.map((k) => store.original(row.entity, k)).filter(Boolean).join(" ") : "")
  return (
    <div
      title={dirty ? `원래: ${originals || "(비어 있음)"}` : undefined}
      className={cn(
        "flex h-7 items-center rounded px-1",
        seller && "relative group/seller",
        // 고칠 수 있는 칸의 hover 면: 행 바탕(마우스를 올린 줄·고른 줄)마다 한 단계 짙은 색(--cell-hover)
        // 고칠 수 있다는 단서는 마우스를 올렸을 때만: 짙은 면과 글자 커서.
        editable && "cursor-text hover:bg-[var(--cell-hover)]",
        dirty && "bg-edited text-edited-foreground hover:bg-edited in-data-[state=selected]:hover:bg-edited",
        focused && "outline-2 -outline-offset-2 outline-ring",
      )}
    >
      <div className={cn("min-w-0 flex-1 truncate", !dirty && cellWeight(colKey))}>{dirty ? draft?.value ?? editedText(store, row.entity, colKey) : children}</div>
      {seller && <SellerLink item={seller} />}
    </div>
  )
}

type Focus = { uid: string; col: string }
type CellDraftOf = (row: ErpRow, col: string) => CellDraft | null

/** 줄에서 누른 일을 표가 처리하는 함수들. 늘 같은 ref로 넘기므로 함수가 바뀌어도 줄을 다시 그리지 않고, 누를 때는 최신 함수를 부른다. */
interface RowApi {
  onDragStart: (e: React.DragEvent, row: ErpRow) => void
  onRowContextMenu: (row: ErpRow) => void
  onCellClick: (e: React.MouseEvent, row: ErpRow, col: string) => void
  selectRow: (row: ErpRow, focus: Focus) => void
  hasAnchor: () => boolean
  startEdit: (focus: Focus) => void
  commitEdit: (row: ErpRow, col: string, value: string, move: EditMove) => void
  cancelEdit: () => void
  openMemo: (row: ErpRow, expand: boolean) => void
  toggleGroup: (id: string) => void
  toggleBundle: (id: string, retry?: boolean) => void
}

type BodyColumn = {
  id: string
  width: number
  pinned: boolean
  lastPinned: boolean
  style: CSSProperties
  erp?: ErpColumn
}
type BodyCells = ReturnType<typeof bodyColumns<BodyColumn>>

interface OrderRowProps {
  rowNumber: number
  loading: boolean
  activeCell?: string
  editingOrders: number
  api: RefObject<RowApi>
  grid: ErpGrid
  store: EditStore
  row: ErpRow
  /**
   * ERP는 행 객체(선택·값)를 제자리에서 고친다. 객체 비교로는 알 수 없으므로 ERP 신호(version)나
   * 수정 초안(storeVersion)이 바뀌면 모든 줄을 다시 그린다. 스크롤과 칸 이동에서는 바뀌지 않는다.
   */
  version: number
  storeVersion: number
  cells: BodyCells
  colSpan: number
  dragKey: string | null
  group: number
  groupStart: boolean
  groupEnd: boolean
  striped: boolean
  /** 끌어서 분류 폴더에 넣을 수 있는 줄 */
  draggable: boolean
  link: BundlePos | null
  bundle: string
  hasLocal: boolean
  extra: BundleResult | undefined
  extraWidth: number
  opened: boolean
  partial: boolean
  branch: ProductBranch | undefined
  closed: boolean
  selected: boolean
  current: boolean
  active: boolean
  target: boolean
  /** 조회한 뒤 취소요청이 들어온 주문(self)이나 같은 묶음의 주문(mate) */
  stop: StopMark | undefined
  focusCol: string | null
  editing: boolean
  product: boolean
  productTable: boolean
  productLinks: boolean
  productQuery: boolean
  inquiry: boolean
  editUnsupported: string | null
  cellDraft: CellDraftOf | undefined
  settings: TableSettings
  match: RegExp | undefined
  sellers: Map<string, Seller> | null
}

/** 표의 한 줄. 넘긴 값이 그대로면 다시 그리지 않는다. 화면에 쓰는 값은 모두 props로 받는다(api는 누를 때만 쓴다). */
const OrderRow = memo(function OrderRow({
  rowNumber, loading, activeCell, editingOrders, api, grid, store, row: erpRow, cells, colSpan, dragKey, group, groupStart, groupEnd, striped, draggable, link, bundle, hasLocal, extra, extraWidth, opened, partial,
  branch, closed, selected, current, active, target, stop, focusCol, editing, product, productTable, productLinks, productQuery, inquiry,
  editUnsupported, cellDraft, settings, match, sellers,
}: OrderRowProps) {
  return (
    <>
    <TableRow role="row" aria-rowindex={rowNumber} aria-selected={selected}
      data-group={group}
      data-memo-target={target || undefined}
      data-state={selected ? "selected" : undefined}
      aria-current={active || undefined}
      className={cn(
        // tr 자체 면(shadcn 기본 hover·선택 색)은 끈다. 면은 칸(td)이 --row-bg로 칠한다.
        "group/row cursor-default border-b-0 hover:bg-transparent has-aria-expanded:bg-transparent data-[state=selected]:bg-transparent",
        // 고른 행: 검은 체크박스와 짙은 회색 면만. 다른 선은 더하지 않고, 마우스를 올려도 줄 면은 그대로 둔다.
        // 지금 보고 있는 줄은 한 단계 더 짙게. 칸 테두리·체크박스·연결선(input)도 묻히지 않게 함께 올린다.
        selected || target
          ? cn(!selected && "face-picked", current
            ? "[--row-bg:var(--color-row-selected-hover)] [--cell-hover:var(--color-row-selected-strong)]"
            : "[--row-bg:var(--color-row-selected)] [--cell-hover:var(--color-row-selected-hover)]")
          : current
          ? cn("[--row-bg:var(--color-row-current)] [--cell-hover:var(--color-neutral)] [--input:var(--color-subtle-foreground)]", ON_CURRENT)
          : stop
          ? "[--row-bg:var(--color-danger-bg)] [--cell-hover:var(--color-danger-bg-hover)] data-hover:[--row-bg:var(--color-danger-bg-hover)]"
          : cn("[--cell-hover:var(--color-field-hover)] data-hover:[--row-bg:var(--color-row-group-hover)]", ON_HOVER,
              striped ? "[--row-bg:var(--color-row-stripe)]" : "[--row-bg:var(--color-background)]"),
      )}
      style={{ height: ROW_H + (groupEnd && !extra ? GROUP_GAP : 0) }}
      draggable={draggable && !editing}
      onDragStart={draggable ? (e) => api.current.onDragStart(e, erpRow) : undefined}
      onContextMenu={() => api.current.onRowContextMenu(erpRow)}
    >
      {cells.map((cell) => {
        // 머리칸이 실제 너비를 정한다. 화면 밖의 연속된 열은 빈 칸 하나로 자리를 유지한다.
        if ("span" in cell) return <td key={`gap-${cell.index}`} colSpan={cell.span} aria-hidden className="p-0" />
        const { erp, lastPinned } = cell.column
        const isSelect = cell.column.id === SELECT_ID
        const isBundle = cell.column.id === BUNDLE_ID
        const isMemo = cell.column.id === MEMO_ID
        const f: Focus = { uid: erpRow.uid, col: cell.column.id }
        const onSelectRow = isSelect && (!link || link.part === "head") ? () => {
          api.current.selectRow(erpRow, f)
        } : undefined
        const focused = focusCol === f.col
        // 묶음 면의 네 귀퉁이. 옆으로 민 칸이 둥근 모서리 뒤로 비치지 않게 흰 바탕 위에 면을 겹친다. 펼친 합포장 상품이 있으면 아래 모서리는 그 칸이 맡는다.
        const first = cell.index === 0
        const lastCell = cell.index === colSpan - 1
        const roundBelow = groupEnd && !extra
        const corner = (first || lastCell) && (groupStart || roundBelow) && dragKey !== cell.column.id
        return (
          <TableCell
            key={cell.column.id}
            aria-colindex={cell.index + 1}
            data-cell={`${f.uid}|${f.col}`}
            data-corner={corner || undefined}
            role="gridcell"
            id={focused ? activeCell : undefined}
            style={cell.column.style}
            className={cn(
              "overflow-hidden bg-[var(--row-bg)] px-1 py-0",
              onSelectRow && !loading && "cursor-pointer",
              corner && "relative isolate",
              corner && "bg-background before:absolute before:inset-0 before:-z-10 before:bg-[var(--row-bg)]",
              corner && groupStart && cn(first && "before:rounded-tl-md", lastCell && "before:rounded-tr-md"),
              // 묶음 사이 간격: 흰 아래 테두리로 두어 고정 열 뒤로 밀린 칸이 비치지 않게 한다. 면은 테두리 안쪽까지만 칠한다.
              roundBelow && "border-b-(length:--table-group-gap) border-background bg-clip-padding",
              corner && roundBelow && cn(first && "before:rounded-bl-md", lastCell && "before:rounded-br-md"),
              lastPinned && "in-data-[scrolled-x]:shadow-[inset_-1px_0_0_var(--color-border)]",
              cell.column.pinned && "z-10",
              dragKey===cell.column.id && "relative z-15 bg-accent shadow-[inset_1px_0_var(--color-ring),inset_-1px_0_var(--color-ring)]",
              erp?.align === "center" && "text-center",
              erp?.align === "right" && "text-right tabular-nums",
            )}
            onMouseDown={(e) => {
              // Shift+클릭이 글자를 고르지 않게
              if (e.shiftKey) e.preventDefault()
            }}
            onClick={(e) => {
              if (loading && isSelect) return
              if (onSelectRow && !(e.shiftKey && api.current.hasAnchor())) return onSelectRow()
              if (!isBundle && !isMemo) api.current.onCellClick(e, erpRow, f.col)
            }}
            onDoubleClick={(e) => {
              if (isSelect || isBundle || isMemo || (e.target as Element).closest("button:not([data-contact]),a,input,textarea,select")) return
              e.preventDefault()
              getSelection()?.removeAllRanges()
              api.current.startEdit(f)
            }}
          >
            {isMemo && product ? (
              <ProductMemo grid={grid} row={erpRow} open={() => {
                api.current.openMemo(erpRow, false)
              }} />
            ) : isMemo ? (
              <OrderMemo row={erpRow} open={() => {
                api.current.openMemo(erpRow, true)
              }} />
            ) : isBundle && productTable ? (
              branch && <ProductToggle branch={branch} closed={closed} toggle={() => api.current.toggleGroup(branch.id)} />
            ) : isBundle && link && link.part !== "head" ? (
              <BundleLink grid={grid} row={erpRow} pos={link} focused={focused} />
            ) : isBundle ? (
              <div className={cn("flex h-7 items-center justify-center rounded", focused && "outline-2 -outline-offset-2 outline-ring")}>
                {link?.part === "head" && <BranchLine part="start" />}
                {bundle && <ExpandButton expanded={opened} aria-label="함께 배송되는 상품" title={opened ? "합포장 상품 접기" : "합포장 상품 펼치기"}
                  onClick={e => {
                    e.stopPropagation()
                    if (hasLocal) api.current.toggleGroup(bundle)
                    else api.current.toggleBundle(bundle)
                  }}
                  onDoubleClick={e => e.stopPropagation()} />}
              </div>
            ) : isSelect ? (
              <div className={cn("flex h-7 items-center justify-center rounded", focused && "outline-2 -outline-offset-2 outline-ring")}>
                {onSelectRow && <Checkbox
                  aria-label="행 선택"
                  disabled={loading}
                  checked={partial ? "indeterminate" : selected}
                  tabIndex={-1}
                  onClick={(e) => {
                    // Shift+클릭은 칸이 받아 범위를 고른다.
                    if (e.shiftKey && api.current.hasAnchor()) e.preventDefault()
                    else e.stopPropagation()
                  }}
                  onCheckedChange={onSelectRow}
                />}
              </div>
            ) : erp ? (
              <DataCell
                seller={sellers && (erp.key === "shop_name" || (productQuery && erp.key === "shop_cd"))
                  ? sellers.get(sellerKey(erpRow.entity.shop_cd, erpRow.entity.shop_id)) : undefined}
                store={store}
                row={erpRow}
                colKey={erp.key}
                label={erp.title}
                orders={editingOrders}
                kind={kindOf(grid, erpRow, erp.key, cellDraft, editUnsupported)}
                focused={focused}
                editing={focused && editing}
                onCommit={(value, mv) => api.current.commitEdit(erpRow, erp.key, value, mv)}
                onCancel={() => api.current.cancelEdit()}
              >
                {stop && erp.key === "ord_status" ? (
                  <StopBadge mark={stop} status={String(erpRow.entity.ord_status ?? "")} />
                ) : inquiry && erp.key === "shop_ord_no" && relatedNumber(erpRow.entity, "order") ? (
                  <RelatedPopover grid={grid} row={erpRow} kind="order">
                    {highlight(relatedNumber(erpRow.entity, "order"), match)}
                  </RelatedPopover>
                ) : productLinks && erp.key === "shop_sale_no" && relatedNumber(erpRow.entity, "product") ? (
                  <RelatedPopover grid={grid} row={erpRow} kind="product">
                    {highlight(relatedNumber(erpRow.entity, "product"), match)}
                  </RelatedPopover>
                ) : productLinks && erp.key === "shop_sale_name" && relatedNumber(erpRow.entity, "product") ? (
                  <span className="flex items-center gap-1">
                    <span className="min-w-0 truncate"><CellContent value={cellValue(grid, erpRow, erp, settings.badgeImgOn)} match={match} /></span>
                    <RelatedPopover grid={grid} row={erpRow} kind="product" />
                  </span>
                ) : branch && erp.key === "shop_sale_name" ? (
                  <span className={cn("flex items-center gap-2", !branch.head && "pl-4")}>
                    <span className="min-w-0 truncate"><CellContent value={cellValue(grid, erpRow, erp, settings.badgeImgOn)} match={match} /></span>
                    {branch.head && branch.count > 0 && <span title={"현재 페이지 쇼핑몰 상품 · " + branch.summary}
                      className="shrink-0 text-caption font-medium text-muted-foreground tabular-nums">{branch.count}</span>}
                    {branch.head && closed && branch.selected > 0 && <span className="shrink-0 text-caption font-semibold text-foreground">선택 {branch.selected}</span>}
                  </span>
                ) : branch?.head && closed && erp.key === "sale_status" ? (
                  <span title={branch.summary} className={cn("text-caption", branch.attention ? "text-warning-fg" : "text-muted-foreground")}>{branch.summary}</span>
                ) : emphasized(erp.key, erpRow.entity, settings) ? (
                  <Emphasis>{grid.plainValue(erpRow, erp)}</Emphasis>
                ) : (
                  <CellContent value={cellValue(grid, erpRow, erp, settings.badgeImgOn)} match={match} />
                )}
              </DataCell>
            ) : null}
          </TableCell>
        )
      })}
    </TableRow>
    {extra && <tr role="row" aria-rowindex={rowNumber + 1} data-group={group} onKeyDown={e => e.stopPropagation()}>
      <td role="gridcell" colSpan={colSpan} className={cn("bg-muted p-0", groupEnd && "rounded-b-md border-b-(length:--table-group-gap) border-background bg-clip-padding")}>
        <div className="sticky left-0 overflow-y-auto px-5 py-2 text-left text-table" role="status"
          style={{ height: EXTRA_H, width: extraWidth }}>
          <p className="mb-1 text-caption text-muted-foreground">함께 배송되는 상품 · 현재 목록 제외</p>
          {extra === "loading" ? <Loading className="justify-start">상품을 불러오는 중…</Loading> : extra === "error" ?
            <LoadFailed className="flex-row" reload={() => api.current.toggleBundle(bundle, true)}>상품을 불러오지 못했습니다.</LoadFailed> :
            !extra.length ? "합포장 주문입니다. 현재 조회 조건에서 다른 상품은 확인되지 않습니다." :
            extra.map((product, i) => <div key={i} className="flex items-center gap-3">
              <span className="truncate" title={product.name}>{product.name}</span>
              <span className="shrink-0 tabular-nums">{product.qty}개</span>
            </div>)}
        </div>
      </td>
    </tr>}
    </>
  )
})

/**
 * 보이는 줄과 키보드로 작업하던 줄만 그리는 표 본문. 스크롤 위치는 여기서만 구독해, 스크롤해도 도구 줄·머리칸은 다시 그리지 않는다.
 * 스크롤 상자는 이 본문의 조상이라 마운트 때 부모 ref보다 먼저 필요하다. 그래서 본문 요소에서 찾는다.
 */
function VirtualBody({ count, heights, offset, virtualizerRef, columns, viewport, focus, focusIndex, tail, renderRow, onRendered, onHover }: {
  count: number
  heights: { top: number; height: number }[]
  columns: BodyColumn[]
  viewport: number
  focus: Focus | null
  focusIndex: number
  offset: RefObject<{ top: number; left: number }>
  virtualizerRef: RefObject<Virtualizer<HTMLElement, Element> | null>
  /** 표 끝의 빈자리(떠 있는 수정 안내 줄 높이) */
  tail: number
  renderRow: (index: number, cells: BodyCells, focusedCells: BodyCells) => ReactNode
  /** 줄을 그린 뒤마다 부른다(새로 나타난 줄에 마우스 올림 표시를 맞춘다). */
  onRendered: (hasRows: boolean) => void
  onHover: (group: string | null) => void
}) {
  const body = useRef<HTMLTableSectionElement>(null)
  const colSpan = columns.length
  const [origin, setOrigin] = useState(() => columnOrigin(offset.current.left))
  useLayoutEffect(() => {
    const el = body.current?.closest<HTMLElement>('[role="grid"]')
    if (!el) return
    const update = () => {
      const next = columnOrigin(el.scrollLeft)
      if (next !== origin) setOrigin(next)
    }
    update()
    el.addEventListener("scroll", update, { passive: true })
    return () => el.removeEventListener("scroll", update)
  }, [origin])
  const cells = useMemo(() => bodyColumns(columns, origin, viewport), [columns, origin, viewport])
  // 편집 중 옆으로 밀어도 입력칸은 같은 DOM에 남긴다.
  const focusedCells = useMemo(() => focus && !cells.some(c => "column" in c && c.column.id === focus.col)
    ? bodyColumns(columns, origin, viewport, focus.col) : cells, [cells, columns, origin, viewport, focus])
  const virtualizer = useVirtualizer<HTMLElement, Element>({
    count,
    initialOffset: () => offset.current.top,
    getScrollElement: () => body.current?.closest<HTMLElement>('[role="grid"]') ?? null,
    estimateSize: i => heights[i].height,
    paddingStart: GROUP_GAP,
    overscan: 6,
  })
  useLayoutEffect(() => { virtualizerRef.current = virtualizer }, [virtualizer, virtualizerRef])
  const measured = useRef(heights)
  useLayoutEffect(() => {
    // 처음 그릴 때는 estimateSize가 이미 같은 높이를 쓴다.
    if (measured.current === heights) return
    measured.current = heights
    virtualizer.measure()
  }, [virtualizer, heights])
  // 세로로 멀리 밀어도 입력 중인 값과 aria-activedescendant의 대상이 사라지지 않게 한다.
  const items = visibleRows(virtualizer.getVirtualItems(), focusIndex, heights)
  useLayoutEffect(() => { onRendered(items.length > 0) })
  const padBottom = items.length ? virtualizer.getTotalSize() - items[items.length - 1].end : 0
  return (
    <TableBody role="rowgroup" ref={body}
      onMouseOver={e => onHover((e.target as Element).closest<HTMLElement>("tr[data-group]")?.dataset.group ?? null)}
      onMouseLeave={() => onHover(null)}
    >
      {items.flatMap((item, i) => {
        const gap = item.start - (items[i - 1]?.end ?? 0)
        const row = renderRow(item.index, cells, focusedCells)
        if (gap <= 0) return [row]
        return [<tr key={`space-${item.index}`} aria-hidden>
          <td style={{ height: gap, padding: 0 }} colSpan={colSpan} />
        </tr>, row]
      })}
      {padBottom + tail > 0 && (
        <tr aria-hidden>
          <td style={{ height: padBottom + tail, padding: 0 }} colSpan={colSpan} />
        </tr>
      )}
    </TableBody>
  )
}

type RowMenuState = RowMenuContent & { row: ErpRow }

export function OrderTable({
  grid,
  cellDraft,
  onShowOriginal,
  onActivate: onActivateProp,
  revealOrder,
  store,
  pendingEdits = false,
  renderBar,
  detailCollapsed = false,
  onOpenDetail,
  search = null,
  leading,
  tools,
}: {
  grid: ErpGrid
  /** 표 도구 줄 오른쪽에 더할 이 화면만의 버튼 */
  tools?: ReactNode | ((count: number) => ReactNode)
  leading?: ReactNode
  /** 이 화면의 ERP 검색바. 있으면 열 머리 필터를 단다. */
  search?: ErpSearch | null
  onShowOriginal?: () => void
  /** 별도 편집기를 명시한 표는 주문 편집·저장 경로를 사용하지 않는다. */
  cellDraft?: CellDraftOf
  /** 칸을 누르거나 옮기거나 체크·우클릭하면 그 주문을 상세 패널에 보인다. */
  onActivate?: (row: ErpRow, section?: "info" | "memo") => void
  revealOrder?: ErpRow
  /** 표에서 고친 값(저장 전) */
  store: EditStore
  pendingEdits?: boolean
  /** 표 하단의 편집·결과 안내를 가로 스크롤 막대 위에 놓는다. */
  renderBar?: (position: BarPosition) => ReactNode
  /** 오른쪽 상세 패널이 접혀 있는지(도구 줄에 여는 버튼을 보인다) */
  detailCollapsed?: boolean
  onOpenDetail?: () => void
}) {
  const storeVersion = useSyncExternalStore(store.subscribe, store.getVersion)
  const version = useSyncExternalStore(grid.subscribe, grid instanceof DispatchGrid ? grid.getVersion : grid.getTableVersion)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const snap = useMemo(() => grid.snapshot(), [grid, version])

  const query = grid.orderQuery
  const productQuery = grid.productQuery
  const inquiry = grid.serviceKind === "inquiry"
  const dispatch = grid instanceof DispatchGrid
  const toolbar = useMemo(() => toolbarSource(grid, dispatch), [grid, dispatch])
  const productLinks = inquiry || grid.isOrderList
  const [sellers, setSellers] = useState(new Map<string, Seller>())
  const showSellers = grid.isOrderList || !!productQuery
  useEffect(() => {
    if (!showSellers) return
    const refresh = () => {
      const items = readSellers().filter(item => item.matched)
      const next = new Map(items.map(item => [item.key, item]))
      // 같은 탭을 다시 열었을 때 판매자 링크가 그대로면 표 전체를 한 번 더 그리지 않는다.
      setSellers(prev => prev.size === next.size && items.every(item => {
        const old = prev.get(item.key)
        return old && old.owner === item.owner && old.el === item.el && old.name === item.name &&
          old.nick === item.nick && old.logo === item.logo
      }) ? prev : next)
    }
    refresh()
    const header = document.querySelector("#navbarHeight")
    if (!header) return
    const observer = new MutationObserver(records => {
      if (records.some(r => r.target.parentElement?.closest(".a-scm-menu") ||
          (r.target instanceof Element && r.target.closest(".a-scm-menu")) ||
          [...r.addedNodes, ...r.removedNodes].some(n => n instanceof Element && n.matches(".a-scm-menu")))) refresh()
    })
    observer.observe(header, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [showSellers, grid])
  const word = String((productQuery ?? query)?.search_word ?? "").trim()
  const match = useMemo(() => word ? new RegExp("(" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "iu") : undefined, [word])
  const [expanded, setExpanded] = useState(new Map<string, BundleResult>())
  const [collapsedGroups, setCollapsedGroups] = useState(new Set<string>())
  const field = String((productQuery ?? query)?.search_key ?? "")
  const exact = (productQuery ?? query)?.search_type === "exact"
  const keepTimeOrder = isDefaultOrderSort(query?.orderby)
  const grouped = useMemo(() => {
    if (!grid.isOrderList) return null
    return keepTimeOrder ? latestOrderGroups(snap.rows) : groupOrders(snap.rows, word, field, exact)
  }, [grid, snap.rows, word, field, exact, keepTimeOrder])
  const products = useMemo(() => productQuery ? productTree(snap.rows, word, field, exact) : null,
    [snap.rows, productQuery, word, field, exact])
  const hasTree = !!products?.ids.length
  const [memoSort, setMemoSort] = useState(false)
  const stops = useClaimStops()
  // 메모 서버는 15초마다 같은 내용도 새 객체로 준다. 정렬을 켰을 때만 줄 순서를 다시 계산한다.
  const allFlags = useMemoFlags()
  const memoFlags = memoSort ? allFlags : null
  const displayRows = useMemo(() => {
    if (!memoFlags) return products ? visibleProducts(products, collapsedGroups) : grouped
      ? visibleOrders(grouped.ordered, collapsedGroups)
      : snap.rows
    const code = grid.isOrderList ? "uniq" : grid.skuProduct ? "prod_no" : "ol_shop_no"
    const rank = (row: ErpRow) => {
      const done = Number(row.entity.memo_complete_yn) > 0
      return memoRank(row.entity, targetImportant(memoFlags, code, row.entity[code], done))
    }
    if (products) return visibleProducts({ ...products,
      ordered: sortGroups(segments(products.ordered, r => products.branches.get(r.uid)?.id), rank).flat() }, collapsedGroups)
    if (grouped) return visibleOrders(sortGroups(grouped.ordered, rank), collapsedGroups)
    return sortGroups(snap.rows.map(r => [r]), rank).flat()
  }, [products, grouped, collapsedGroups, snap.rows, memoFlags, grid])
  const requests = useRef(new Map<string, symbol>())
  const resultKey = useMemo(() => ({}), [grid, grid.resultData, query, snap.page, snap.loading, productQuery, word, field, exact])
  const previousResult = useRef(resultKey)
  const productSearch = productQuery ? JSON.stringify([productQuery, word, field, exact]) : ""
  const previousSearch = useRef(productSearch)
  useLayoutEffect(() => {
    // Activity 복귀로 효과가 다시 연결되어도 같은 조회 결과의 접힘 상태를 보존한다.
    if (previousResult.current !== resultKey) {
      previousResult.current = resultKey
      // 상품을 저장하면 같은 조건으로 다시 조회한다. 접어 둔 묶음을 그대로 둔다.
      if (!productSearch || previousSearch.current !== productSearch) setCollapsedGroups(prev => prev.size ? new Set() : prev)
      previousSearch.current = productSearch
      setExpanded(prev => prev.size ? new Map() : prev)
    } else {
      setExpanded(prev => [...prev.values()].includes("loading")
        ? new Map([...prev].filter(([, value]) => value !== "loading")) : prev)
    }
    return () => requests.current.clear()
  }, [resultKey, productSearch])
  function toggleBundle(id: string, retry = false) {
    if (!retry && expanded.has(id)) {
      requests.current.delete(id)
      setExpanded(prev => { const next = new Map(prev); next.delete(id); return next })
      return
    }
    const token = Symbol()
    requests.current.set(id, token)
    const update = (value: BundleResult) => {
      if (requests.current.get(id) === token) setExpanded(prev => new Map(prev).set(id, value))
    }
    update("loading")
    const visible = new Set(snap.rows.map(r => String(r.entity.uniq)))
    grid.bundleProducts(id, visible).then(update, () => update("error"))
  }

  const anchorRef = useRef<string | null>(null)
  // 범위를 새로 정하고 난 뒤 Shift로 이전 선택까지 끌어오지 않는다.
  const setAll = (selected: boolean) => {
    if (snap.loading) return
    anchorRef.current = null
    grid.endContext()
    grid.setAllSelected(selected)
  }
  // 우클릭한 행만 대상일 때는 ERP에 잠시 선택돼 있어도 선택으로 보이지 않는다.
  const contextOnly = grid.contextOnly()
  const allSelected = !contextOnly && (dispatch ? snap.totalItems > 0 && snap.selectedCount === snap.totalItems
    : snap.rows.length > 0 && snap.rows.every((r) => r.isSelected))
  const someSelected = !contextOnly && !allSelected && (dispatch ? !!snap.selectedCount : snap.rows.some((r) => r.isSelected))

  const product = PRODUCT_STATES.has(grid.gridEl.closest('[ui-view^="main."]')?.getAttribute("ui-view") ?? "")
  // 상세 버튼뿐인 열은 숨긴다(두 번 누르기·Enter·우클릭으로 연다). 결과가 비면 앞의 판단을 지킨다.
  const detailColumns = useRef<string[]>([])
  const sourceColumns = useMemo(() => {
    if (grid.isOrderList) return snap.columns.filter(c => !HIDDEN_COLUMNS.has(c.key))
    if (snap.rows.length) detailColumns.current = snap.columns
      .filter(c => snap.rows.every(r => grid.opensDetailOnly(r, c.key))).map(c => c.key)
    return snap.columns.filter(c => !detailColumns.current.includes(c.key))
  }, [grid, snap.columns, snap.rows])
  const layout = useOrderLayout(grid.isOrderList || product, sourceColumns, grid.skuProduct ? "sku" : product ? "products" : null, snap.rows)
  const shownColumns = layout.columns
  const colSig = shownColumns
    .map((c) => `${c.key}:${c.width}:${+c.pinned}:${c.sort ?? ""}:${c.title}:${+c.resizable}${+c.movable}`)
    .join("|")
  const columns = useMemo<ColumnDef<ErpRow>[]>(
    () => [
      { id: SELECT_ID, size: 36, header: () => null, cell: () => null },
      ...(grid.isOrderList || hasTree ? [BUNDLE_ID, MEMO_ID] : product ? [MEMO_ID] : []).map(id => ({ id, size: 28, header: () => null, cell: () => null })),
      ...shownColumns.map<ColumnDef<ErpRow>>((c) => ({
        id: c.key,
        size: c.width,
        minSize: c.minWidth,
        maxSize: c.maxWidth,
        header: SHORT_TITLES[c.title.replace(/\s+/g, "")] ?? c.title,
        meta: { erp: c },
      })),
    ],
    // 열 구성이 바뀔 때만 다시 만든다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colSig, grid.isOrderList, hasTree, product],
  )
  const scrollRef = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState(0)
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    setViewport(el.clientWidth)
    const observe = new ResizeObserver(() => setViewport(el.clientWidth))
    observe.observe(el)
    return () => observe.disconnect()
  }, [])
  // 끄는 동안의 폭. 손을 떼면 ERP에 저장하고, ERP 값이 같아지면 지운다.
  const [widthOverride, setWidthOverride] = useState<Record<string, number>>({})
  const fixed = fitPinned(shownColumns, viewport, widthOverride)
  const pinIds = [SELECT_ID, ...(grid.isOrderList || hasTree ? [BUNDLE_ID, MEMO_ID] : product ? [MEMO_ID] : []), ...fixed]
  const pinKey = pinIds.join("|")
  // 고정 열이 그대로면 같은 객체를 넘겨 줄마다 칸 목록을 다시 만들지 않게 한다.
  const columnPinning = useMemo(() => ({ left: pinIds }), [pinKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setWidthOverride((o) => {
      const next = { ...o }
      for (const c of shownColumns) if (next[c.key] === c.width) delete next[c.key]
      return Object.keys(next).length === Object.keys(o).length ? o : next
    })
  }, [colSig]) // eslint-disable-line react-hooks/exhaustive-deps

  const [dragKey, setDragKey] = useState<string | null>(null)
  const [dropHint, setDropHint] = useState<DropHint | null>(null)
  const centerKeys = useMemo(() => shownColumns.filter((c) => layout.active || !c.pinned).map((c) => c.key), [colSig, layout.active]) // eslint-disable-line react-hooks/exhaustive-deps

  const table = useReactTable({
    data: displayRows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (r) => r.uid,
    manualSorting: true,
    manualPagination: true,
    state: { columnPinning, columnSizing: widthOverride },
  })

  // ---- 열 머리 필터 ---------------------------------------------------------
  const filters = useHeaderFilters(search)
  const shop = filters.find(f => f.id === "shop")
  const result = grid.resultData
  const shopCounts = useMemo<FilterCounts | undefined>(() => {
    if (!shop || snap.loading) return
    if (grid instanceof DispatchGrid) return { ready: grid.templateShopCounts(shop.options) }
    // 한 페이지에 전부 있으면 같은 결과를 다시 요청하지 않는다.
    if (!shop.selected.length && snap.totalPages <= 1 && snap.rows.length >= snap.totalItems &&
        !query?.shop_cd && !query?.shop_id && !query?.multi_shop_id &&
        !(query?.multi_type === "shop" && query.multi_search_word?.length)) {
      const byValue = new Map<string, number>(shop.options.map(o => [o.value, 0]))
      for (const { entity } of snap.rows) {
        const key = String(entity.shop_cd) + "|" + String(entity.shop_id ?? "")
        byValue.set(key, (byValue.get(key) ?? 0) + 1)
      }
      return { ready: { byValue, rows: snap.rows.length } }
    }
    if (!query) return
    // 필터 창을 열 때만 요청한다. 같은 조회 결과에서 다시 열면 완료된 집계를 재사용한다.
    const source: FilterCounts = {
      load: async (signal, progress) => {
        const counts = await grid.shopCounts(shop.options, signal, progress)
        if (!signal.aborted) source.ready = counts
        return counts
      },
    }
    return source
  }, [grid, result, query, shop, snap.loading, snap.totalPages, snap.totalItems, snap.rows.length])
  const filterByCol = useMemo(() => new Map(filters.map((f) => [f.column, f])), [filters])
  const countsFor = (f: HeaderFilter) => f.id === "shop" ? shopCounts : undefined
  const applyFilter = (id: string, values: string[]) => search?.setFilter(id, values)

  // 일괄 펼치기는 이미 받은 행만 대상으로 한다. 추가 조회는 각 행에서만 실행한다.
  const localBundles = products ? products.ids : grouped ? [...grouped.groups].filter(([, group]) => group.length > 1).map(([id]) => id) : []
  const expandAll = localBundles.some(id => collapsedGroups.has(id))
  const offsets = useMemo(() => previewOffsets(dragKey ? table.getVisibleLeafColumns().map(c=>({id:c.id,width:c.getSize()})) : [],dragKey,dropHint),
    [table, dragKey, dropHint, columns, columnPinning, widthOverride])
  // 이동한 열이 포인터 아래에 다시 들어와도 원래 좌표를 기준으로 판정한다.
  function targetAt(el:HTMLTableElement,x:number):DropHint|null {
    const row = el.tHead?.rows[0]
    if (!row) return null
    for (const cell of Array.from(row.cells)) {
      const key = cell.dataset.column
      const rect = cell.getBoundingClientRect()
      const left = rect.left - (offsets.get(key ?? "") ?? 0)
      if (x<left || x>=left+rect.width) continue
      if (!key || key===dragKey || !centerKeys.includes(key)) return null
      return {key,side:x<left+rect.width/2 ? "before" : "after"}
    }
    return null
  }
  const headerCtx: HeaderCtx = {
    memoSort,
    setMemoSort,
    offsets,
    fit: (col,head)=>{
      const values = displayRows.map(row=>String(grid.plainValue(row,col) ?? ""))
      const width = contentWidth(head,values,col.minWidth,col.maxWidth)
      if (width!==table.getColumn(col.key)?.getSize()) headerCtx.resize(col.key,width)
    },
    move: (id, target, side) => {
      if (!layout.active) return grid.moveColumn(id, target, side)
      layout.move(id, !!shownColumns.find(c => c.key === target)?.pinned, target, side === "after")
    },
    resize: (id, width) => {
      if (!layout.active) return grid.resizeColumn(id, width)
      layout.resize(id, width)
    },
    bundles: localBundles.length ? {
      expand: expandAll,
      toggle: () => {
        setCollapsedGroups(new Set(expandAll ? [] : localBundles))
        if (!expandAll) {
          requests.current.clear()
          setExpanded(new Map())
        }
      },
    } : null,
    grid,
    filterFor: (key) => {
      const f = filterByCol.get(key)
      return f ? <HeaderFilterButton filter={f} counts={countsFor(f)} onApply={(v) => applyFilter(f.id, v)} /> : null
    },
    allSelected,
    selectionDisabled: snap.loading || !(dispatch ? snap.totalItems : snap.rows.length),
    someSelected,
    setAll,
    centerKeys,
    dragKey,
    setDragKey,
    setDropHint,
    setWidth: (key, w) => setWidthOverride((o) => ({ ...o, [key]: w })),
    clearWidth: (key, expected) =>
      setWidthOverride((o) => {
        if (!(key in o) || (expected !== undefined && o[key] !== expected)) return o
        const { [key]: _, ...rest } = o
        return rest
      }),
  }


  // 정렬·필터·페이지 처리는 이미 끝났다. 모든 행에 TanStack 행·셀 객체를 만들 필요가 없다.
  const rows = displayRows
  const bodyLayout = useMemo(() => table.getHeaderGroups()[0].headers.map(({ column }): BodyColumn => {
    const shift = offsets.get(column.id)
    const pinned = !!column.getIsPinned()
    return {
      id: column.id, width: column.getSize(), erp: column.columnDef.meta?.erp, pinned,
      lastPinned: pinned && column.getIsLastColumn("left"),
      style: { ...pinStyle(column), transform: shift ? `translateX(${shift}px)` : undefined },
    }
  }), [table, columns, columnPinning, widthOverride, offsets])
  const settings = useTableSettings()
  // 묶음 주문: 같은 묶음번호가 이어진 줄 중 맨 위만 체크박스, 나머지는 위 줄과 잇는 선. 링크 해제(주문분할) 버튼은 묶음에 하나.
  const { bundleLinks, orderStripes } = useMemo(() => {
    const bundleLinks: (BundlePos | null)[] = []
    const orderStripes: boolean[] = []
    let alternate = false
    const no = (i: number) => bundleKey(rows[i]?.entity.bundle_no) || null
    for (let i = 0; i < rows.length; ) {
      const b = no(i)
      let end = i + 1
      while (b !== null && end < rows.length && no(end) === b) end++
      const size = end - i
      for (let k = 0; k < size; k++) {
        orderStripes.push(alternate)
        bundleLinks.push(size < 2 ? null : { part: k === 0 ? "head" : k === size - 1 ? "last" : "child", index: k, size })
      }
      alternate = !alternate
      i = end
    }
    return { bundleLinks, orderStripes }
  }, [rows])
  const bundleIds = useMemo(
    () => {
      const remote = query ? expandableBundles(snap.rows) : []
      const ids = new Map(snap.rows.map((row, i) => [row.uid, remote[i] ?? ""]))
      return displayRows.map(row => {
        const id = bundleKey(row.entity.bundle_no)
        const local = grouped?.groups.get(id)
        if (local && local.length > 1) return local[0] === row ? id : ""
        return ids.get(row.uid) ?? ""
      })
    },
    [snap.rows, displayRows, grouped, query],
  )
  // 줄마다 묶음의 첫 줄 번호. 주문·상품은 묶음마다 번갈아 매긴 값이 바뀌는 곳에서 새 묶음이고, 나머지 표는 줄마다 한 묶음이다.
  const groupOf = useMemo(() => {
    const starts: number[] = []
    displayRows.forEach((r, i) => {
      const prev = displayRows[i - 1]
      const joined = !!prev && (grid.isOrderList
        ? orderStripes[i - 1] === orderStripes[i]
        : !!products && products.alternate.has(prev.uid) === products.alternate.has(r.uid))
      starts.push(joined ? starts[i - 1] : i)
    })
    return starts
  }, [displayRows, orderStripes, products, grid])
  const lastLayout = useRef<ReturnType<typeof rowPositions> | null>(null)
  const { positions: heights, rowCount } = useMemo(() => {
    const next = rowPositions(bundleIds.length, ROW_H, GROUP_GAP, EXTRA_H, groupOf,
      i => expanded.has(bundleIds[i]) && !collapsedGroups.has(bundleIds[i]))
    // 높이가 그대로면 이전 배열을 쓴다. 새 배열이면 가상 목록이 다시 재며 본문을 한 번 더 그린다.
    const last = lastLayout.current
    if (last && last.positions.length === next.positions.length &&
      next.positions.every((p, i) => p.height === last.positions[i].height && p.row === last.positions[i].row)) return last
    return lastLayout.current = next
  }, [bundleIds, expanded, collapsedGroups, groupOf])
  // Activity가 숨겨지는 동안 가상 표가 크기를 0으로 재더라도 복귀 위치를 보존한다.
  const offset = useRef({ top: 0, left: 0 })
  const virtualizerRef = useRef<Virtualizer<HTMLElement, Element>>(null)

  // 아래에 떠 있는 수정 안내 줄: 표를 밀지 않고 겹친다. 그 높이만큼 표 끝에 빈자리를 두어 마지막 행도 줄 위로 올릴 수 있게 한다.
  const [barSpace, setBarSpace] = useState(0)
  // 가로 스크롤 막대 높이(안내 줄을 그 위에 띄운다)
  const [scrollbarH, setScrollbarH] = useState(0)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setScrollbarH(Math.max(0, el.offsetHeight - el.clientHeight)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const saved = offset.current
    el.scrollTo(saved)
    // 숨김 해제 직후 가상 행 높이가 다시 계산되면 브라우저가 스크롤을 0으로 제한할 수 있다.
    const restore = requestAnimationFrame(() => el.scrollTo(saved))
    return () => {
      cancelAnimationFrame(restore)
      if (el.clientHeight) offset.current = { top: el.scrollTop, left: el.scrollLeft }
    }
  }, [])

  // 페이지가 바뀌면 맨 위로.
  const previousPage = useRef([snap.page, snap.pageSize])
  useEffect(() => {
    const [page, size] = previousPage.current
    if (page === snap.page && size === snap.pageSize) return
    previousPage.current = [snap.page, snap.pageSize]
    scrollRef.current?.scrollTo({ top: 0 })
  }, [snap.page, snap.pageSize])

  // 메모에서 이동한 행만 펼치고 강조한다. 업무 선택 상태는 그대로 둔다.
  useLayoutEffect(() => {
    if (!revealOrder) return
    const group = bundleKey(revealOrder.entity.bundle_no)
    setCollapsedGroups(prev => {
      if (!prev.has(group)) return prev
      const next = new Set(prev)
      next.delete(group)
      return next
    })
  }, [revealOrder])
  const targetIndex = revealOrder ? displayRows.findIndex(r => r.uid === revealOrder.uid) : -1
  useEffect(() => {
    if (!revealOrder || targetIndex < 0) return
    const frame = requestAnimationFrame(() => {
      virtualizerRef.current?.scrollToIndex(targetIndex, { align: "auto" })
      const row = scrollRef.current?.querySelector("tr[data-memo-target]")
      if (!row || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
      for (const cell of row.children) {
        const pseudoElement = cell.hasAttribute("data-corner") ? "::before" : undefined
        cell.animate([{ backgroundColor: "var(--info-fill)", offset: 0 },
          { backgroundColor: "var(--info-fill)", offset: 0.75 }, { backgroundColor: "var(--row-bg)" }], { duration: 2000, pseudoElement })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [revealOrder, targetIndex])

  // ---- 묶음 마우스 올림 ------------------------------------------------
  // 마우스를 올린 묶음의 줄에 data-hover를 직접 켠다. 상태로 두면 마우스를 옮길 때마다 표 전체를 다시 그린다.
  const hoverGroup = useRef<string | null>(null)
  const paintHover = () => scrollRef.current?.querySelectorAll<HTMLElement>("tr[data-group]")
    .forEach(tr => tr.toggleAttribute("data-hover", tr.dataset.group === hoverGroup.current))
  const hoverRow = (group: string | null) => {
    if (group === hoverGroup.current) return
    hoverGroup.current = group
    paintHover()
  }

  // ---- 우클릭 메뉴 ------------------------------------------------------
  // 우클릭은 선택이 아니라 대상 행의 처리다(grid.beginContext). 고른 행이 없을 때의 대상은 ERP에만 잠시 선택해 두고 화면에는 선택으로 보이지 않는다.
  // 작업 없이 닫으면 바로 풀고, 작업을 실행하면 ERP 창이 선택을 다시 읽을 수 있어 창이 닫힌 뒤 첫 조작 직전에 푼다.
  const [menu, setMenu] = useState<RowMenuState | null>(null)
  const rowContextRef = useRef(false)
  const menuActed = useRef(false)
  useEffect(() => {
    if (!snap.loading) return
    anchorRef.current = null
    rowContextRef.current = false
    if (!menu) return
    setMenu(null)
    if (!menuActed.current && grid.contextOnly()) grid.endContext()
  }, [grid, snap.loading, menu])
  useEffect(() => {
    // 숨은 임시 선택이 다음에 누르는 버튼이나 단축키의 대상에 섞이지 않게 먼저 푼다.
    const release = () => {
      if (menuActed.current && grid.contextOnly() && !dialogOpen()) grid.endContext()
    }
    window.addEventListener("pointerdown", release, true)
    window.addEventListener("keydown", release, true)
    return () => {
      window.removeEventListener("pointerdown", release, true)
      window.removeEventListener("keydown", release, true)
    }
  }, [grid])

  /** 분류 폴더가 있는 화면이고 분류를 바꿀 권한이 있는지 */
  const assignable = () => !!search?.isOnlineProductList && !!assignButton(search.view)
  const onDragStart = (e: React.DragEvent, row: ErpRow) => {
    // 칸 안의 입력칸·링크에서 시작한 끌기는 브라우저에 맡긴다.
    if ((e.target as Element) !== e.currentTarget) return
    const count = assignable() ? startCategoryDrag(grid, row) : 0
    if (!count) return e.preventDefault()
    trackDrag(e.dataTransfer, e.currentTarget, `마스터상품 ${count.toLocaleString()}개`, endCategoryDrag)
  }

  const buildMenu = (erpRow: ErpRow): RowMenuState => {
    const entries = grid.prepareContextMenu(erpRow)
    const after = grid.snapshot()
    const el = scrollRef.current
    let offscreen = after.hiddenSelected ?? 0
    if (el) {
      const headH = el.querySelector("thead")?.getBoundingClientRect().height ?? 36
      const top = el.scrollTop
      const bottom = top + el.clientHeight - headH
      const positions = new Map(displayRows.map((row, i) => [row.uid, heights[i].top]))
      after.rows.forEach(r => {
        if (!r.isSelected) return
        const y = positions.get(r.uid) ?? -ROW_H
        if (y < top || y + ROW_H > bottom) offscreen++
      })
    }
    const actions = rowActions(grid, erpRow, product, after)
    const base = { row: erpRow, ...actions, selected: after.selectedCount, offscreen, unit: gridNoun(grid).unit }
    if (dispatch) {
      const show = (section:"info"|"memo") => {
        onActivate(erpRow,section)
        if (detailCollapsed) onOpenDetail?.()
      }
      const ids = grid.selectedIds()
      return { ...base,
        detail: actions.detail ?? {label:"주문 상세",disabled:false,click:()=>show("info")},
        entries:[
          {kind:"item",text:"주문 메모",enabled:true,run:()=>show("memo")},
          {kind:"item",text:"관리번호 복사",enabled:!!ids.length,run:()=>{
            void navigator.clipboard.writeText(ids.join("\n")).catch(()=>notify("관리번호를 복사하지 못했습니다","브라우저의 클립보드 권한을 확인하세요."))
          }},
          ...(entries?.filter(e=>e.kind!=="item" || !/^(주문)?상세(보기)?$/.test(e.text.replace(/\s/g,""))) ?? []),
        ]}
    }
    const folders = search && assignable() ? search.categories() : null
    const masters = folders ? mastersFor(grid, erpRow) : []
    const assign = search && folders?.ready
      ? { count: masters.length, categories: folders.categories, run: (id: number) => assignToCategory(grid, search, masters, id) } : undefined
    return { ...base, assign, actions: readActionModel(grid),
      entries: actions.detail ? entries?.filter(e => e.kind !== "item" || !/^(주문|상품)?상세(보기)?$/.test(e.text.replace(/\s/g, ""))) ?? null : entries }

  }

  const onRowContextMenu = (erpRow: ErpRow) => {
    if (snap.loading || !grid.beginContext(erpRow)) return
    rowContextRef.current = true
    menuActed.current = false
    onActivate?.(erpRow)
    const next = buildMenu(erpRow)
    setMenu({ ...next, temporary: grid.contextOnly() })
  }

  const tableWidth = table.getTotalSize()

  // ---- 칸 포커스·편집 ------------------------------------------------------
  // 포커스는 (행 uid, 열 id)로 들고, DOM 포커스는 스크롤 상자(또는 입력칸)에 둔다. 가상 스크롤로 칸이 사라져도 키 입력이 끊기지 않게.
  const [focus, setFocus] = useState<Focus | null>(null)
  const [inlineEditing, setInlineEditing] = useState(false)
  // 상세 패널에 띄운 줄. 칸 포커스가 없으면 이 줄을 지금 보는 줄로 짙게 표시한다.
  const [activeUid, setActiveUid] = useState<string | null>(null)
  /** 상세 패널에 이 주문을 보인다. 칸 포커스가 다른 줄에 남아 있으면 지운다(「지금 보는 줄」 신호가 둘로 갈리지 않게). */
  const onActivate = (row: ErpRow, section?: "info" | "memo") => {
    if (!onActivateProp) return
    setActiveUid(row.uid)
    setFocus(f => (f && f.uid !== row.uid ? null : f))
    onActivateProp(row, section)
  }
  const [popover, setPopover] = useState<{ req: EditRequest; row: ErpRow } | null>(null)
  const [notice, setNotice] = useState<{ text: string; key: string } | null>(null)
  const noticeRef = useRef<Element | null>(null)
  const activateTimer = useRef(0)
  const editUnsupported = grid.isOrderList ? grid.orderEditUnsupported() : null
  const blockedFor = (row: ErpRow) => editUnsupported ?? (grid.isOrderList ? store.pendingReason(row.entity) : null)
  const kindFor = (row: ErpRow, col: string) => kindOf(grid, row, col, cellDraft, blockedFor(row))
  const entities = () => snap.rows.map((r) => r.entity)
  // 초안이 있을 때만 페이지를 색인한다. 스크롤할 때마다 같은 행을 다시 세지 않는다.
  const currentEntities = useMemo(() => {
    let page: Map<string, ErpRow["entity"]> | undefined
    return () => page ??= new Map(snap.rows.map(r => [String(r.entity.uniq), r.entity]))
  }, [snap])
  const leafIds = table.getVisibleLeafColumns().map((c) => c.id).filter(id => id !== BUNDLE_ID && id !== MEMO_ID)
  const rowIndex = (uid: string) => rows.findIndex((r) => r.uid === uid)
  const cellSel = (f: Focus) => `[data-cell="${CSS.escape(`${f.uid}|${f.col}`)}"]`

  const gridId = useId()
  const focusIndex = focus ? rowIndex(focus.uid) : -1
  const focusColumn = focus ? bodyLayout.findIndex(c => c.id === focus.col) : -1
  const editingKey = inlineEditing && focus && grid.isOrderList ? COLUMN_EDITS[focus.col]?.[0] : null
  const editingOrders = editingKey && focusIndex >= 0 ? editTargets(entities(), rows[focusIndex].entity, editingKey).length : 0
  const activeCell = focusIndex >= 0 && focusColumn >= 0 ? `${gridId}-${focusIndex}-${focusColumn}` : undefined

  // 조회·묶음 접기·열 숨기기로 칸이 사라지면 다음 방향키로 다시 시작할 수 있게 한다.
  useEffect(() => {
    if (focus && !activeCell) {
      setFocus(null)
      setInlineEditing(false)
    }
  }, [focus, activeCell])

  // 머리말 검색, 초기화, F5, 하단 갱신이 같은 편집 보호 규칙을 사용한다.
  useLayoutEffect(() => {
    const view = grid.gridEl.closest('[ui-view^="main."]')
    if (!view) return
    function guard(e: Event) {
      if (!scrollRef.current?.getClientRects().length) return
      if (snap.loading) return e.preventDefault()
      if (!inlineEditing && !popover && !pendingEdits) {
        if (!grid.isOrderList || !store.size) return
        const edited = new Set(store.list().map(d => d.uniq))
        if (!snap.rows.some(row => edited.has(String(row.entity.uniq)))) return
      }
      e.preventDefault()
      noticeRef.current = scrollRef.current
      setNotice({ text: "수정한 내용을 저장하거나 취소한 뒤 갱신하세요.", key: "refresh" })
    }
    view.addEventListener(beforeRefresh, guard)
    return () => view.removeEventListener(beforeRefresh, guard)
  }, [grid, snap.loading, snap.rows, inlineEditing, popover, pendingEdits, store])

  // 잠깐 보이는 안내(고칠 수 없는 이유)
  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 2500)
    return () => window.clearTimeout(t)
  }, [notice])

  const focusBox = () => scrollRef.current?.focus({ preventScroll: true })

  /** 칸이 보이도록 스크롤한다(위 머리칸·왼쪽 고정 열에 가리지 않게). */
  const reveal = (idx: number, colId: string) => {
    const el = scrollRef.current
    if (!el) return
    const headH = el.querySelector("thead")?.getBoundingClientRect().height ?? 36
    const top = heights[idx]?.top ?? idx * ROW_H
    if (top < el.scrollTop) el.scrollTop = top
    else if (headH + top + ROW_H > el.scrollTop + el.clientHeight - barSpace) el.scrollTop = headH + top + ROW_H - el.clientHeight + barSpace
    const col = table.getColumn(colId)
    if (!col || col.getIsPinned()) return
    const pinnedW = table.getLeftTotalSize()
    const left = pinnedW + col.getStart("center")
    const w = col.getSize()
    if (left - pinnedW < el.scrollLeft) el.scrollLeft = left - pinnedW
    else if (left + w > el.scrollLeft + el.clientWidth) el.scrollLeft = left + w - el.clientWidth
  }

  const moveTo = (idx: number, colId: string, opts: { edit?: boolean; activate?: "now" | "later" } = {}) => {
    const r = rows[idx]
    if (!r) return
    setFocus({ uid: r.uid, col: colId })
    setNotice(null)
    reveal(idx, colId)
    const k = colId === SELECT_ID ? null : kindFor(r, colId)
    const edit = !!opts.edit && (k?.kind === "inline" || k?.kind === "custom")
    setInlineEditing(edit)
    if (!edit) focusBox()
    window.clearTimeout(activateTimer.current)
    if (opts.activate === "now") onActivate?.(r)
    else activateTimer.current = window.setTimeout(() => onActivate?.(r), 150)
  }

  const move = (from: Focus, dr: number, dc: number, edit = false) => {
    const i = rowIndex(from.uid)
    const j = leafIds.indexOf(from.col)
    if (cellDraft && edit) {
      // Tab은 읽기 전용 열을 건너뛰고 다음 행까지 이동한다.
      const width = leafIds.length
      const step = dc || dr * width
      for (let n = i * width + j + step; n >= 0 && n < rows.length * width; n += step) {
        const index = Math.floor(n / width)
        const id = leafIds[n % width]
        if (cellDraft(rows[index], id)) return moveTo(index, id, { edit: true })
      }
      return moveTo(i, from.col)
    }
    const ni = Math.max(0, Math.min(rows.length - 1, i + dr))
    const nj = Math.max(0, Math.min(leafIds.length - 1, j + dc))
    moveTo(ni, leafIds[nj], { edit })
  }

  /** Enter·F2·더블클릭: 고치기 시작. */
  const startEdit = (f: Focus) => {
    const idx = rowIndex(f.uid)
    const r = rows[idx]
    if (!r || f.col === SELECT_ID || snap.loading) return
    const k = kindFor(r, f.col)
    if (k.kind === "none") {
      if (f.col === "widget") return
      const row = r
      if (grid.serviceKind) {
        onActivate?.(row)
        if (detailCollapsed) onOpenDetail?.()
        return
      }
      if (!grid.isOrderList && snap.selectedCount <= 1 && grid.stillAttached()) {
        const action = grid.templateButton(row, "widget", "수정") ?? grid.detailButton(row)
        if (action && !action.disabled) {
          if (product) watchDetailOpen(grid, row, true)
          return action.click(new MouseEvent("click"))
        }
      }
      noticeRef.current = scrollRef.current?.querySelector(cellSel(f)) ?? null
      setNotice({ text: "이 열은 직접 수정할 수 없습니다.", key: `${f.uid}|${f.col}|${Date.now()}` })
      return
    }
    const el = scrollRef.current?.querySelector(cellSel(f))
    if (k.kind === "blocked") {
      noticeRef.current = el ?? null
      setNotice({ text: k.reason, key: `${f.uid}|${f.col}|${Date.now()}` })
      return
    }
    onActivate?.(r)
    if (k.kind === "inline" || k.kind === "custom") setInlineEditing(true)
    else if (el) setPopover({ req: makeEditRequest(store, entities(), r.entity, k.keys, el), row: r })
  }

  const isCollapsed = (r: ErpRow) => !!grouped && collapsedGroups.has(bundleKey(r.entity.bundle_no))

  /** 체크박스 칸은 묶음 전체, 다른 칸은 그 행만 켜고 끈다. 접힌 묶음은 보이는 한 줄이 묶음 전체를 뜻한다. */
  const toggleSelect = (r: ErpRow, colId: string) => {
    if (snap.loading) return
    grid.endContext()
    anchorRef.current = r.uid
    const link = bundleLinks[rowIndex(r.uid)]
    if ((colId === SELECT_ID && (!link || link.part === "head")) || isCollapsed(r)) grid.toggleBundle(r)
    else grid.toggleRow(r)
  }

  const copyCell = (f: Focus) => {
    const r = rows[rowIndex(f.uid)]
    const col = r && f.col !== SELECT_ID ? shownColumns.find((c) => c.key === f.col) : undefined
    if (!r || !col) return
    const keys = grid.isOrderList && COLUMN_EDITS[col.key]
    const dirty = !!keys && keys.some((k) => store.changed(String(r.entity.uniq), k))
    const mobile = col.key === "order_tel" ? fallbackPhone(r.entity.order_tel, r.entity.order_htel) : null
    const text = cellDraft?.(r, col.key)?.value ?? (dirty ? editedText(store, r.entity, col.key) : mobile ?? cleanText(grid.plainValue(r, col)).trim())
    void navigator.clipboard?.writeText(text)
  }

  const onGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    // Ctrl(⌘)+A: 머리칸 체크박스와 같은 범위를 모두 고른다. 한글 입력 상태에서도 되도록 글자 대신 키 자리로 본다.
    if (e.code === "KeyA" && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      e.preventDefault()
      if (rows.length && leafIds.includes(SELECT_ID)) setAll(true)
      return
    }
    if (!focus) {
      if (rows.length && /^(Arrow|Home|End|Page|Enter|F2| )/.test(e.key)) {
        e.preventDefault()
        moveTo(0, leafIds[1] ?? SELECT_ID)
      }
      return
    }
    const page = Math.max(1, Math.floor((scrollRef.current?.clientHeight ?? ROW_H * 10) / (ROW_H + GROUP_GAP)) - 2)
    const mod = e.ctrlKey || e.metaKey
    switch (e.key) {
      case "ArrowUp":
        e.preventDefault()
        return move(focus, mod ? -rows.length : -1, 0)
      case "ArrowDown":
        e.preventDefault()
        return move(focus, mod ? rows.length : 1, 0)
      case "ArrowLeft":
        e.preventDefault()
        return move(focus, 0, mod ? -leafIds.length : -1)
      case "ArrowRight":
        e.preventDefault()
        return move(focus, 0, mod ? leafIds.length : 1)
      case "Home":
        e.preventDefault()
        return mod ? moveTo(0, focus.col) : move(focus, 0, -leafIds.length)
      case "End":
        e.preventDefault()
        return mod ? moveTo(rows.length - 1, focus.col) : move(focus, 0, leafIds.length)
      case "PageUp":
        e.preventDefault()
        return move(focus, -page, 0)
      case "PageDown":
        e.preventDefault()
        return move(focus, page, 0)
      case "Tab": {
        const j = leafIds.indexOf(focus.col) + (e.shiftKey ? -1 : 1)
        if (j < 0 || j >= leafIds.length) return // 표 밖으로 나간다
        e.preventDefault()
        return move(focus, 0, e.shiftKey ? -1 : 1)
      }
      case "Enter":
      case "F2": {
        e.preventDefault()
        if (focus.col === SELECT_ID) {
          const r = rows[rowIndex(focus.uid)]
          if (r) toggleSelect(r, focus.col)
          return
        }
        return startEdit(focus)
      }
      case " ": {
        e.preventDefault()
        const r = rows[rowIndex(focus.uid)]
        if (r) toggleSelect(r, focus.col)
        return
      }
      case "c":
      case "C":
        if (mod && !getSelection()?.toString()) {
          e.preventDefault()
          copyCell(focus)
        }
        return
    }
  }

  /** 칸 누르기: 포커스·상세 패널. Shift는 범위 선택, Ctrl(⌘)은 그 행 선택 켜고 끄기. 그냥 누르면 선택은 그대로. */
  const onCellClick = (e: React.MouseEvent, r: ErpRow, colId: string) => {
    if (snap.loading && (colId === SELECT_ID || e.shiftKey || e.ctrlKey || e.metaKey)) return
    const idx = rowIndex(r.uid)
    if (e.shiftKey && anchorRef.current) {
      const a = rowIndex(anchorRef.current)
      grid.endContext()
      if (a >= 0) grid.selectRows(rows.slice(Math.min(a, idx), Math.max(a, idx) + 1).flatMap(row => isCollapsed(row) ? grid.bundleRows(row) : [row]))
    } else if (e.ctrlKey || e.metaKey) {
      toggleSelect(r, colId)
    } else {
      anchorRef.current = r.uid
    }
    moveTo(idx, colId, { activate: "now" })
  }

  const api: RowApi = {
    onDragStart,
    onRowContextMenu,
    onCellClick,
    selectRow: (row, f) => {
      if (snap.loading) return
      onActivate(row)
      toggleSelect(row, f.col)
      setFocus(f)
      focusBox()
    },
    hasAnchor: () => !!anchorRef.current,
    startEdit,
    commitEdit: (row, col, value, mv) => {
      if (cellDraft) cellDraft(row, col)?.commit(value)
      else {
        const k = COLUMN_EDITS[col][0]
        if (value !== store.value(row.entity, k)) applyEdit(store, entities(), row.entity, { [k]: value })
      }
      if (mv) move({ uid: row.uid, col }, mv.dr, mv.dc, true)
      else {
        setInlineEditing(false)
        focusBox()
      }
    },
    cancelEdit: () => {
      setInlineEditing(false)
      focusBox()
    },
    openMemo: (row, expand) => {
      window.clearTimeout(activateTimer.current)
      onActivate(row, "memo")
      if (expand && detailCollapsed) onOpenDetail?.()
    },
    toggleGroup: (id) => setCollapsedGroups(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    }),
    toggleBundle,
  }
  const rowApi = useRef(api)
  useLayoutEffect(() => { rowApi.current = api })

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      {/* 위: 요약 · 도구 줄 */}
      <TableToolbar
        layoutSettings={(grid.isOrderList || product) && <OrderLayoutSettings model={layout} />}
        tools={typeof tools === "function" ? tools(contextOnly ? 0 : snap.selectedCount) : tools}
        leading={leading}
        source={toolbar}
        clearSelection={() => setAll(false)}
        summary={selectionSummary(grid, snap, dispatch, contextOnly)}
        onShowOriginal={onShowOriginal}
        onOpenDetail={detailCollapsed ? onOpenDetail : undefined}
        filters={
          search && (
            <FilterChips
              filters={filters}
              visibleColumns={new Set(shownColumns.map((c) => c.key))}
              counts={countsFor}
              onApply={applyFilter}
              onClearAll={() => search.clearFilters()}
            />
          )
        }
      />

      {/* 가운데: 표(수정 안내 줄은 표 아래쪽에 겹쳐 뜬다) */}
      <div className="relative flex min-h-0 flex-1 flex-col">
      <ContextMenu modal={false} onOpenChange={(open) => {
        if (open) return
        setMenu(null)
        if (!menuActed.current) grid.endContext()
      }}>
      <ContextMenuTrigger asChild>
      <div
        ref={scrollRef}
        tabIndex={0}
        role="grid"
        data-loading={String(snap.loading)}
        aria-label={grid.serviceKind === "work" ? "작업 표" : grid.serviceKind === "inquiry" ? "문의 표" : product ? "상품 표 (Enter·F2로 고치기)" : grid.isOrderList ? "주문 표 (방향키로 칸 이동, Enter·F2로 고치기, Space로 선택, Ctrl+A로 전체 선택)" : "목록 표"}
        aria-rowcount={rowCount}
        aria-activedescendant={activeCell}
        aria-multiselectable
        aria-busy={snap.loading}
        aria-colcount={columns.length}
        onKeyDown={onGridKeyDown}
        // 옆으로 밀었을 때만 고정 열 경계선을 보인다(data-scrolled-x). 리액트가 다루지 않는 속성이라 직접 켠다.
        onScroll={({ currentTarget: el }) => {
          if (el.clientHeight) offset.current = { top: el.scrollTop, left: el.scrollLeft }
          el.toggleAttribute("data-scrolled-x", el.scrollLeft > 0)
        }}
        className={cn("relative min-h-0 flex-1 overflow-auto outline-none [&>[data-slot=table-container]]:overflow-visible",
          !activeCell && "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring")}
        onContextMenu={(e) => {
          // 행에서 시작한 우클릭만 메뉴를 연다(preventDefault하면 Radix가 열지 않는다).
          if (!rowContextRef.current) e.preventDefault()
          rowContextRef.current = false
        }}
      >
        <Table role="presentation" className="table-fixed border-separate border-spacing-0 text-table" style={{ width: tableWidth }}
          onDragOver={e=>{
            if (!dragKey) return
            const next = targetAt(e.currentTarget,e.clientX)
            if (next) { e.preventDefault(); e.dataTransfer.dropEffect="move" }
            if (next?.key!==dropHint?.key || next?.side!==dropHint?.side) setDropHint(next)
          }}
          onDragLeave={e=>{
            if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setDropHint(null)
          }}
          onDrop={e=>{
            if (!dragKey) return
            e.preventDefault()
            const target = targetAt(e.currentTarget,e.clientX)
            if (target) headerCtx.move(dragKey,target.key,target.side)
            setDragKey(null)
            setDropHint(null)
          }}>
          <TableHeader role="rowgroup" className="[&_tr]:border-b-0">
            {table.getHeaderGroups().map((hg) => (
              <TableRow role="row" aria-rowindex={1} key={hg.id} className="hover:bg-transparent">
                {hg.headers.map((h) => (
                  <HeaderCell key={h.id} header={h} ctx={headerCtx} />
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <VirtualBody count={rows.length} heights={heights} offset={offset} virtualizerRef={virtualizerRef}
            columns={bodyLayout} viewport={dragKey ? 0 : viewport} focus={focus} focusIndex={focusIndex} tail={barSpace} onHover={hoverRow}
            onRendered={hasRows => {
              paintHover()
              if (!snap.loading && (hasRows || !snap.rows.length)) screenTiming.result(grid.gridEl, !hasRows)
            }}
            renderRow={(index, cells, focusedCells) => {
              const erpRow = rows[index]
              const branch = products?.branches.get(erpRow.uid)
              const group = groupOf[index]
              const bundle = bundleIds[index]
              const local = grouped?.groups.get(bundle)
              const hasLocal = !!local && local.length > 1
              const link = bundleLinks[index]
              // 체크박스 하나가 맡는 행들. 일부만 선택됐는지 표시한다.
              const mates = hasLocal ? local : link?.part === "head" ? rows.slice(index, index + link.size) : null
              const extra = hasLocal ? undefined : expanded.get(bundle)
              return (
                <OrderRow key={erpRow.uid} api={rowApi} grid={grid} store={store} row={erpRow}
                  loading={snap.loading} rowNumber={heights[index].row} activeCell={focusIndex === index ? activeCell : undefined}
                  version={version} storeVersion={storeVersion} cells={focus?.uid === erpRow.uid ? focusedCells : cells} colSpan={columns.length} dragKey={dragKey}
                  group={group} groupStart={group === index} groupEnd={groupOf[index + 1] !== group}
                  // 줄 사이에는 선을 긋지 않고, 묶음 사이를 띄우고 한 묶음씩 번갈아 옅은 면을 넣어 나눈다. 묶음이 없는 표는 줄마다 번갈아 넣는다.
                  striped={grid.isOrderList ? orderStripes[index] : products ? products.alternate.has(erpRow.uid) : index % 2 === 1}
                  draggable={!snap.loading && !!search?.isOnlineProductList}
                  link={link} bundle={bundle} hasLocal={hasLocal} extra={extra}
                  opened={hasLocal ? !collapsedGroups.has(bundle) : !!extra}
                  partial={!contextOnly && !!mates && mates.some(r => r.isSelected) && !mates.every(r => r.isSelected)}
                  branch={branch} closed={!!branch && collapsedGroups.has(branch.id)}
                  // 지금 보고 있는 줄: 고른 칸이 있는 줄, 없으면 상세 패널에 띄운 줄.
                  selected={!contextOnly && erpRow.isSelected} current={(focus?.uid ?? activeUid) === erpRow.uid} active={erpRow.uid === activeUid}
                  target={erpRow.uid === revealOrder?.uid} stop={grid.isOrderList ? stopMark(erpRow.entity, stops) : undefined} focusCol={focus?.uid === erpRow.uid ? focus.col : null}
                  editing={inlineEditing && focus?.uid === erpRow.uid} editingOrders={focusIndex === index ? editingOrders : 0}
                  extraWidth={extra ? Math.min(tableWidth, viewport || 480) : 0}
                  product={product} productTable={!!products} productLinks={productLinks} productQuery={!!productQuery} inquiry={inquiry}
                  editUnsupported={blockedFor(erpRow)} cellDraft={cellDraft} settings={settings} match={match} sellers={showSellers ? sellers : null}
                />
              )
            }} />
        </Table>
        {snap.rows.length === 0 &&
          (snap.loading ? (
            // 불러오는 동안: 열 머리 아래에 행 자리표시(데이터가 오면 그 자리에 행이 들어온다).
            <div className="pointer-events-none absolute inset-x-0 top-9 bottom-0 overflow-hidden bg-background">
              <SkeletonRows count={32} />
            </div>
          ) : (
            <div className="absolute inset-x-0 top-24 flex justify-center text-center">
              {grid.failure ? <LoadFailed reload={grid.failure.reload}>{grid.failure.message}</LoadFailed> : <EmptyState search={search} loading={false}
                subject={grid.serviceKind === "work" ? "작업이" : grid.serviceKind === "inquiry" ? "문의가" : product ? "상품이" : grid.isOrderList ? "주문이" : "항목이"} />}
            </div>
          ))}
      </div>
      </ContextMenuTrigger>
      <RowContextMenuContent
        menu={snap.loading ? null : menu}
        onAction={() => { menuActed.current = true }}
        onSelectOnly={() => {
          if (snap.loading || !menu) return
          grid.selectOnly(menu.row)
          setMenu(buildMenu(menu.row))
        }}
        onShowOriginal={onShowOriginal}
      />
      </ContextMenu>

      {renderBar ? renderBar({ bottom: scrollbarH + 12, onSpace: setBarSpace }) : grid.isOrderList && !cellDraft &&
        <EditBar grid={grid} sheet={scrollRef} store={store} currentEntities={currentEntities} bottom={scrollbarH + 12} onSpace={setBarSpace} />}
      </div>

      {notice && <CellBubble key={notice.key} anchor={noticeRef} text={notice.text} />}

      {popover && (
        <CellEditor
          req={popover.req}
          searchAddress={(keyword, page) => grid.searchAddress(keyword, page)}
          onCancel={() => {
            setPopover(null)
            focusBox()
          }}
          onApply={(values) => {
            applyEdit(store, entities(), popover.row.entity, values)
            setPopover(null)
            focusBox()
          }}
        />
      )}

      {/* 아래: 페이지 */}
      <TablePager disabled={snap.loading} page={snap.page} totalPages={snap.totalPages} pageSize={snap.pageSize} pageSizes={snap.pageSizes}
        onPage={(page) => grid.seek(page)} onPageSize={(size) => grid.setPageSize(size)}>
        {search && <div className="ml-auto shrink-0 @[630px]:absolute @[630px]:left-1/2 @[630px]:-translate-x-1/2">
          <RefreshButton at={grid.refreshedAt} search={search} loading={snap.loading} />
        </div>}
      </TablePager>
    </div>
  )
}
