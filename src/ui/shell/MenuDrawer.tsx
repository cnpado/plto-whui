import type { ReactNode } from "react"
import { Menu, Search } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { ListButton } from "@/components/ui/list-button"
import { cn } from "@/lib/utils"
import type { MenuItem } from "@/bridge/erp-shell"
import type { MenuGroup } from "./menu-layout"
import { PinButton } from "./PinButton"

/** ☰ 메뉴. 소제목이 없는 묶음 하나를 주면 지금의 메뉴 모양이다. */
export function MenuDrawer({ title, groups, state, pins, onPick, onClose, onSearch, lead, footer }: {
  title: string
  groups: MenuGroup[]
  state: string
  pins: { pins: string[]; toggle: (id: string) => void }
  onPick: (item: MenuItem) => void
  onClose: () => void
  /** 있으면 「화면 찾기」를 보인다. */
  onSearch?: () => void
  /** 목록 맨 위에 더하는 항목(시스템 관리) */
  lead?: ReactNode
  footer?: ReactNode
}) {
  return (
    <aside
      aria-label={title}
      className="on-dark enter-left fixed top-0 bottom-0 left-16 z-(--z-rail) flex w-[232px] flex-col gap-6 bg-sidebar-panel px-5 py-3 shadow-elev-3"
    >
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon-xs"
          aria-label="메뉴 닫기"
          className="text-sidebar-foreground-hover hover:bg-sidebar-panel-active hover:text-sidebar-active-foreground"
          onClick={onClose}
        >
          <Menu className="size-5" />
        </Button>
        {onSearch && <ListButton sidebar className="gap-2 rounded-lg py-1" onClick={onSearch} aria-keyshortcuts="Control+K">
          <Search className="size-4" />화면 찾기<kbd className="font-sans text-caption text-sidebar-muted-foreground">Ctrl K</kbd>
        </ListButton>}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-6">
        <p className="panel-heading text-sidebar-active-foreground">{title}</p>
        <div className="-mx-1 flex min-h-0 flex-col gap-4 overflow-y-auto px-1">
          {lead}
          {groups.map(group => (
            <section key={group.heading ?? ""} aria-label={group.heading ?? title}>
              {group.heading && <p className="px-3 pb-1 text-caption font-medium text-sidebar-muted-foreground">{group.heading}</p>}
              <ul className="flex flex-col gap-2">
                {group.items.map(it => {
                  const on = it.state === state
                  return (
                    // 면은 행 전체에 두어 별표까지 한 줄로 보인다.
                    <li key={it.label + it.state} className={cn("flex items-center rounded-lg pr-1", on
                      ? "bg-sidebar-panel-active text-sidebar-active-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-panel-hover hover:text-sidebar-foreground-hover")}>
                      <ListButton sidebar
                        aria-current={on ? "page" : undefined}
                        onClick={() => onPick(it)}
                        className="flex-1 rounded-lg bg-transparent px-3 text-body font-semibold text-inherit hover:bg-transparent hover:text-inherit"
                      >
                        <span className="min-w-0 flex-1 truncate">{it.label}</span>
                        {it.badge && it.badge !== "0" && (
                          <span className="rounded-full bg-sidebar-active-foreground px-2 text-caption text-sidebar tabular-nums">{it.badge}</span>
                        )}
                      </ListButton>
                      {it.state && <PinButton tabs={pins} id={it.state} label={it.label} />}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
      {footer && <div className="flex flex-col gap-1 border-t border-sidebar-border pt-3">{footer}</div>}
    </aside>
  )
}
