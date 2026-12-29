import { useEffect, useRef, useState } from "react"
import { Input } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { DialogFrame } from "../DialogFrame"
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
  const list = useRef<HTMLDivElement>(null)
  const rows = findScreens(sections, query)
  const active = Math.min(index, rows.length - 1)
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }) }, [active, query])
  return (
    <DialogFrame label="화면 찾기" onClose={onClose} outside className="w-[480px]">
      <div className="flex flex-col gap-2 p-3">
        <Input autoFocus value={query} placeholder="화면 이름" aria-label="화면 이름" role="combobox" aria-expanded="true" aria-controls="whui-screens"
          onChange={e => { search(e.target.value); setIndex(0) }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault()
              if (rows.length) setIndex((active + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length)
            } else if (e.key === "Enter" && rows[active]) {
              e.preventDefault()
              onPick(rows[active].item)
            }
          }} />
        <div ref={list} id="whui-screens" role="listbox" aria-label="화면" className="flex h-80 flex-col overflow-y-auto">
          {!rows.length && <EmptyMessage>일치하는 화면이 없습니다.</EmptyMessage>}
          {rows.map(({ item, path }, i) => (
            <ListButton key={item.state} role="option" aria-selected={i === active} tabIndex={-1}
              className={i === active ? "shrink-0 bg-muted" : "shrink-0"}
              onMouseMove={() => setIndex(i)} onClick={() => onPick(item)}>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <span className="text-caption text-muted-foreground">{path}</span>
            </ListButton>
          ))}
        </div>
      </div>
    </DialogFrame>
  )
}
