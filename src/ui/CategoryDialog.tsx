/*
 * 분류 관리 창. 플토의 「마스터 상품 임의분류 관리」 창을 대신한다(2026-12-30 사용자 요청).
 * 대분류부터 세분류까지 네 단계를 나란히 두고, 왼쪽에서 고른 분류의 하위를 오른쪽에 보인다.
 * 한 번에 여러 단계를 정리할 때 쓴다. 한두 개를 고칠 때는 분류 폴더 패널에서 바로 한다.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { ChevronRight, Loader2, Plus } from "@/components/icons"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { ListButton } from "@/components/ui/list-button"
import { CATEGORY_LEVELS, categoryPath, siblingsOf, type ProductCategory } from "@/lib/product-category"
import { cn, formatCount } from "@/lib/utils"
import { CategoryActions, categoryKey, CategoryNameField, DropLine, halfOf, useCategorySort, type CategoryEdit, type NameTarget } from "./CategoryEdit"
import { DialogFrame } from "./DialogFrame"
import { DialogTitle } from "./DialogTitle"

export function CategoryDialog({ categories, initial, edit, onClose }: {
  categories: ProductCategory[]
  /** 처음 펼칠 분류 */
  initial: number | null
  edit: CategoryEdit
  onClose: () => void
}) {
  const [picked, setPicked] = useState(initial)
  const [naming, setNaming] = useState<NameTarget | null>(null)
  const [menu, setMenu] = useState<number | null>(null)
  const body = useRef<HTMLDivElement>(null)
  // 줄이 다시 그려진 뒤 초점을 둘 분류
  const [wanted, focusSoon] = useState<{ id: number | null } | null>(null)
  const focus = (id: number | null | undefined) => { if (id != null) body.current?.querySelector<HTMLElement>(`[data-folder="${id}"]`)?.focus() }
  useEffect(() => { focus(wanted?.id) }, [wanted])

  const path = picked == null ? [] : categoryPath(categories, picked)
  const busy = edit.busy != null
  const sort = (id: number, order: number[]) => { edit.sort(id, order); focusSoon({ id }) }
  const remove = async (category: ProductCategory) => {
    if (!await edit.remove(category.id)) return
    // 지운 분류 안을 보고 있었으면 그 상위로 돌아간다.
    if (path.includes(category)) setPicked(category.parent)
    focusSoon({ id: category.parent })
  }
  const drag = useCategorySort(categories, edit, sort)

  const onKeyDown = (e: KeyboardEvent, category: ProductCategory, list: ProductCategory[]) => {
    const i = list.indexOf(category)
    if (!busy && categoryKey(e, category.id, categories, { onName: setNaming, onSort: (order) => sort(category.id, order), onRemove: () => void remove(category) })) { /* 고치기 단축키 */ }
    else if (e.key === "ArrowDown") focus(list[i + 1]?.id)
    else if (e.key === "ArrowUp") focus(list[i - 1]?.id)
    else if (e.key === "Home") focus(list[0]?.id)
    else if (e.key === "End") focus(list.at(-1)?.id)
    else if (e.key === "ArrowLeft") focus(category.parent)
    else if (e.key === "ArrowRight") {
      const child = siblingsOf(categories, category.id)[0]
      if (!child) return
      if (!path.includes(category)) setPicked(category.id)
      focusSoon({ id: child.id })
    } else return
    e.preventDefault()
  }

  return <DialogFrame label="분류 관리" onClose={busy ? undefined : onClose} className="w-[840px]">
    <div className="flex h-[min(640px,calc(100vh-64px))] flex-col">
      <DialogTitle title="분류 관리" onClose={onClose} disabled={busy}>
        <p className="text-label text-muted-foreground">고치면 바로 저장되고 다른 직원에게도 똑같이 보입니다. 끌면 같은 단계 안에서 순서가 바뀝니다.</p>
      </DialogTitle>
      <div ref={body} className="grid min-h-0 flex-1 grid-cols-4 px-3 pb-3">
        {CATEGORY_LEVELS.map((level, depth) => {
          const parent = depth ? path[depth - 1] : null
          const list = parent === undefined ? [] : siblingsOf(categories, parent?.id ?? null)
          const stop = list.find((c) => path.includes(c)) ?? list[0]
          const adding = naming?.type === "add" && parent !== undefined && naming.parent === (parent?.id ?? null)
          return <section key={level} aria-label={parent ? `‘${parent.name}’의 ${level}` : level} className={cn("flex min-h-0 min-w-0 flex-col px-2", depth > 0 && "border-l border-table-line")}>
            <header className="flex h-9 shrink-0 items-center gap-1 pl-2">
              <h3 className="text-label font-semibold">{level}</h3>
              {list.length > 0 && <span className="text-label text-muted-foreground tabular-nums">{list.length}</span>}
              {parent !== undefined && <Button variant="ghost" size="xs" className="ml-auto" disabled={busy} aria-label={`${level} 추가`} onClick={() => setNaming({ type: "add", parent: parent?.id ?? null })}><Plus />추가</Button>}
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto" onDragOver={(e) => { if (e.target === e.currentTarget) drag.over(e, null) }}>
              <ul>
                {list.map((c) => {
                  if (naming?.type === "rename" && naming.id === c.id) return <li key={c.id}>
                    <CategoryNameField target={naming} categories={categories} edit={edit} onDone={(back) => { setNaming(null); if (back) focusSoon({ id: c.id }) }} />
                  </li>
                  const open = path.includes(c), last = c.id === picked
                  const branch = categories.some((x) => x.parent === c.id)
                  return <li key={c.id} {...drag.source(c.id)}
                    onDragOver={(e) => drag.over(e, { id: c.id, side: halfOf(e) })}
                    onDrop={drag.drop}
                    onContextMenu={(e) => { e.preventDefault(); if (!busy) setMenu(c.id) }}
                    className={cn("relative flex h-8 items-center gap-1 rounded-md pr-1", last ? "face-selected" : open ? "bg-field" : "hover:bg-field", drag.dragging === c.id && "opacity-50")}>
                    <ListButton data-folder={c.id} tabIndex={c === stop ? 0 : -1} aria-current={open || undefined} title={c.name}
                      className={cn("h-8 flex-1 gap-1 py-0 hover:bg-transparent", open && "font-semibold")}
                      onClick={() => setPicked(c.id)} onKeyDown={(e) => onKeyDown(e, c, list)}>
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      {edit.busy === c.id ? <Loader2 role="status" aria-label="저장하는 중" className="motion-safe:animate-spin text-muted-foreground" />
                        : c.total != null && <span className={cn("font-normal tabular-nums", c.total ? "text-muted-foreground" : "text-subtle-foreground")}>{formatCount(c.total)}</span>}
                      <ChevronRight aria-hidden className={cn("text-subtle-foreground", !branch && "invisible")} />
                    </ListButton>
                    <CategoryActions category={c} categories={categories} edit={edit} open={menu === c.id} onOpenChange={(next) => setMenu(next ? c.id : null)} tabIndex={c === stop ? 0 : -1}
                      onName={(target) => { if (target.type === "add") setPicked(c.id); setNaming(target) }} onSort={(order) => sort(c.id, order)} onRemove={() => void remove(c)} />
                    {drag.spot?.id === c.id && <DropLine side={drag.spot.side} />}
                  </li>
                })}
              </ul>
              {adding && <CategoryNameField key={naming.parent ?? "root"} target={naming} categories={categories} edit={edit} onDone={(back) => { setNaming(null); if (back) focusSoon({ id: naming.parent ?? list[0]?.id ?? null }) }} />}
              {!list.length && !adding && <EmptyMessage className="break-keep">{parent === undefined ? `${CATEGORY_LEVELS[depth - 1]}를 고르면 보입니다.` : depth ? "하위 분류가 없습니다." : "아직 만든 분류가 없습니다."}</EmptyMessage>}
            </div>
          </section>
        })}
      </div>
      {edit.error && <div className="shrink-0 px-5 pb-4"><Alert variant="destructive"><AlertDescription>{edit.error}</AlertDescription></Alert></div>}
    </div>
  </DialogFrame>
}
