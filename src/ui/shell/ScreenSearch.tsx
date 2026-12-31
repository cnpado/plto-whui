import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { SearchInput } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { DialogFrame } from "../DialogFrame"
import { DialogTitle } from "../DialogTitle"
import type { MenuItem } from "@/bridge/erp-shell"
import { findScreens, type ArrangedSection } from "./menu-layout"

/** 화면 찾기(Ctrl+K). 이름을 치고 위아래 키로 골라 Enter로 연다. */
export function ScreenSearch({ sections, onPick, onClose, initialQuery = "" }: {
  sections: ArrangedSection[]
  onPick: (item: MenuItem) => void
  onClose: () => void
  initialQuery?: string
}) {
  const [query, search] = useState(initialQuery)
  const [index, setIndex] = useState(0)
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { input.current?.focus() }, [])
  const rows = findScreens(sections, query)
  const active = Math.min(index, rows.length - 1)
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }) }, [active, query])
  return (
    <DialogFrame label="화면 찾기" onClose={onClose} outside className="w-[480px]">
      <div className="flex max-h-[calc(100dvh-32px)] flex-col">
        <DialogTitle title="화면 찾기" onClose={onClose} />
        <div className="flex min-h-0 flex-col gap-2 px-5 pb-5">
          <SearchInput ref={input} value={query} placeholder="화면 이름이나 메뉴 이름" aria-label="화면 이름"
            role="combobox" aria-autocomplete="list" aria-expanded={rows.length > 0} aria-controls={listId}
            aria-activedescendant={active >= 0 ? listId + "-" + active : undefined}
            onValueChange={value => { search(value); setIndex(0) }}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault()
                if (rows.length) setIndex((active + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length)
              } else if (e.key === "Enter" && rows[active]) {
                e.preventDefault()
                onPick(rows[active].item)
              }
            }} />
          <div className="flex h-80 min-h-0 flex-col gap-2">
            {rows.length ? <div className="flex items-center justify-between px-2 text-label text-muted-foreground">
              <span role="status">화면 {rows.length}개</span>
              <span>↑↓ 이동 · Enter 열기</span>
            </div> : <EmptyMessage>일치하는 화면이 없습니다.</EmptyMessage>}
            <div ref={list} id={listId} role="listbox" aria-label="화면" hidden={!rows.length}
              className="flex min-h-0 flex-col overflow-y-auto">
              {rows.map(({ item, path }, i) => (
                <ListButton key={item.state} role="option" id={listId + "-" + i}
                  aria-selected={i === active} picked={i === active} tabIndex={-1} className="shrink-0"
                  onMouseDown={e => e.preventDefault()} onMouseMove={() => setIndex(i)} onClick={() => onPick(item)}>
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <span className="max-w-1/2 truncate text-caption text-muted-foreground">{path}</span>
                </ListButton>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DialogFrame>
  )
}
