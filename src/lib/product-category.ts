/* 플토의 「마스터상품 사용자 임의 분류」를 폴더 목록으로 편다. 화면·ERP에 기대지 않는 계산만 둔다. */

export interface ProductCategory {
  id: number
  parent: number | null
  name: string
  /** 하위 분류까지 더한 마스터상품 수. 지금 조건의 건수를 모르면 없다. */
  total?: number
}

/** 플토의 분류 집계 한 건 */
export interface RawCategory {
  ol_cate_no: number | string
  pa_ol_cate_no?: number | string | null
  ol_cate_name?: string
  accum_cnt?: number | string
}

export const readCategories = (list: RawCategory[]): ProductCategory[] => list.map((c) => ({
  id: Number(c.ol_cate_no),
  parent: c.pa_ol_cate_no == null || c.pa_ol_cate_no === "" ? null : Number(c.pa_ol_cate_no),
  name: String(c.ol_cate_name ?? ""),
  total: Number(c.accum_cnt) || 0,
}))

/** 고른 분류와 모든 하위 분류의 번호. 플토는 준 번호의 상품만 찾으므로 하위까지 함께 보낸다. */
export const categoryIds = (list: ProductCategory[], id: number): number[] =>
  [id, ...list.filter((c) => c.id !== id && categoryPath(list, c.id).some((p) => p.id === id)).map((c) => c.id)]

/** 검색 조건에 든 번호들에서 사용자가 고른 분류. 상위가 함께 들지 않은 것이 고른 분류다. */
export function pickedCategory(list: ProductCategory[], ids: number[]): number | null {
  const set = new Set(ids)
  const top = ids.find((id) => {
    const parent = list.find((c) => c.id === id)?.parent
    return parent == null || !set.has(parent)
  })
  return top ?? null
}

export interface CategoryRow extends ProductCategory {
  depth: number
  branch: boolean
  open: boolean
}

/** 맨 위 분류부터 이 분류까지. 모르는 분류면 빈 배열. */
export function categoryPath(list: ProductCategory[], id: number): ProductCategory[] {
  const byId = new Map(list.map((c) => [c.id, c]))
  const path: ProductCategory[] = []
  for (let c = byId.get(id); c && !path.includes(c); c = c.parent == null ? undefined : byId.get(c.parent)) path.unshift(c)
  return path
}

/** 지금 보일 줄. 이름을 찾는 동안에는 맞는 분류와 그 상위만 모두 펼쳐 보인다. */
export function categoryRows(list: ProductCategory[], expanded: ReadonlySet<number>, query: string): CategoryRow[] {
  const ids = new Set(list.map((c) => c.id))
  const children = new Map<number | null, ProductCategory[]>()
  for (const c of list) {
    // 상위를 찾을 수 없는 분류도 사라지지 않게 맨 위에 둔다.
    const parent = c.parent != null && ids.has(c.parent) ? c.parent : null
    children.set(parent, [...(children.get(parent) ?? []), c])
  }
  const needle = query.trim().toLowerCase()
  const shown = needle
    ? new Set(list.filter((c) => c.name.toLowerCase().includes(needle)).flatMap((c) => categoryPath(list, c.id).map((p) => p.id)))
    : null
  const rows: CategoryRow[] = []
  const add = (parent: number | null, depth: number) => {
    for (const c of children.get(parent) ?? []) {
      if (shown && !shown.has(c.id)) continue
      const branch = (children.get(c.id) ?? []).some((child) => !shown || shown.has(child.id))
      const open = branch && (!!shown || expanded.has(c.id))
      rows.push({ ...c, depth, branch, open })
      if (open) add(c.id, depth + 1)
    }
  }
  add(null, 0)
  return rows
}

export interface CategoryNode extends ProductCategory {
  children: CategoryNode[]
}

/** 메뉴로 펼칠 나무. 상위를 찾을 수 없는 분류는 맨 위에 둔다. */
export function categoryTree(list: ProductCategory[]): CategoryNode[] {
  const nodes = new Map(list.map((c) => [c.id, { ...c, children: [] as CategoryNode[] }]))
  const roots: CategoryNode[] = []
  for (const node of nodes.values()) (node.parent == null ? roots : nodes.get(node.parent)?.children ?? roots).push(node)
  return roots
}

// ---- 분류 고치기 ---------------------------------------------------------------

/** 플토의 분류 단계: 대분류, 중분류, 소분류, 세분류 */
export const CATEGORY_LEVELS = ["대분류", "중분류", "소분류", "세분류"]
const NAME_BYTES = 20

/** 플토와 같은 방식으로 센다. 한글은 2, 영문과 숫자는 1. */
const nameBytes = (name: string) => [...Array(name.length).keys()].reduce((n, i) => n + (name.charCodeAt(i) >> 7 ? 2 : 1), 0)

export const siblingsOf = (list: ProductCategory[], parent: number | null) => list.filter((c) => c.parent === parent)

/** 쓸 수 없는 이름이면 이유. self는 이름을 바꾸는 분류. */
export function categoryNameError(list: ProductCategory[], parent: number | null, name: string, self?: number): string {
  if (!name) return "분류 이름을 입력해 주세요."
  if (nameBytes(name) > NAME_BYTES) return "한글 10자, 영문 20자까지 쓸 수 있습니다."
  if (siblingsOf(list, parent).some((c) => c.id !== self && c.name === name)) return "같은 자리에 이름이 같은 분류가 있습니다."
  return ""
}

/** 같은 상위 안에서 id를 target 앞이나 뒤로 옮긴 순서. 상위가 다르거나 그대로면 null. */
export function movedOrder(list: ProductCategory[], id: number, target: number, side: "before" | "after"): number[] | null {
  const item = list.find((c) => c.id === id), at = list.find((c) => c.id === target)
  if (!item || !at || id === target || item.parent !== at.parent) return null
  const now = siblingsOf(list, item.parent).map((c) => c.id)
  const next = now.filter((x) => x !== id)
  next.splice(next.indexOf(target) + (side === "after" ? 1 : 0), 0, id)
  return next.every((x, i) => x === now[i]) ? null : next
}

/** 한 칸 위(-1)나 아래(1)로 옮긴 순서. 끝이면 null. */
export function steppedOrder(list: ProductCategory[], id: number, step: -1 | 1): number[] | null {
  const item = list.find((c) => c.id === id)
  if (!item) return null
  const siblings = siblingsOf(list, item.parent)
  const target = siblings[siblings.indexOf(item) + step]
  return target ? movedOrder(list, id, target.id, step < 0 ? "before" : "after") : null
}

/** 같은 상위의 분류들만 주어진 순서로 다시 놓는다. */
export function reorderCategories(list: ProductCategory[], order: number[]): ProductCategory[] {
  const byId = new Map(list.map((c) => [c.id, c]))
  let i = 0
  return list.map((c) => order.includes(c.id) ? byId.get(order[i++]!)! : c)
}

/** 고친 분류 목록(next)에 앞서 조회한 건수를 옮긴다. 지운 분류의 상품은 남은 상위의 건수에서 뺀다. */
export function mergeCategories(prev: ProductCategory[], next: ProductCategory[]): ProductCategory[] {
  const kept = new Set(next.map((c) => c.id))
  const totals = new Map(prev.map((c) => [c.id, c.total]))
  for (const c of prev) {
    if (kept.has(c.id) || !c.total) continue
    const parents = categoryPath(prev, c.id).slice(0, -1)
    // 상위도 지워졌으면 그 상위의 건수에 이미 들어 있다.
    if (parents.some((p) => !kept.has(p.id))) continue
    for (const p of parents) {
      const total = totals.get(p.id)
      if (total != null) totals.set(p.id, Math.max(0, total - c.total))
    }
  }
  return next.map((c) => ({ ...c, total: totals.has(c.id) ? totals.get(c.id) : 0 }))
}
