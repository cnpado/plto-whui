/*
 * 표 칸 안의 입력칸(값 하나만 고치는 칸: 상품명·옵션·휴대폰·전화).
 *
 * - 면(field)은 그대로 두고 칸 포커스와 같은 2px 테두리를 두른다. 열리면 글자 전체를 고른다. ←/→는 글자 사이만 움직이고 칸을 옮기지 않는다.
 * - Enter 적용, Esc 취소, ↑/↓·Tab·Shift+Tab은 적용하고 그 방향 칸으로 옮긴다(옮긴 칸도 고칠 수 있으면 바로 입력칸).
 * - 값이 규칙에 어긋나면 빨간 테두리와 오류 말풍선을 보이고, 고치거나 Esc를 누르기 전에는 옮기지 않는다.
 * - 한글 조합 중의 Enter·방향키는 조합을 마치는 데 쓰이므로 받지 않는다.
 * - 바깥을 누르면 올바른 값은 적용하고, 아니면 취소한다.
 */
import { useId, useLayoutEffect, useRef, useState } from "react"

import { createPortal } from "react-dom"
import { cn, formatCount } from "@/lib/utils"
import { usePortalContainer } from "@/lib/portal"
import { FieldError } from "@/components/ui/field-error"
import { cellPosition } from "./cell-position"
import { useSheetEditor } from "./sheet-save"

export type EditMove = { dr: number; dc: number } | null

export function InlineEditor({
  label,
  orders = 0,
  initial,
  validate,
  onCommit,
  onCancel,
}: {
  label: string
  orders?: number
  initial: string
  validate: (value: string) => string | null
  /** 값을 적용한다. move가 있으면 그 방향 칸으로 옮긴다. */
  onCommit: (value: string, move: EditMove) => void
  onCancel: () => void
}) {
  const [value, setValue] = useState(initial)
  const ref = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  const description = useId()
  const error = validate(value)
  const hint = orders > 1 ? `합포장 ${formatCount(orders)}건에 함께 적용됩니다.` : null

  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true })
    ref.current?.select()
  }, [])

  const finish = (fn: () => void) => {
    if (done.current) return
    done.current = true
    fn()
  }
  const commit = (move: EditMove) => {
    if (error) return
    finish(() => onCommit(value, move))
  }
  useSheetEditor(ref, () => {
    if (error || done.current) return false
    commit(null)
    return true
  })

  return (
    <>
      <input
        ref={ref}
        value={value}
        spellCheck={false}
        aria-label={label}
        aria-invalid={!!error}
        aria-describedby={error || hint ? description : undefined}
        onChange={(e) => setValue(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          // 칸 이동 처리기(표)로 올라가지 않게 한다.
          e.stopPropagation()
          if (e.nativeEvent.isComposing || e.keyCode === 229) return
          switch (e.key) {
            case "Enter":
              e.preventDefault()
              commit(null)
              break
            case "Escape":
              e.preventDefault()
              finish(onCancel)
              break
            case "ArrowUp":
            case "ArrowDown":
              e.preventDefault()
              commit({ dr: e.key === "ArrowUp" ? -1 : 1, dc: 0 })
              break
            case "Tab":
              e.preventDefault()
              commit({ dr: 0, dc: e.shiftKey ? -1 : 1 })
              break
          }
        }}
        onBlur={(e) => {
          if (done.current) return
          // 업무 탭이나 메뉴로 이동할 때는 유효성 오류가 있는 입력도 원래 칸에 둔다.
          if (error && e.relatedTarget instanceof Element && e.relatedTarget.id === "whui-shell") return
          if (error) finish(onCancel)
          else finish(() => onCommit(value, null))
        }}
        className={cn(
          // 고치는 중에도 면은 그대로(흰색으로 바꾸지 않는다). 면 색은 행 바탕에 맞춘 --cell-hover(표 밖에서는 field). 칸 포커스와 같은 2px 포커스 테두리.
          "h-7 w-full min-w-0 rounded bg-[var(--cell-hover,var(--color-field))] px-1 text-table text-foreground",
          "outline-2 -outline-offset-2 outline-ring aria-invalid:outline-destructive",
        )}
      />
      {error ? <CellBubble anchor={ref} id={description} tone="danger" text={error} /> :
        hint && <CellBubble anchor={ref} id={description} text={hint} />}
    </>
  )
}

/** 가상 표 안의 안내. 칸이 화면 밖이면 감추고, 다시 돌아오면 같은 칸에 붙인다. */
export function CellBubble({ anchor, id, text, tone = "neutral" }: {
  anchor: React.RefObject<Element | null>
  id?: string
  text: string
  tone?: "neutral" | "danger"
}) {
  const bubble = useRef<HTMLDivElement>(null)
  const portal = usePortalContainer()
  useLayoutEffect(() => {
    const node = bubble.current
    const cell = anchor.current
    if (!node || !cell) return
    const root = cell.getRootNode()
    const table = cell.closest('[role="grid"]')
    const place = () => {
      const rect = cell.getBoundingClientRect()
      const viewport = table?.getBoundingClientRect()
      const header = table?.querySelector("thead")?.getBoundingClientRect()
      const outside = viewport && cell !== table && (rect.bottom <= (header?.bottom || viewport.top) ||
        rect.top >= viewport.bottom || rect.right <= viewport.left || rect.left >= viewport.right)
      node.hidden = !cell.isConnected || !!outside
      if (node.hidden) return
      const { left, top } = cellPosition(rect, node.offsetWidth, node.offsetHeight, window.innerWidth, window.innerHeight)
      node.style.left = left + "px"
      node.style.top = top + "px"
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(cell)
    observer.observe(node)
    if (table) observer.observe(table)
    root.addEventListener("scroll", place, true)
    window.addEventListener("resize", place)
    return () => {
      observer.disconnect()
      root.removeEventListener("scroll", place, true)
      window.removeEventListener("resize", place)
    }
  }, [anchor, text, portal])
  const content = <div ref={bubble}
    className={cn("pointer-events-none fixed z-(--z-modal) max-w-[min(288px,100vw-16px)] rounded-md border bg-popover px-2 py-1 text-label whitespace-normal shadow-elev-2",
      tone === "danger" ? "border-danger-line" : "text-popover-foreground")}>
    {tone === "danger" ? <FieldError id={id}>{text}</FieldError> : <span id={id} role="status">{text}</span>}
  </div>
  return portal ? createPortal(content, portal) : content
}
