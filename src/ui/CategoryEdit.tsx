/*
 * 분류를 고치는 부품. 분류 폴더 패널과 분류 관리 창이 함께 쓴다.
 * 저장은 bridge/category-edit가 맡고 여기서는 이름 입력칸, ⋯ 메뉴, 끌어서 순서 바꾸기만 그린다.
 */
import { useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react"
import { ArrowDown, ArrowUp, Check, Ellipsis, Loader2, Pencil, Plus, Trash2, X } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { FieldError } from "@/components/ui/field-error"
import { Input } from "@/components/ui/input"
import { CATEGORY_LEVELS, categoryNameError, categoryPath, movedOrder, steppedOrder, type ProductCategory } from "@/lib/product-category"
import { cn } from "@/lib/utils"

export interface CategoryEdit {
  /** 저장 중인 분류. 새 분류를 만드는 중이면 "new" */
  busy: number | "new" | null
  /** 순서 바꾸기나 삭제가 실패한 이유 */
  error: string
  /** 실패하면 이유를 담은 오류를 던진다. */
  add: (parent: number | null, name: string) => Promise<void>
  rename: (id: number, name: string) => Promise<void>
  /** 같은 상위 안의 새 순서 */
  sort: (id: number, order: number[]) => void
  /** 확인을 받고 지운다. 지웠으면 true. */
  remove: (id: number) => Promise<boolean>
}

/** 고치는 중인 이름. 새 분류면 들어갈 상위, 있던 분류면 그 번호. */
export type NameTarget = { type: "add"; parent: number | null } | { type: "rename"; id: number }

/** 분류 이름 입력칸. Enter로 저장하고 Esc로 그만둔다. 새 분류는 저장한 뒤에도 남아 이어서 넣는다. */
export function CategoryNameField({ target, categories, edit, onDone, className }: {
  target: NameTarget
  categories: ProductCategory[]
  edit: CategoryEdit
  /** 그만두거나 이름을 바꿨을 때. 초점을 돌려놓아야 하면 focus가 true다. */
  onDone: (focus: boolean) => void
  className?: string
}) {
  const item = target.type === "rename" ? categories.find((c) => c.id === target.id) : undefined
  const parent = target.type === "add" ? target.parent : item?.parent ?? null
  const before = item?.name ?? ""
  const [name, setName] = useState(before)
  const [failed, setFailed] = useState("")
  const [saving, setSaving] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const next = name.trim()
  // 비어 있는 칸은 저장을 눌렀을 때만 알린다.
  const error = failed || (next ? categoryNameError(categories, parent, next, item?.id) : "")

  const save = async () => {
    if (saving) return
    if (next === before && item) return onDone(true)
    const wrong = categoryNameError(categories, parent, next, item?.id)
    if (wrong) return setFailed(wrong)
    setSaving(true)
    try {
      if (item) {
        await edit.rename(item.id, next)
        return onDone(true)
      }
      await edit.add(parent, next)
      setName("")
    } catch (e) {
      setFailed(e instanceof Error && e.message ? e.message : "저장하지 못했습니다. 다시 시도해 주세요.")
    }
    setSaving(false)
    input.current?.focus()
  }

  return (
    <div
      ref={box}
      className={cn("py-1", className)}
      onBlur={(e) => {
        // 적던 이름은 다른 곳을 눌러도 남긴다. 저장은 Enter나 버튼으로만 한다.
        if (saving || (e.relatedTarget instanceof Node && box.current?.contains(e.relatedTarget))) return
        if (!next || next === before) onDone(false)
      }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.nativeEvent.isComposing || e.key !== "Escape") return
        // 창 안에서는 입력만 그만두고 창은 닫지 않는다.
        e.preventDefault()
        if (!saving) onDone(true)
      }}
    >
      <div className="flex items-center gap-1">
        <Input
          ref={input}
          autoFocus
          value={name}
          readOnly={saving}
          onFocus={(e) => { if (item) e.target.select() }}
          onChange={(e) => { setName(e.target.value); setFailed("") }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return
            e.preventDefault()
            void save()
          }}
          aria-label={item ? `‘${before}’의 새 이름` : "새 분류 이름"}
          aria-invalid={!!error || undefined}
          placeholder={item ? undefined : "새 분류 이름"}
          autoComplete="off"
          spellCheck={false}
          className="h-7 flex-1 px-2 text-table"
        />
        <Button variant="ghost" size="icon-xs" className="hover:bg-field-hover" title="저장" aria-label="이름 저장" aria-busy={saving || undefined} disabled={saving} onClick={() => void save()}>
          {saving ? <Loader2 className="motion-safe:animate-spin" /> : <Check />}
        </Button>
        <Button variant="ghost" size="icon-xs" className="text-muted-foreground hover:bg-field-hover" title="취소" aria-label="이름 입력 취소" disabled={saving} onClick={() => onDone(true)}>
          <X />
        </Button>
      </div>
      {error && <FieldError className="pt-1">{error}</FieldError>}
    </div>
  )
}

/** 분류 한 줄의 ⋯ 메뉴. 고른 일은 메뉴가 닫히고 초점이 정리된 뒤 실행한다. */
export function CategoryActions({ category, categories, edit, open, onOpenChange, onName, onSort, onRemove, onReturn, className, tabIndex = -1 }: {
  category: ProductCategory
  categories: ProductCategory[]
  edit: CategoryEdit
  open: boolean
  onOpenChange: (open: boolean) => void
  onName: (target: NameTarget) => void
  onSort: (order: number[]) => void
  onRemove: () => void
  /** 고르지 않고 닫았을 때. ⋯ 버튼이 다시 숨는 곳에서 초점을 줄로 돌려놓는다. */
  onReturn?: () => void
  className?: string
  tabIndex?: number
}) {
  const pending = useRef<(() => void) | null>(null)
  const up = steppedOrder(categories, category.id, -1), down = steppedOrder(categories, category.id, 1)
  const item = (label: string, icon: ReactNode, run: (() => void) | null, keys = "", danger = false) => (
    <DropdownMenuItem disabled={!run} className={cn("text-table", danger && "text-destructive focus:text-destructive")} onSelect={() => { pending.current = run }}>
      {icon}<span className="flex-1">{label}</span>
      {keys && <span aria-hidden className="pl-4 text-label text-muted-foreground">{keys}</span>}
    </DropdownMenuItem>
  )
  return (
    // 메뉴는 이 줄 안에서 그려지므로 누르거나 친 것이 줄을 고르는 동작으로 이어지지 않게 막는다.
    <span className="contents" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation() }}>
      <DropdownMenu open={open} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-xs" tabIndex={tabIndex} disabled={edit.busy != null} title="분류 고치기" aria-label={`‘${category.name}’ 분류 고치기`} className={cn("text-muted-foreground hover:bg-field-hover aria-expanded:bg-field-hover", className)}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52" onCloseAutoFocus={(e) => {
          const run = pending.current ?? onReturn
          pending.current = null
          if (!run) return
          e.preventDefault()
          run()
        }}>
          {categoryPath(categories, category.id).length < CATEGORY_LEVELS.length && item("하위 분류 추가", <Plus />, () => onName({ type: "add", parent: category.id }))}
          {item("이름 바꾸기", <Pencil />, () => onName({ type: "rename", id: category.id }), "F2")}
          <DropdownMenuSeparator />
          {item("위로 옮기기", <ArrowUp />, up && (() => onSort(up)), "Alt+↑")}
          {item("아래로 옮기기", <ArrowDown />, down && (() => onSort(down)), "Alt+↓")}
          <DropdownMenuSeparator />
          {item("삭제", <Trash2 />, onRemove, "Delete", true)}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  )
}

/** F2 이름 바꾸기, Alt+↑↓ 옮기기, Delete 삭제. 처리했으면 true. */
export function categoryKey(e: KeyboardEvent, id: number, categories: ProductCategory[], run: { onName: (target: NameTarget) => void; onSort: (order: number[]) => void; onRemove: () => void }): boolean {
  if (e.key === "F2") run.onName({ type: "rename", id })
  else if (e.key === "Delete") run.onRemove()
  else if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
    const order = steppedOrder(categories, id, e.key === "ArrowUp" ? -1 : 1)
    if (order) run.onSort(order)
  } else return false
  return true
}

type Spot = { id: number; side: "before" | "after" }

/** 끌어서 같은 상위 안의 순서를 바꾼다. 놓을 수 없는 자리에는 선을 보이지 않는다. */
export function useCategorySort(categories: ProductCategory[], edit: CategoryEdit | undefined, onSort: (id: number, order: number[]) => void) {
  const [dragging, setDragging] = useState<number | null>(null)
  const [spot, setSpot] = useState<Spot | null>(null)
  const end = () => { setDragging(null); setSpot(null) }
  return {
    dragging,
    spot,
    source: (id: number) => ({
      draggable: !!edit && edit.busy == null,
      onDragStart: (e: DragEvent) => {
        e.dataTransfer.effectAllowed = "move"
        e.dataTransfer.setData("application/x-whui-category", String(id))
        setDragging(id)
      },
      onDragEnd: end,
    }),
    /** 끌고 있는 분류가 이 줄 위에 있다. 놓을 수 있으면 자리를 표시한다. */
    over: (e: DragEvent, next: Spot | null) => {
      if (dragging == null) return
      const fits = next && movedOrder(categories, dragging, next.id, next.side) ? next : null
      if (fits) {
        e.preventDefault()
        e.dataTransfer.dropEffect = "move"
      }
      if (fits?.id !== spot?.id || fits?.side !== spot?.side) setSpot(fits)
    },
    drop: (e: DragEvent) => {
      if (dragging == null) return
      e.preventDefault()
      const order = spot && movedOrder(categories, dragging, spot.id, spot.side)
      if (order) onSort(dragging, order)
      end()
    },
  }
}

/** 줄의 위 절반이면 앞, 아래 절반이면 뒤 */
export const halfOf = (e: DragEvent): Spot["side"] => {
  const box = e.currentTarget.getBoundingClientRect()
  return e.clientY < box.top + box.height / 2 ? "before" : "after"
}

/** 놓을 자리의 선. relative인 줄 안에 둔다. */
export function DropLine({ side }: { side: Spot["side"] }) {
  return <span aria-hidden className={cn("pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded-full bg-ring", side === "before" ? "top-0" : "bottom-0")} />
}
