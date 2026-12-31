import type { ReactNode } from "react"
import { PanelLeftClose, PanelRightClose } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { nextTab } from "@/lib/radio-keys"
import { cn } from "@/lib/utils"

type TabProps<T extends string> = {
  title: string
  tabs: readonly { id: T; label: string; indicator?: ReactNode }[]
  value: T
  onChange: (id: T) => void
}

export function PanelTabs<T extends string>({ title, tabs, value, onChange }: TabProps<T>) {
  const current = tabs.find(t => t.id === value)?.id ?? tabs[0]?.id
  return (
    <ToggleGroup type="single" variant="line" role="tablist" aria-label={title + " 보기 선택"}
      value={current} rovingFocus={false} className="h-full min-w-0 flex-1"
      onValueChange={next => { if (next) onChange(next as T) }}
      onKeyDown={event => {
        if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return
        const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
        const index = buttons.indexOf(event.target as HTMLButtonElement)
        const to = nextTab(event.key, index, buttons.length)
        if (to === null) return
        event.preventDefault()
        event.stopPropagation()
        buttons[to].focus()
        if (current !== tabs[to].id) onChange(tabs[to].id)
      }}>
      {tabs.map(({ id, label, indicator }) => (
        <ToggleGroupItem key={id} value={id} role="tab" aria-checked={undefined} aria-selected={current === id}
          tabIndex={current === id ? 0 : -1} aria-label={label}
          className={cn("min-w-max flex-1 px-1", current === id ? "type-section text-foreground" : "font-medium text-muted-foreground")}>
          {label}{indicator}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** 표 옆 상세 패널의 현재 보기, 부가 표시와 접기 동작. */
export function PanelHeader<T extends string>({ onCollapse, children, side, collapseLabel, ...props }:
  (TabProps<T> | { title: string; tabs?: undefined }) & {
  side?: "left" | "right"
  collapseLabel?: string
  onCollapse: () => void
  children?: ReactNode
}) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-related pr-3 pl-panel">
      {props.tabs && props.tabs.length > 1 ? <PanelTabs {...props} /> : <span className="type-section mr-auto">{props.title}</span>}
      {children}
      <PanelCollapse side={side} label={collapseLabel} onCollapse={onCollapse} />
    </header>
  )
}

export function PanelCollapse({ side = "right", label = "패널 접기", onCollapse }: {
  side?: "left" | "right"
  label?: string
  onCollapse: () => void
}) {
  return <Button variant="ghost" size="icon-sm" className="text-muted-foreground" data-panel-toggle={side}
    title={label} aria-label={label} onClick={onCollapse}>
    {side === "left" ? <PanelLeftClose /> : <PanelRightClose />}
  </Button>
}
