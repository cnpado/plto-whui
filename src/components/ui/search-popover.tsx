import { useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { SearchInput } from "./input"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"

/** ↑↓로 목록의 줄을 옮겨 다닌다. 첫 줄에서 ↑를 누르면 찾기 칸으로 돌아간다. */
export function moveSearchRow(e: KeyboardEvent<HTMLElement>) {
  if (e.nativeEvent.isComposing || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-row]:not(:disabled):not([aria-disabled="true"])')]
  const input = e.currentTarget.querySelector<HTMLElement>("input")
  const at = rows.indexOf(e.target as HTMLElement)
  if (at < 0 && (e.target !== input || e.key === "ArrowUp")) return
  e.preventDefault()
  const next = at + (e.key === "ArrowDown" ? 1 : -1)
  if (next < 0) input?.focus()
  else rows[next]?.focus()
}

/** 목록에서 하나를 고른다. 지우기는 입력만 비우고, 새로 열 때마다 전체에서 다시 찾는다. */
export function SearchPopover({ trigger, search, placeholder, disabled, className, children }: {
  trigger: ReactNode
  /** 찾기 칸의 이름 */
  search: string
  placeholder: string
  disabled?: boolean
  className?: string
  children: (query: string, close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const change = (text: string) => {
    setQuery(text)
    if (list.current) list.current.scrollTop = 0
  }
  return <Popover open={open} onOpenChange={(next) => { setOpen(next); setQuery("") }}>
    <PopoverTrigger asChild disabled={disabled}>{trigger}</PopoverTrigger>
    <PopoverContent className={cn("flex max-h-80 w-[max(320px,var(--radix-popover-trigger-width))] flex-col p-0", className)} onKeyDown={moveSearchRow}
      onOpenAutoFocus={(e) => { e.preventDefault(); input.current?.focus() }}>
      <div className="shrink-0 p-2">
        <SearchInput ref={input} value={query} onValueChange={change} placeholder={placeholder} aria-label={search} autoComplete="off" spellCheck={false} />
      </div>
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">{children(query, () => setOpen(false))}</div>
    </PopoverContent>
  </Popover>
}
