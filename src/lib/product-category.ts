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
