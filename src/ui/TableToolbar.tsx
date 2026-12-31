import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { ArrowUpDown, FileSpreadsheet, Gift, Loader2, MessageSquareText, Ellipsis, PanelRightOpen, Puzzle, Settings2, Undo2, Warehouse, Zap } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn, formatCount } from "@/lib/utils"
import { useShellMode } from "@/lib/shell-mode"
import type { ToolMenu, ToolbarSource, SelectionSummary, ReadToolbar } from "@/lib/menu"
import { TableSettingsButton } from "./TableSettings"
import { ActionCount, ActionMenuButton, SelectionActionsButton } from "./SelectionActions"

const icons = {
  file: FileSpreadsheet, settings: Settings2, message: MessageSquareText, task: Zap,
  extra: Puzzle, gift: Gift, warehouse: Warehouse, sort: ArrowUpDown,
}

function Tool({ menu, nested, immediate }: { menu: ToolMenu; nested?: boolean; immediate?: boolean }) {
  return <ActionMenuButton {...menu} icon={menu.icon && icons[menu.icon]} nested={nested} immediate={immediate}
    align={immediate ? "start" : "end"} />
}

/** 원본 도구 줄이 바뀌면 이 줄만 다시 읽는다. 표의 나머지 줄은 재계산하지 않는다. */
function useToolbar(source: ToolbarSource, shell: boolean, count: number) {
  const [current, setCurrent] = useState<{ source: ToolbarSource; read: ReadToolbar }>()
  useEffect(() => {
    if (!shell) return
    return source.watch(read => setCurrent({ source, read }))
  }, [source, shell])
  return (shell && current?.source === source ? current.read : source.empty)(count)
}

export function TableToolbar({
  layoutSettings, tools, leading, source, summary, clearSelection, onShowOriginal, onOpenDetail, filters,
}: {
  layoutSettings?: ReactNode
  tools?: ReactNode
  leading?: ReactNode
  source: ToolbarSource
  summary: SelectionSummary
  clearSelection: () => void
  onShowOriginal?: () => void
  filters?: ReactNode
  onOpenDetail?: () => void
}) {
  const shell = useShellMode()
  const { count, total, loading, detail, filter, hidden } = summary
  const model = useToolbar(source, shell, count)
  const { noun, unit, openLabel, aggregate, stage, menus, overflow, selection, extra } = model
  const shortcut = selection.shortcut
  const { rowRef, endRef, firstRef, collapsed } = useCollapseOnWrap(
    [!!count, !!detail, !!hidden, ...stage.map(t => t.label), ...menus.map(m => m.label + m.items.length), ...overflow.map(m => m.label)].join("|"))
  const more = collapsed ? [...menus, ...overflow] : overflow

  return (
    <div ref={rowRef} className={cn("flex min-h-11 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 py-1", !shell && "px-3")}>
      <p ref={firstRef} className="mr-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 whitespace-nowrap text-table text-muted-foreground tabular-nums">
        <span>선택 <b className={cn("font-semibold", count > 0 && "text-foreground")}>{formatCount(count)}</b>
          <span className="mx-1 text-subtle-foreground">/</span>
          <b className="font-semibold text-foreground">{formatCount(total)}</b>{unit}
        </span>
        {detail && <span>{detail}</span>}
        {aggregate && <span>{aggregate.label} <b className={cn("font-semibold", aggregate.active && "text-foreground")}>{aggregate.value}</b>{aggregate.unit}</span>}
        {hidden && <span className="text-warning-fg">{hidden}</span>}
        {filter && <Button variant="ghost" size="xs" disabled={loading || filter.disabled} title={filter.tooltip} onClick={filter.run}>{filter.label}</Button>}
        {count > 0 && <Button variant="ghost" size="xs" disabled={loading} onClick={clearSelection}
          title={`선택한 ${noun} ${formatCount(count)}${unit} 모두 해제`}>선택 해제</Button>}
        {loading && <Loader2 className="ml-1 size-4 motion-safe:animate-spin" aria-label="불러오는 중" />}
      </p>
      {filters}
      {leading}
      {model.remaining.map(item => {
        if ("items" in item) return <Tool key={item.label} menu={item} immediate />
        const Icon = item.icon && icons[item.icon]
        return <Button key={item.label} variant="outline" size="sm" disabled={item.disabled} onClick={item.run}>
          {Icon && <Icon />}{item.label}
        </Button>
      })}
      <div ref={endRef} className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-related">
        {tools}
        {stage.map(t => <Button key={t.label} variant="outline" size="sm" disabled={t.disabled} title={t.tooltip} onClick={t.run}>
          {t.label}<ActionCount value={t.badge} />
        </Button>)}
        {extra && <Button variant="outline" size="sm" disabled={extra.disabled} onClick={extra.run}>{extra.label}</Button>}
        {!collapsed && menus.map(m => <Tool key={m.label} menu={m} />)}
        {more.length > 0 && <MoreTools menus={more} />}
        {shortcut && <Button variant="outline" size="sm" disabled={loading || !count || shortcut.disabled} title={shortcut.tooltip} onClick={shortcut.run}>
          {shortcut.label}
        </Button>}
        <SelectionActionsButton selection={selection} count={count} unit={unit} loading={loading} />
        {onShowOriginal && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onShowOriginal} title="플토 원래 표로 보기">
          <Undo2 /> 원래 표
        </Button>}
        <TableSettingsButton layoutSettings={layoutSettings} columnSetting={model.columnSetting} sortTools={model.sortTools} />
        {onOpenDetail && <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={onOpenDetail} title={openLabel} aria-label={openLabel}>
          <PanelRightOpen />
        </Button>}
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

/** ⋯ 메뉴: 늘 넣어 두는 메뉴(메시지), 좁아지면 엑셀·규칙 관리까지. 각 메뉴는 하위 메뉴로. */
function MoreTools({ menus }: { menus: ToolMenu[] }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm" aria-label="표 도구 더 보기" title={menus.map((m) => m.label).join(" · ")}>
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {menus.map((m) => <Tool key={m.label} menu={m} nested />)}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
