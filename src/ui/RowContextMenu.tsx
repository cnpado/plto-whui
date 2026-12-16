import { useRef, useEffect, type ReactNode } from "react"
import { CircleHelp } from "lucide-react"

import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu"
import type { ErpMenuEntry, ErpRow } from "@/bridge/erp-grid"
import type { RowAction } from "./RowActions"

export interface RowMenuState {
  detail: RowAction | null
  add: RowAction | null
  row: ErpRow
  /** ERP가 만든 메뉴. 준비하지 못했으면 null. */
  entries: ErpMenuEntry[] | null
  /** 메뉴가 적용될 선택 건수(우클릭한 행 포함) */
  selected: number
  /** 그중 지금 화면에 보이지 않는 건수 */
  offscreen: number
}

function renderEntries(entries: ErpMenuEntry[], prefix = ""): ReactNode[] {
  return entries.map((e, i) => {
    const key = `${prefix}${i}`
    switch (e.kind) {
      case "separator":
        return <ContextMenuSeparator key={key} />
      case "label":
        return (
          <ContextMenuLabel key={key} className="px-2 pt-2 pb-1 text-caption font-medium text-muted-foreground">
            {e.text}
          </ContextMenuLabel>
        )
      case "sub":
        return (
          <ContextMenuSub key={key}>
            <ContextMenuSubTrigger className="text-table">{e.text}</ContextMenuSubTrigger>
            <ContextMenuSubContent className="min-w-48">{renderEntries(e.children, `${key}.`)}</ContextMenuSubContent>
          </ContextMenuSub>
        )
      case "item":
        return (
          <ContextMenuItem
            key={key}
            disabled={!e.enabled}
            title={e.tooltip}
            className="text-table"
            onSelect={(ev) => {
              const native = ev as unknown as Event
              // 메뉴가 닫히고 포커스가 정리된 뒤 ERP 동작(대개 확인 창·모달)을 연다.
              window.setTimeout(() => e.run(native), 0)
            }}
          >
            {e.text}
            {e.tooltip && <CircleHelp className="ml-auto size-3.5 text-muted-foreground" />}
          </ContextMenuItem>
        )
    }
  })
}

export function RowContextMenuContent({
  menu,
  onSelectOnly,
  onShowOriginal,
}: {
  menu: RowMenuState | null
  onSelectOnly: () => void
  onShowOriginal?: () => void
}) {
  const item = useRef<HTMLDivElement>(null)
  const disabled = !menu?.detail || menu.detail.disabled || menu.selected > 1
  useEffect(() => {
    if (!menu?.detail) return
    function shortcut(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.isComposing ||
          (e.code !== "KeyE" && e.key.toLowerCase() !== "e")) return
      if (!item.current?.isConnected || e.composedPath().some(n => n instanceof HTMLElement &&
          (n.isContentEditable || n.matches("input,textarea,select")))) return
      e.preventDefault()
      e.stopPropagation()
      if (!disabled && !e.repeat) item.current.click()
    }
    window.addEventListener("keydown", shortcut, true)
    return () => window.removeEventListener("keydown", shortcut, true)
  }, [menu, disabled])
  if (!menu) return null
  return (
    <ContextMenuContent className="z-[10000] w-60" onContextMenu={(e) => e.preventDefault()}>
      <div className="px-2 pt-1.5 pb-1 text-label text-muted-foreground">
        선택 <b className="font-semibold text-foreground">{menu.selected.toLocaleString()}</b>건에 적용
        {menu.offscreen > 0 && <span className="text-warning-fg"> · 화면 밖 {menu.offscreen.toLocaleString()}건 포함</span>}
      </div>
      {menu.detail && <ContextMenuItem ref={item} className="text-table" disabled={disabled}
        aria-keyshortcuts="E" onSelect={event => {
          if (!disabled) window.setTimeout(() => menu.detail?.click(event), 0)
        }}>
        {menu.detail.label}
        <ContextMenuShortcut>E</ContextMenuShortcut>
      </ContextMenuItem>}
      {menu.add && <ContextMenuItem className="text-table" disabled={menu.add.disabled || menu.selected > 1}
        onSelect={event => window.setTimeout(() => menu.add?.click(event), 0)}>{menu.add.label}</ContextMenuItem>}
      {menu.selected > 1 && (
        <ContextMenuItem
          className="text-table"
          onSelect={(ev) => {
            // 메뉴를 닫지 않고, 이 행만 선택한 상태로 다시 구성한다.
            ev.preventDefault()
            onSelectOnly()
          }}
        >
          이 행만 선택
        </ContextMenuItem>
      )}
      {(!menu.entries || menu.entries.length > 0) && <ContextMenuSeparator />}
      {menu.entries ? (
        menu.entries.length ? (
          renderEntries(menu.entries)
        ) : menu.detail ? null : (
          <ContextMenuLabel className="text-label font-normal text-muted-foreground">쓸 수 있는 작업이 없습니다.</ContextMenuLabel>
        )
      ) : (
        <>
          <ContextMenuLabel className="text-label font-normal text-muted-foreground">ERP 메뉴를 불러오지 못했습니다.</ContextMenuLabel>
          {onShowOriginal && <ContextMenuItem className="text-table" onSelect={onShowOriginal}>
            원래 표 보기
          </ContextMenuItem>}
        </>
      )}
    </ContextMenuContent>
  )
}
