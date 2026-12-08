/*
 * 작은 표시(상태 점 등)의 뜻을 알려 주는 말풍선. 마우스를 올리면 뜨고, 누르면 고정된다(다시 누르거나 바깥을 누르면 닫힘).
 * title 속성은 늦게 뜨고 눌러서 볼 수 없어 이걸 쓴다.
 */
import { useRef, useState, type ReactNode } from "react"
import { Popover as PopoverPrimitive } from "radix-ui"

import { PopoverContent } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

const stop = (e: React.SyntheticEvent) => e.stopPropagation()

export function Hint({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false)
  const pinned = useRef(false)
  const timer = useRef(0)
  const show = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(true), 150)
  }
  const hide = () => {
    window.clearTimeout(timer.current)
    if (!pinned.current) setOpen(false)
  }
  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) pinned.current = false
        setOpen(v)
      }}
    >
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          className={cn("inline-grid size-5 cursor-pointer place-items-center rounded align-middle outline-none hover:bg-field-hover focus-visible:ring-3 focus-visible:ring-ring/30", className)}
          onPointerEnter={show}
          onPointerLeave={hide}
          onPointerDown={stop}
          onMouseDown={stop}
          onDoubleClick={stop}
          onClick={(e) => {
            // 표의 행 고르기·포커스 이동으로 번지지 않게 한다(포커스가 옮겨 가면 말풍선이 닫힌다).
            e.stopPropagation()
            e.preventDefault()
            window.clearTimeout(timer.current)
            pinned.current = !pinned.current || !open
            setOpen(pinned.current)
          }}
        >
          {children}
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverContent
        side="top"
        align="center"
        className="w-auto max-w-72 px-2 py-1 text-label whitespace-pre-line text-foreground"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onPointerDown={stop}
        onClick={stop}
      >
        {label}
      </PopoverContent>
    </PopoverPrimitive.Root>
  )
}
