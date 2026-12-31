/*
 * 표 위 도구 줄: 선택·합포장 요약 / 필터 · (분류하지 못한 ERP 묶음) / 처리 버튼(선택 없이도 쓰는 것) · 메시지·엑셀·규칙 관리 · 데이터 정렬 · 선택 처리 입구 / 원래 표 보기·표 설정.
 * ERP 도구 줄의 작업은 결에 따라 자리를 나눈다(action-model.ts):
 *   고른 행에 하는 것은 「선택한 n건 처리 ▾」, 파일은 「엑셀 ▾」, 규칙·도구 창은 「규칙 관리 ▾」,
 *   선택 없이도 보낼 수 있는 메시지(SMS·알림톡)는 잘 쓰지 않아 늘 ⋯ 안에 둔다. 표에 없는 작업은 ERP 묶음 그대로 남긴다.
 * ERP 「노출항목설정」「데이터 정렬」은 도구 줄에 두지 않고 표 설정(톱니) 창 안에 둔다.
 * 새 화면 틀에서는 ERP 도구 줄을 숨기고 여기서 다시 그린다(erp-toolbar). 원래 화면에서는 요약만 둔다.
 * 컨트롤은 28px(표 안 도구 줄).
 * 한 줄에 다 들어가지 않으면(상세 패널을 연 좁은 폭) 오른쪽 메뉴 묶음을 ⋯ 메뉴 하나로 접어 두 줄이 되지 않게 한다.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from "react"
import { DispatchGrid } from "@/bridge/dispatch"
import { DispatchToolbarActions } from "./DispatchFlow"
import {
  ArrowUpDown,
  ChevronDown,
  FileSpreadsheet,
  Gift,
  Loader2,
  MessageSquareText,
  Ellipsis,
  PanelRightOpen,
  Puzzle,
  Settings2,
  Undo2,
  Warehouse,
  Zap,
  type IconProps,
} from "@/components/icons"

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
import { cn, formatCount } from "@/lib/utils"
import { useShellMode } from "@/lib/shell-mode"
import type { ErpGrid, ErpSnapshot } from "@/bridge/erp-grid"
import { readToolButtons } from "@/bridge/erp-search"
import { KIND_LABEL, rowActionNeed } from "@/bridge/row-actions"
import { TableSettingsButton } from "@/ui/TableSettings"
import { ActionMenuButton, ActionSubMenu, ProductSendButton, SelectionActionsButton } from "@/ui/SelectionActions"
import { buildActionModel, gridNoun, hasSelectionActions, type ActionItem } from "@/ui/action-model"
import { readToolbar, toolbarRow, watchToolbar, type ToolEntry, type ToolGroup, type ToolbarSnapshot } from "@/bridge/erp-toolbar"

const ICONS: [RegExp, ComponentType<IconProps>][] = [
  [/^작업/, Zap],
  [/엑셀/, FileSpreadsheet],
  [/추가 ?기능/, Puzzle],
  [/사은품/, Gift],
  [/배송처/, Warehouse],
  [/정렬/, ArrowUpDown],
]
/** 선택 사항인 처리 버튼은 선택이 없을 때 전체에 동작함을 알린다. */
const actionTitle = (label: string) =>
  rowActionNeed(label) === "optional" ? "선택한 행이 있으면 그 행에, 없으면 조건에 맞는 전체에 동작합니다." : undefined
const iconOf = (label: string) => ICONS.find(([re]) => re.test(label))?.[1]

interface KindMenu {
  label: string
  icon: ComponentType<IconProps>
  items: ActionItem[]
}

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
  tools,
  grid,
  snap,
  clearSelection,
  onShowOriginal,
  onOpenDetail,
  filters,
}: {
  layoutSettings?: ReactNode
  /** 이 화면만의 버튼. 접히지 않게 처리 버튼과 함께 둔다. */
  tools?: ReactNode
  grid: ErpGrid
  snap: ErpSnapshot
  clearSelection: () => void
  onShowOriginal?: () => void
  /** 걸린 열 머리 필터 칩 */
  filters?: ReactNode
  /** 상세 패널이 접혀 있을 때만 준다. */
  onOpenDetail?: () => void
}) {
  const shell = useShellMode()
  const dispatch = grid instanceof DispatchGrid
  const tb = useErpToolbar(grid, shell && !dispatch)
  const count = snap.selectedCount
  const masters = snap.selectedMasters ?? 0
  const openLabel = grid.serviceKind === "work" ? "작업 결과 열기" : grid.serviceKind === "inquiry" ? "문의 상세 열기" : "주문 상세 열기"
  const view = grid.gridEl.closest<HTMLElement>('[ui-view^="main."]')
  const headerTools = shell && view && !dispatch ? readToolButtons(view) : []
  const { noun, unit } = gridNoun(grid)
  const model = buildActionModel(headerTools, tb, noun)
  // 합포장은 주문에만 있다. 상품 화면에도 플토가 0건으로 보낸다.
  const bundle = model.noun === "상품" ? null : tb.bundle
  // ERP 머리말의 처리 버튼 중 선택 없이도 쓰는 것(출고지시·발주서 발송·중복의심 주문…)은 늘 보이게 오른쪽 묶음 맨 앞에 둔다.
  // 선택이 꼭 필요한 것은 선택 처리 메뉴에만 있다.
  const stageTools = headerTools.filter((t) => rowActionNeed(t.label) !== "required")
  // 연락은 선택 없이도 보낼 수 있는 것(SMS·알림톡 발송)이 있을 때만 늘 보이는 자리에 둔다.
  const contact = model.selection.contact.some((i) => i.info.need === "optional") ? model.selection.contact : []
  // 늘 보이는 메뉴(엑셀·규칙 관리)와, 잘 쓰지 않아 늘 ⋯ 안에 두는 메뉴(메시지). 좁아지면 모두 ⋯로 접는다.
  const menus: KindMenu[] = [
    { label: KIND_LABEL.file, icon: FileSpreadsheet, items: model.file },
    { label: KIND_LABEL.manage, icon: Settings2, items: model.manage },
  ].filter((m) => m.items.length > 0)
  const overflow: KindMenu[] = [{ label: "메시지", icon: MessageSquareText, items: contact }].filter((m) => m.items.length > 0)
  const folded = collapsedMenus(menus, overflow)
  const hasRight = menus.length > 0 || overflow.length > 0
  const { rowRef, endRef, firstRef, collapsed } = useCollapseOnWrap(
    [!!count, !!masters, !!snap.hiddenSelected, ...stageTools.map((t) => t.label), ...menus.map((m) => m.label + m.items.length), ...overflow.map((m) => m.label)].join("|"))

  return (
    <div ref={rowRef} className={cn("flex min-h-11 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 py-1", !shell && "px-3")}>
      <p ref={firstRef} className="mr-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 whitespace-nowrap text-table text-muted-foreground tabular-nums">
        <span>선택 <b className={cn("font-semibold", count > 0 && "text-foreground")}>{formatCount(count)}</b>
          <span className="mx-1 text-subtle-foreground">/</span>
          <b className="font-semibold text-foreground">{formatCount(snap.totalItems)}</b>{unit}
        </span>
        {masters > 0 && <span>마스터 {formatCount(masters)} · 쇼핑몰 {formatCount(count - masters)}</span>}
        {bundle && <span>합포장 <b className={cn("font-semibold", bundle.selected !== "0" && "text-foreground")}>{formatCount(bundle.selected)}</b>건</span>}
        {!!snap.hiddenSelected && <span className="text-warning-fg">
          {dispatch ? "다른 페이지" : "숨긴 행"} {formatCount(snap.hiddenSelected)}{unit} 포함
        </span>}
        {masters > 0 && count > masters && (
          <Button variant="ghost" size="xs" disabled={snap.loading} title="쇼핑몰 상품만 선택 상태로 남깁니다" onClick={() => grid.deselectMasters()}>마스터 제외</Button>
        )}
        {count > 0 && <Button variant="ghost" size="xs" disabled={snap.loading} onClick={clearSelection}
          title={`선택한 ${noun} ${formatCount(count)}${unit} 모두 해제`}>선택 해제</Button>}
        {snap.loading && <Loader2 className="ml-1 size-4 motion-safe:animate-spin" aria-label="불러오는 중" />}
      </p>
      {filters}
      {dispatch && <DispatchToolbarActions.Consumer>{actions => actions}</DispatchToolbarActions.Consumer>}
      {model.leftover.map((g) => <ToolButton key={g.label} group={g} />)}
      <div ref={endRef} className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
        {dispatch && <DispatchTools grid={grid} count={count} />}
        {tools}
        {/* 처리 버튼은 접히지 않게 결별 메뉴(메시지…) 왼쪽에 둔다. */}
        {stageTools.map((t) => (
          <Button key={t.label} variant="outline" size="sm" disabled={t.disabled} title={actionTitle(t.label)} onClick={() => t.el.click()}>
            {t.label}
            {t.badge && t.badge !== "0" && <span className="rounded-full bg-warning-fill px-2 text-caption font-medium text-warning-fg tabular-nums">{t.badge}</span>}
          </Button>
        ))}
        {model.file.some(item => item.label === "통합 엑셀 다운") &&
          <Button variant="outline" size="sm" onClick={() => window.dispatchEvent(new Event("whui:shipments"))}>송장 등록</Button>}
        {!collapsed && menus.map((m) => <ActionMenuButton key={m.label} label={m.label} icon={m.icon} items={m.items} count={count} />)}
        {(collapsed ? folded : overflow).length > 0 && <MoreTools menus={collapsed ? folded : overflow} count={count} />}
        {/* 선택 처리는 접혀도 늘 보이게 결별 메뉴 다음(맨 오른쪽 끝 묶음 앞)에 둔다. */}
        {!dispatch && model.noun === "상품" && <ProductSendButton model={model} count={count} loading={snap.loading} />}
        {!dispatch && <SelectionActionsButton grid={grid} model={model} count={count} loading={snap.loading} />}
        {onShowOriginal && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onShowOriginal} title="플토 원래 표로 보기">
          <Undo2 /> 원래 표
        </Button>}
        <TableSettingsButton layoutSettings={layoutSettings} columnSetting={model.columnSetting} sortTools={model.view} />
        {onOpenDetail && (
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={onOpenDetail} title={openLabel} aria-label={openLabel}>
            <PanelRightOpen />
          </Button>
        )}
      </div>
    </div>
  )
}

/**
 * 오른쪽 묶음(endRef)이 첫 줄(firstRef)보다 아래로 내려가면 접는다. 접었을 때의 폭을 기억해 두고,
 * 그보다 넓어지면 다시 펼쳐 본다(펼쳐서 또 넘치면 다시 접힌다). 버튼 구성이 바뀌면(key) 처음부터 다시 잰다.
 */
function useCollapseOnWrap(key: string) {
  const rowRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const firstRef = useRef<HTMLParagraphElement>(null)
  const [collapsed, setCollapsed] = useState(false)
  const tooNarrowAt = useRef(0)

  useEffect(() => {
    tooNarrowAt.current = 0
    setCollapsed(false)
  }, [key])

  useLayoutEffect(() => {
    const row = rowRef.current
    if (!row) return
    const check = () => {
      const end = endRef.current, first = firstRef.current
      if (!end || !first) return
      const width = row.clientWidth
      if (!collapsed) {
        if (end.offsetTop > first.offsetTop + 4) {
          tooNarrowAt.current = width
          setCollapsed(true)
        }
      } else if (width > tooNarrowAt.current) {
        setCollapsed(false)
      }
    }
    check()
    const ro = new ResizeObserver(check)
    ro.observe(row)
    return () => ro.disconnect()
  }, [collapsed, key])

  return { rowRef, endRef, firstRef, collapsed }
}

function DispatchTools({grid,count}: {grid: DispatchGrid; count:number}) {
  const [notice, notify] = useState("")
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => notify(""), 3000)
    return () => clearTimeout(timer)
  }, [notice])
  async function copy() {
    const ids = grid.selectedIds()
    if (!ids.length) return
    try {
      await navigator.clipboard.writeText(ids.join("\n"))
      notify(ids.length + "건 복사 완료")
    } catch { notify("클립보드 권한을 확인하세요.") }
  }
  return <>
    {notice && <span role="status">{notice}</span>}
    <Button size="sm" variant="outline" disabled={!count} onClick={copy}>관리번호 복사</Button>
  </>
}

const collapsedMenus = (menus: KindMenu[], overflow: KindMenu[]) => [...menus, ...overflow]

/** ⋯ 메뉴: 늘 넣어 두는 메뉴(메시지), 좁아지면 엑셀·규칙 관리까지. 각 메뉴는 하위 메뉴로. */
function MoreTools({ menus, count }: { menus: KindMenu[]; count: number }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm" aria-label="표 도구 더 보기" title={menus.map((m) => m.label).join(" · ")}>
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {menus.map((m) => <ActionSubMenu key={m.label} label={m.label} icon={m.icon} items={m.items} count={count} />)}
      </DropdownMenuContent>
    </DropdownMenu>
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
          <ChevronDown className="size-4 text-muted-foreground" />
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
