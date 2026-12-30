/*
 * 고정 틀의 유형 탭과 표를 분류 폴더와 나란히 둔다. 쇼핑몰 상품 관리에서만 폴더가 보인다.
 * 화면을 바꿔도 이 컴포넌트와 표의 자리는 그대로여야 숨겨 둔 표와 수정 초안이 남는다.
 */
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react"

import type { ErpSearch } from "@/bridge/erp-search"
import { assignState, assignToCategory, endCategoryDrag, subscribeAssign } from "@/bridge/category-assign"
import { addCategory, editState, removeCategory, renameCategory, sortCategories, subscribeEdit } from "@/bridge/category-edit"
import { manualRefresh } from "@/bridge/table-refresh"
import { CategoryLayout, type CategoryPanelProps } from "./CategoryPanel"

const OPEN_KEY = "whui:category-open"
const noop = () => () => {}
const zero = () => 0

/** 고른 적이 없으면 표가 좁아지는 화면(1280px 미만)에서는 접어 둔다. */
function savedOpen() {
  try {
    const saved = localStorage.getItem(OPEN_KEY)
    if (saved) return saved === "1"
  } catch { /* 저장소를 못 쓰면 기본값 */ }
  return window.innerWidth >= 1280
}

export function CategoryFrame({ enabled, search, tabs, children }: {
  /** 분류가 있는 화면인지. 검색바가 붙기 전에도 자리를 잡아 표가 밀리지 않게 한다. */
  enabled: boolean
  search: ErpSearch | null
  tabs: ReactNode
  children: ReactNode
}) {
  useSyncExternalStore(search?.subscribe ?? noop, search?.getVersion ?? zero)
  const { drag, saving } = useSyncExternalStore(subscribeAssign, assignState)
  const editing = useSyncExternalStore(subscribeEdit, editState)
  const [open, setOpen] = useState(savedOpen)
  const [late, setLate] = useState(false)
  const data = enabled ? search?.categories() ?? null : null
  const waiting = enabled && !data?.ready
  useEffect(() => {
    setLate(false)
    if (!waiting) return
    const timer = window.setTimeout(() => setLate(true), 20_000)
    return () => window.clearTimeout(timer)
  }, [waiting, search])

  const category: CategoryPanelProps | null = enabled ? {
    categories: data?.categories ?? [],
    total: data?.total,
    value: data?.picked ?? "all",
    status: data?.ready ? "ready" : late ? "failed" : "loading",
    // 저장하지 않은 수정이 있으면 표가 조회를 막을 수 있게 머리말 검색과 같은 길로 보낸다.
    onChange: (value) => search && manualRefresh(search.view, () => search.setCategory(typeof value === "number" ? value : null)),
    onRetry: search ? () => { setLate(false); manualRefresh(search.view, () => search.reload()) } : undefined,
    saving,
    drop: search ? { active: !!drag && !!data?.ready, onDrop: (id) => {
      endCategoryDrag()
      if (drag) assignToCategory(drag.grid, search, drag.masters, id)
    } } : undefined,
    edit: search && data?.ready && search.canEditCategories ? {
      ...editing,
      add: (parent, name) => addCategory(search, parent, name),
      rename: (id, name) => renameCategory(search, id, name),
      sort: (id, order) => void sortCategories(search, id, order),
      remove: (id) => removeCategory(search, id),
    } : undefined,
  } : null

  return (
    <CategoryLayout category={category} open={open} tabs={tabs} onOpenChange={(next) => {
      setOpen(next)
      try { localStorage.setItem(OPEN_KEY, next ? "1" : "0") } catch { /* 이번 화면에만 적용 */ }
    }}>
      {children}
    </CategoryLayout>
  )
}
