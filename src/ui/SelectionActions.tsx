import { ChevronDown, CircleHelp, type IconProps } from "@/components/icons"
import type { ComponentType } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger,
} from "@/components/ui/context-menu"
import type { MenuEntry, SelectionMenu } from "@/lib/menu"
import { formatCount } from "@/lib/utils"

const dropdown = {
  Item: DropdownMenuItem, Label: DropdownMenuLabel, Separator: DropdownMenuSeparator,
  Sub: DropdownMenuSub, SubContent: DropdownMenuSubContent, SubTrigger: DropdownMenuSubTrigger,
}
const contextMenu = {
  Item: ContextMenuItem, Label: ContextMenuLabel, Separator: ContextMenuSeparator,
  Sub: ContextMenuSub, SubContent: ContextMenuSubContent, SubTrigger: ContextMenuSubTrigger,
}

export function ActionCount({ value }: { value?: string | null }) {
  return value && value !== "0" ? <span className="ml-auto rounded-full bg-warning-fill px-2 text-caption font-medium text-warning-fill-fg tabular-nums">{value}</span> : null
}

/** 같은 표시와 실행을 두 입구에서 공유한다. 원래 즉시 실행되던 메뉴는 즉시 실행한다. */
export function MenuItems({ items, context, immediate }: { items: MenuEntry[]; context?: boolean; immediate?: boolean }) {
  const M = context ? contextMenu : dropdown
  return items.map((entry, index) => {
    switch (entry.kind) {
      case "separator": return <M.Separator key={index} />
      case "label": return <M.Label key={index}>{entry.text}</M.Label>
      case "sub": return <M.Sub key={index}>
        <M.SubTrigger disabled={entry.enabled === false}>{entry.text}</M.SubTrigger>
        <M.SubContent className="min-w-48">
          <MenuItems items={entry.children} context={context} immediate={immediate} />
        </M.SubContent>
      </M.Sub>
      case "item": return <M.Item key={index} disabled={!entry.enabled} title={entry.tooltip}
        onSelect={event => {
          if (!entry.enabled) return
          if (immediate) entry.run(event)
          else window.setTimeout(() => entry.run(event), 0)
        }}>
        {entry.text}
        <ActionCount value={entry.badge} />
        {entry.tooltip && !entry.badge && <CircleHelp className="ml-auto size-4 text-muted-foreground" />}
      </M.Item>
    }
  })
}

const NEED_SELECTION = "행을 선택하면 쓸 수 있습니다."

export function SelectionActionsButton({ selection, count, unit, loading }: {
  selection: SelectionMenu; count: number; unit: string; loading?: boolean
}) {
  if (!selection.entries.length) return null
  const label = count ? `선택한 ${formatCount(count)}${unit} 처리` : "선택한 행 처리"
  if (loading) return <Button size="sm" disabled>{label} <ChevronDown /></Button>
  if (!count) return (
    <span className="inline-flex" title={NEED_SELECTION} tabIndex={0} aria-label={label + " · " + NEED_SELECTION}>
      <Button size="sm" disabled aria-hidden tabIndex={-1}>{label} <ChevronDown /></Button>
    </span>
  )
  return <DropdownMenu modal={false}>
    <DropdownMenuTrigger asChild>
      <Button size="sm">{label} <ChevronDown /></Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="max-h-[min(560px,var(--radix-dropdown-menu-content-available-height))] min-w-56">
      <MenuItems items={selection.entries} />
    </DropdownMenuContent>
  </DropdownMenu>
}

export function ActionMenuButton({ label, icon: Icon, items, align = "end", disabled, immediate, nested }: {
  label: string
  icon?: ComponentType<IconProps>
  items: MenuEntry[]
  align?: "start" | "end"
  disabled?: boolean
  immediate?: boolean
  nested?: boolean
}) {
  const contents = <MenuItems items={items} immediate={immediate} />
  if (nested) return <DropdownMenuSub>
    <DropdownMenuSubTrigger disabled={disabled || !items.length}>
      {Icon && <Icon className="text-muted-foreground" />}{label}
    </DropdownMenuSubTrigger>
    <DropdownMenuSubContent className="min-w-48">{contents}</DropdownMenuSubContent>
  </DropdownMenuSub>
  return <DropdownMenu modal={false}>
    <DropdownMenuTrigger asChild>
      <Button variant="outline" size="sm" disabled={disabled || !items.length}>
        {Icon && <Icon />}{label}<ChevronDown className="text-muted-foreground" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align={align} className="min-w-48">{contents}</DropdownMenuContent>
  </DropdownMenu>
}
