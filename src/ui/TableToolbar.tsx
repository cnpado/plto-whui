/*
 * 표 위 도구 줄: 선택·합포장 요약 / ERP 표 버튼(작업·엑셀…) / 배송처 일괄지정·데이터 정렬 / 원래 표 보기·표 설정.
 * ERP 「노출항목설정」은 도구 줄에 두지 않고 표 설정(톱니) 창 안에 둔다.
 * 새 화면 틀에서는 ERP 도구 줄을 숨기고 여기서 다시 그린다(erp-toolbar). 원래 화면에서는 요약만 둔다.
 * 컨트롤은 28px(표 안 도구 줄).
 */
import { useEffect, useState, type ComponentType, type ReactNode } from "react"
import {
  ArrowUpDown,
  ChevronDown,
  FileSpreadsheet,
  Gift,
  Loader2,
  PanelRightOpen,
  Puzzle,
  Undo2,
  Warehouse,
  Zap,
  type LucideProps,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { useShellMode } from "@/lib/shell-mode"
import type { ErpGrid, ErpSnapshot } from "@/bridge/erp-grid"
import { TableSettingsButton } from "@/ui/TableSettings"
import { readToolbar, toolbarRow, watchToolbar, type ToolEntry, type ToolGroup, type ToolbarSnapshot } from "@/bridge/erp-toolbar"

const ICONS: [RegExp, ComponentType<LucideProps>][] = [
  [/^작업/, Zap],
  [/엑셀/, FileSpreadsheet],
  [/추가 ?기능/, Puzzle],
  [/사은품/, Gift],
  [/배송처/, Warehouse],
  [/정렬/, ArrowUpDown],
]
/** 표 설정 창으로 옮기는 ERP 버튼 */
const isColumnSetting = (g: ToolGroup) => /노출항목/.test(g.label)
const iconOf = (label: string) => ICONS.find(([re]) => re.test(label))?.[1]

function useErpToolbar(grid: ErpGrid, enabled: boolean): ToolbarSnapshot {
  const empty: ToolbarSnapshot = { left: [], right: [], bundle: null }
  const [snap, setSnap] = useState<ToolbarSnapshot>(empty)
  useEffect(() => {
    if (!enabled) return setSnap(empty)
    const row = toolbarRow(grid.gridEl)
    const read = () => setSnap(readToolbar(row))
    read()
    return row ? watchToolbar(row, read) : undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid, enabled])
  return snap
}

export function TableToolbar({
  layoutSettings,
  grid,
  snap,
  onShowOriginal,
  onOpenDetail,
  filters,
}: {
  layoutSettings?: ReactNode
  grid: ErpGrid
  snap: ErpSnapshot
  onShowOriginal?: () => void
  /** 걸린 열 머리 필터 칩 */
  filters?: ReactNode
  /** 상세 패널이 접혀 있을 때만 준다. */
  onOpenDetail?: () => void
}) {
  const shell = useShellMode()
  const tb = useErpToolbar(grid, shell)
  const masters = snap.selectedMasters ?? 0
  const openLabel = grid.serviceKind === "work" ? "작업 결과 열기" : grid.serviceKind === "inquiry" ? "문의 상세 열기" : "주문 상세 열기"
  const right = tb.right.filter((g) => !isColumnSetting(g))
  const columnSetting = tb.right.find(isColumnSetting) ?? null

  return (
    <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-1.5 gap-y-1 border-b px-3 py-1.5">
      <p className="mr-2 flex items-center gap-1 whitespace-nowrap text-muted-foreground tabular-nums">
        선택 <b className={cn("font-semibold", snap.selectedCount > 0 ? "text-brand" : "text-foreground")}>{snap.selectedCount.toLocaleString()}</b>
        {masters > 0 ? (
          <span>건 (마스터 {masters} · 쇼핑몰 {snap.selectedCount - masters})</span>
        ) : (
          <>
            <span className="text-subtle-foreground">/</span>
            <span><b className="font-semibold text-foreground">{snap.totalItems.toLocaleString()}</b>건</span>
          </>
        )}
        {!!snap.hiddenSelected && <span className="text-warning-fg">숨김 {snap.hiddenSelected}건 포함</span>}
        {snap.selectedCount > 0 && (
          <button type="button" className="ml-1 cursor-pointer rounded px-1.5 py-1 text-label hover:bg-field-hover"
            disabled={snap.loading} onClick={() => grid.setAllSelected(false)}>전체 선택 해제</button>
        )}
        {tb.bundle && (
          <span className="ml-1.5">
            합포장 <b className={cn("font-semibold", tb.bundle.selected !== "0" ? "text-brand" : "text-foreground")}>{tb.bundle.selected}</b>
            <span className="text-subtle-foreground"> / </span>
            <b className="font-semibold text-foreground">{tb.bundle.total}</b>
          </span>
        )}
        {snap.loading && <Loader2 className="ml-1 size-3.5 animate-spin" aria-label="불러오는 중" />}
      </p>
      {grid.serviceKind !== "inquiry" && filters}
      {tb.left.filter(g => grid.serviceKind !== "inquiry" || snap.selectedCount > 0 ||
        !["btn-confirm", "btn-answer", "btn-send", "btn-delete"].includes(g.el.id)).map((g) => (
        <ToolButton key={g.label} group={g} />
      ))}
      {grid.serviceKind === "inquiry" && filters}
      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        {right.map((g) => (
          <ToolButton key={g.label} group={g} align="end" />
        ))}
        {right.length > 0 && <span className="mx-1 h-4 w-px bg-border" aria-hidden />}
        {onShowOriginal && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onShowOriginal} title="ERP 원래 표로 보기">
          <Undo2 /> 원래 표
        </Button>}
        <TableSettingsButton layoutSettings={layoutSettings} columnSetting={columnSetting} />
        {onOpenDetail && (
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={onOpenDetail} title={openLabel} aria-label={openLabel}>
            <PanelRightOpen />
          </Button>
        )}
      </div>
    </div>
  )
}

function ToolButton({ group: g, align = "start" }: { group: ToolGroup; align?: "start" | "end" }) {
  const I = iconOf(g.label)
  if (!g.items) {
    return (
      <Button variant="outline" size="sm" disabled={g.disabled} onClick={() => g.el.click()}>
        {I && <I />}
        {g.label}
      </Button>
    )
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={g.disabled || g.items.length === 0}>
          {I && <I />}
          {g.label}
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="max-h-[min(480px,var(--radix-dropdown-menu-content-available-height))] min-w-48">
        <Entries items={g.items} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Entries({ items }: { items: ToolEntry[] }) {
  return items.map((e, i) => {
    switch (e.kind) {
      case "separator":
        return <DropdownMenuSeparator key={i} />
      case "header":
        return <DropdownMenuLabel key={i}>{e.label}</DropdownMenuLabel>
      case "sub":
        return (
          <DropdownMenuSub key={i}>
            <DropdownMenuSubTrigger>{e.label}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <Entries items={e.items} />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )
      default:
        return (
          <DropdownMenuItem key={i} disabled={e.disabled} onSelect={() => e.el.click()}>
            {e.label}
          </DropdownMenuItem>
        )
    }
  })
}
