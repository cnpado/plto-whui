/*
 * 상품 표 왼쪽의 분류 폴더(플토의 「마스터상품 사용자 임의 분류」).
 * 폴더를 고르면 유형 탭의 건수와 표가 함께 바뀌므로 탭과 표를 감싸는 자리에 둔다.
 * 접으면 유형 탭 줄 맨 앞에 버튼만 남고, 걸린 분류의 이름과 해제 버튼을 보인다.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { ChevronRight, Loader2, Folder, FolderOpen, FolderTree, PanelLeftClose, Settings2, X } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { categoryPath, categoryRows, type ProductCategory } from "@/lib/product-category"
import { cn } from "@/lib/utils"

/** 끄는 상품을 접힌 폴더 위에 이만큼 두면 펼친다. */
const OPEN_AFTER = 600

/** 고른 폴더. 플토가 미분류만 조회하는 조건을 주지 않아 미분류는 두지 않는다(2026-12-28 확인). */
export type CategoryPick = "all" | number

export interface CategoryPanelProps {
  categories: ProductCategory[]
  /** 분류를 걸지 않았을 때의 마스터상품 수. 모르면 비워 둔다. */
  total?: number
  value: CategoryPick
  onChange: (value: CategoryPick) => void
  status?: "ready" | "loading" | "failed"
  onRetry?: () => void
  /** 플토의 분류 관리 창 */
  onManage?: () => void
  /** 상품을 폴더로 끌어 넣기. 끄는 상품이 없으면 active가 false다. */
  drop?: { active: boolean; onDrop: (id: number) => void }
  /** 상품을 넣고 있는 폴더 */
  saving?: number | null
}

interface Row {
  key: CategoryPick
  name: string
  count?: number
  depth: number
  parent: number | null
  branch: boolean
  open: boolean
}

const pickName = (categories: ProductCategory[], value: CategoryPick) =>
  value === "all" ? "" : categoryPath(categories, value).map((c) => c.name).join(" > ")

export function CategoryPanel({ categories, total, value, onChange, status = "ready", onRetry, onManage, onCollapse, drop, saving }: CategoryPanelProps & { onCollapse: () => void }) {
  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set())
  const [focused, setFocused] = useState<CategoryPick>(value)
  const tree = useRef<HTMLDivElement>(null)
  // 끄는 상품이 올라와 있는 폴더
  const [over, setOver] = useState<number | null>(null)
  const target = drop?.active ? over : null
  useEffect(() => {
    if (target == null) return
    const timer = window.setTimeout(() => setExpanded((prev) => prev.has(target) ? prev : new Set([...prev, target])), OPEN_AFTER)
    return () => window.clearTimeout(timer)
  }, [target])

  // 고른 폴더가 접힌 상위 안에 숨지 않게 한다.
  useEffect(() => {
    setFocused(value)
    if (typeof value !== "number") return
    const parents = categoryPath(categories, value).slice(0, -1)
    setExpanded((prev) => parents.every((c) => prev.has(c.id)) ? prev : new Set([...prev, ...parents.map((c) => c.id)]))
  }, [categories, value])

  const rows = useMemo<Row[]>(() => [
    ...(query.trim() ? [] : [{ key: "all" as const, name: "전체 상품", count: total, depth: 0, parent: null, branch: false, open: false }]),
    ...categoryRows(categories, expanded, query).map((c): Row => ({ key: c.id, name: c.name, count: c.total, depth: c.depth, parent: c.parent, branch: c.branch, open: c.open })),
  ], [categories, expanded, query, total])
  // 초점을 둘 줄이 접히거나 걸러지면 첫 줄이 대신 받는다.
  const tabStop = rows.some((r) => r.key === focused) ? focused : rows[0]?.key

  const toggle = (id: number) => setExpanded((prev) => {
    const next = new Set(prev)
    if (!next.delete(id)) next.add(id)
    return next
  })
  const focusRow = (row: Row | undefined) => {
    if (!row) return
    setFocused(row.key)
    tree.current?.querySelector<HTMLElement>(`[data-category="${row.key}"]`)?.focus()
  }
  const onKeyDown = (e: KeyboardEvent, row: Row, i: number) => {
    const searching = !!query.trim()
    if (e.key === "ArrowDown") focusRow(rows[i + 1])
    else if (e.key === "ArrowUp") focusRow(rows[i - 1])
    else if (e.key === "Home") focusRow(rows[0])
    else if (e.key === "End") focusRow(rows.at(-1))
    else if (e.key === "ArrowRight" && row.branch) {
      if (row.open) focusRow(rows[i + 1])
      else toggle(row.key as number)
    } else if (e.key === "ArrowLeft") {
      if (row.open && !searching) toggle(row.key as number)
      else focusRow(rows.find((r) => r.key === row.parent))
    } else if (e.key === "Enter" || e.key === " ") onChange(row.key)
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <aside className="face-panel flex h-full flex-col rounded-lg bg-background" aria-label="상품 분류">
      <header className="flex h-11 shrink-0 items-center gap-1 pr-2 pl-4">
        <span className="panel-heading mr-auto">분류</span>
        {onManage && (
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" title="분류 관리" aria-label="분류 관리" onClick={onManage}>
            <Settings2 />
          </Button>
        )}
        <Button data-category-toggle variant="ghost" size="icon-sm" className="text-muted-foreground" title="분류 접기" aria-label="분류 접기" onClick={onCollapse}>
          <PanelLeftClose />
        </Button>
      </header>
      {status === "loading" ? (
        <div className="flex flex-col gap-3 px-4 py-2" role="status" aria-label="분류를 불러오는 중">
          {[120, 88, 144, 104, 128, 96].map((w) => <span key={w} className="block h-4 motion-safe:animate-pulse rounded bg-muted" style={{ width: w }} />)}
        </div>
      ) : status === "failed" ? (
        <div className="flex flex-col items-center gap-2 px-4 py-6 text-center text-muted-foreground" role="alert">
          <p>분류를 불러오지 못했습니다. 상품 목록은 그대로 쓸 수 있습니다.</p>
          {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>다시 불러오기</Button>}
        </div>
      ) : (
        <>
          {categories.length > 0 && (
            <div className="shrink-0 px-2 pb-2">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return
                  if (e.key === "ArrowDown") { e.preventDefault(); focusRow(rows[0]) }
                  if (e.key === "Escape" && query) { e.stopPropagation(); setQuery("") }
                }}
                placeholder="분류 찾기"
                aria-label="분류 찾기"
                className="h-7 px-2 text-table"
              />
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            <div ref={tree} role="tree" aria-label="상품 분류">
              {rows.map((row, i) => {
                const selected = row.key === value
                const Icon = row.open ? FolderOpen : Folder
                return (
                  <div
                    key={row.key}
                    role="treeitem"
                    data-category={row.key}
                    aria-level={row.depth + 1}
                    aria-selected={selected}
                    aria-expanded={row.branch ? row.open : undefined}
                    tabIndex={row.key === tabStop ? 0 : -1}
                    title={typeof row.key === "number" ? pickName(categories, row.key) : undefined}
                    onClick={() => { setFocused(row.key); onChange(row.key) }}
                    onKeyDown={(e) => onKeyDown(e, row, i)}
                    onDragOver={(e) => {
                      if (!drop?.active || typeof row.key !== "number") return
                      e.preventDefault()
                      e.dataTransfer.dropEffect = "move"
                      if (over !== row.key) setOver(row.key)
                    }}
                    onDragLeave={(e) => {
                      if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setOver((prev) => prev === row.key ? null : prev)
                    }}
                    onDrop={(e) => {
                      if (!drop?.active || typeof row.key !== "number") return
                      e.preventDefault()
                      setOver(null)
                      drop.onDrop(row.key)
                    }}
                    aria-busy={saving === row.key || undefined}
                    style={{ paddingLeft: row.depth * 16 }}
                    className={cn(
                      "flex h-7 cursor-pointer items-center gap-1 rounded-md pr-2 text-table outline-none select-none focus-visible:ring-3 focus-visible:ring-ring-soft focus-visible:ring-inset",
                      selected ? "face-selected font-semibold" : "hover:bg-field",
                      row.key === "all" && "mb-2",
                      row.key === target && cn("ring-2 ring-ring ring-inset", !selected && "bg-ring-soft hover:bg-ring-soft"),
                    )}
                  >
                    {typeof row.key === "number" ? (
                      <>
                        {row.branch ? (
                          <Button
                            variant="ghost" size="icon-xs" tabIndex={-1} aria-hidden
                            className="text-muted-foreground hover:bg-field-hover"
                            onClick={(e) => { e.stopPropagation(); if (!query.trim()) toggle(row.key as number) }}
                          >
                            <ChevronRight className={cn("transition-transform", row.open && "rotate-90")} />
                          </Button>
                        ) : <span className="w-6 shrink-0" />}
                        <Icon className="size-4 shrink-0 text-subtle-foreground" />
                      </>
                    ) : <span className="w-1 shrink-0" />}
                    <span className="min-w-0 flex-1 truncate">{row.name}</span>
                    {saving === row.key ? <Loader2 className="size-4 shrink-0 motion-safe:animate-spin text-muted-foreground" role="status" aria-label="분류에 넣는 중" />
                      : <span className={cn("font-normal tabular-nums", row.count ? "text-muted-foreground" : "text-subtle-foreground")}>{row.count?.toLocaleString()}</span>}
                  </div>
                )
              })}
            </div>
            {!categories.length && <EmptyMessage>아직 만든 분류가 없습니다.</EmptyMessage>}
            {!categories.length && onManage && <Button variant="outline" size="sm" className="mx-auto flex" onClick={onManage}>분류 만들기</Button>}
            {!!categories.length && !rows.length && <EmptyMessage>맞는 분류가 없습니다.</EmptyMessage>}
          </div>
        </>
      )}
    </aside>
  )
}

const WIDTH_KEY = "whui:category-width"
const savedWidth = () => {
  try {
    const n = Number(localStorage.getItem(WIDTH_KEY))
    if (n >= 200 && n <= 400) return n
  } catch { /* 저장소를 못 쓰면 기본 폭 */ }
  return 240
}

/**
 * 분류 폴더 | 유형 탭과 표. 사이 선을 끌어 폴더 폭을 바꾼다(200~400px).
 * 분류가 없는 화면은 category를 null로 준다. 고정 틀이 화면을 바꿔도 표를 다시 만들지 않도록 자리는 늘 같다.
 */
export function CategoryLayout({ category, open: wanted, onOpenChange, tabs, children }: {
  category: CategoryPanelProps | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 유형 탭 줄 */
  tabs: ReactNode
  children: ReactNode
}) {
  const open = wanted && !!category
  const root = useRef<HTMLDivElement>(null)
  const [width] = useState(() => ({ current: savedWidth() }))
  const before = useRef(wanted)
  // 누른 버튼이 사라지므로 반대쪽 버튼으로 초점을 옮긴다.
  useEffect(() => {
    if (before.current === wanted) return
    before.current = wanted
    root.current?.querySelector<HTMLElement>("[data-category-toggle]")?.focus()
  }, [wanted])
  const name = category ? pickName(category.categories, category.value) : ""

  return (
    <div ref={root} className="h-full">
      <ResizablePanelGroup orientation="horizontal">
        {open && (
          <ResizablePanel id="category" groupResizeBehavior="preserve-pixel-size" defaultSize={width.current} minSize={200} maxSize={400}
            onResize={(size) => {
              // 틀이 숨는 동안 재는 0은 남기지 않는다.
              if (size.inPixels < 200) return
              width.current = Math.round(size.inPixels)
              try { localStorage.setItem(WIDTH_KEY, String(width.current)) } catch { /* 이번 화면에만 적용 */ }
            }}>
            <CategoryPanel {...category!} onCollapse={() => onOpenChange(false)} />
          </ResizablePanel>
        )}
        {open && <ResizableHandle />}
        <ResizablePanel id="products" minSize={480}>
          <div className="flex h-full flex-col">
            <div className="flex min-w-0 shrink-0 items-center gap-3">
              {category && !open && (
                <div className="flex min-w-0 shrink-0 items-center rounded-md bg-field">
                  <Button data-category-toggle variant="outline" size="sm" className="min-w-0" title={name || "분류 펼치기"} onClick={() => onOpenChange(true)}
                    // 상품을 끌고 오면 폴더를 펼쳐 넣을 곳을 보인다.
                    onDragEnter={() => { if (category.drop?.active) onOpenChange(true) }}>
                    <FolderTree />
                    <span>분류</span>
                    {name && <span className="max-w-48 truncate font-semibold">{name.split(" > ").at(-1)}</span>}
                  </Button>
                  {name && (
                    <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:bg-field-hover" title="분류 해제" aria-label="분류 해제" onClick={() => category.onChange("all")}>
                      <X />
                    </Button>
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">{tabs}</div>
            </div>
            <div className="min-h-0 flex-1">{children}</div>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
