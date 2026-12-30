/*
 * 분류 추가, 이름 바꾸기, 순서 바꾸기, 삭제. 플토의 「마스터 상품 임의분류 관리」 창과 같은 요청을 보낸다(2026-12-30 확인).
 * 다른 직원이 그사이 고쳤을 수 있어 보내기 전과 뒤에 분류를 다시 읽는다. 상위를 옮기는 요청은 플토에 없다.
 */
import { ask } from "@/lib/ask"
import { categoryIds, categoryNameError, categoryPath, reorderCategories, siblingsOf, type ProductCategory } from "@/lib/product-category"
import { formatCount } from "@/lib/utils"
import type { ErpSearch } from "./erp-search"
import { injector } from "./erp-shell"
import { send } from "./modal-takeover"
import { manualRefresh } from "./table-refresh"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

/** 플토의 분류 관리 창이 주고받는 분류 한 건 */
interface RawFolder {
  ol_cate_no: number
  pa_ol_cate_no: number | null
  ol_cate_name: string
  order_seq: number
  [key: string]: unknown
}

export interface EditState {
  /** 저장 중인 분류. 새 분류를 만드는 중이면 "new" */
  busy: number | "new" | null
  /** 순서 바꾸기나 삭제가 실패한 이유. 이름의 오류는 입력칸이 보인다. */
  error: string
}

let state: EditState = { busy: null, error: "" }
const listeners = new Set<() => void>()
const set = (next: Partial<EditState>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
export const editState = () => state
export const subscribeEdit = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

const CHANGED = "그사이 분류가 바뀌었습니다. 새로 불러온 목록을 확인한 뒤 다시 시도해 주세요."
const REJECTED = "플토가 바꾸지 못했습니다. 목록을 확인한 뒤 다시 시도해 주세요."

/** 요청에 필요한 것만 받는다. 시험에서는 가짜로 바꾼다. */
export interface CategoryIo {
  list(): Promise<RawFolder[]>
  call(name: "olCateAdd" | "olCateNameEdit" | "olCateSort" | "olCateDelete", params: Any): Promise<Any>
}

export function categoryIo(services: Any): CategoryIo {
  const request = (name: string, params?: Any) => send(services, () => services.get("onlineProductModel")[name](params))
  return {
    list: async () => {
      const list = (await request("olCateList"))?.data
      if (!Array.isArray(list)) throw new Error("분류를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")
      return list
    },
    call: async (name, params) => (await request(name, params))?.data,
  }
}

/** 창이 보이는 순서대로 */
export const toCategories = (list: RawFolder[]): ProductCategory[] => [...list]
  .sort((a, b) => Number(a.order_seq) - Number(b.order_seq))
  .map((c) => ({ id: Number(c.ol_cate_no), parent: c.pa_ol_cate_no == null ? null : Number(c.pa_ol_cate_no), name: String(c.ol_cate_name ?? "") }))

export type CategoryChange =
  | { type: "add"; parent: number | null; name: string }
  | { type: "rename"; id: number; name: string }
  | { type: "sort"; order: number[] }
  /** ids: 확인 창에서 보인, 함께 지울 분류 전부 */
  | { type: "remove"; id: number; ids: number[] }

/** 지금 분류에 바꿀 내용을 맞춰 보고 보낸다. 맞지 않으면 보내지 않는다. */
export async function sendChange(io: CategoryIo, change: CategoryChange) {
  const raw = await io.list()
  const list = toCategories(raw)
  const find = (id: number) => raw.find((c) => Number(c.ol_cate_no) === id)
  const check = (ok: unknown) => { if (!ok) throw new Error(CHANGED) }
  const done = (result: unknown) => { if (result !== "success") throw new Error(REJECTED) }
  const usable = (parent: number | null, name: string, self?: number) => {
    const error = categoryNameError(list, parent, name, self)
    if (error) throw new Error(error)
  }
  if (change.type === "add") {
    const pa = change.parent == null ? undefined : find(change.parent)
    check(change.parent == null || pa)
    usable(change.parent, change.name)
    const depth = change.parent == null ? 0 : categoryPath(list, change.parent).length
    const made = await io.call("olCateAdd", { pa, depth, name: change.name, seq: siblingsOf(list, change.parent).length })
    if (made?.ol_cate_no == null) throw new Error(REJECTED)
  } else if (change.type === "rename") {
    const item = find(change.id)
    if (!item) throw new Error(CHANGED)
    usable(list.find((c) => c.id === change.id)!.parent, change.name, change.id)
    done(await io.call("olCateNameEdit", { ...item, editName: change.name }))
  } else if (change.type === "sort") {
    const first = list.find((c) => c.id === change.order[0])
    const now = first ? siblingsOf(list, first.parent) : []
    check(now.length === change.order.length && now.every((c) => change.order.includes(c.id)))
    done(await io.call("olCateSort", { olCateList: change.order.map((id, i) => ({ ...find(id), order_seq: i })) }))
  } else {
    check(find(change.id))
    const ids = categoryIds(list, change.id)
    check(ids.length === change.ids.length && ids.every((id) => change.ids.includes(id)))
    // 상위만 지워 하위가 떠도는 일이 없도록 가장 안쪽부터 지운다.
    const depth = (id: number) => categoryPath(list, id).length
    for (const id of ids.sort((a, b) => depth(b) - depth(a))) done(await io.call("olCateDelete", { ol_cate_no: id }))
  }
}

/** 보내고, 성공이든 실패든 플토의 실제 분류로 목록을 맞춘다. */
async function apply(search: ErpSearch, busy: number | "new", change: CategoryChange) {
  if (state.busy != null) throw new Error("앞에서 바꾼 분류를 저장하는 중입니다. 잠시 후 다시 시도해 주세요.")
  set({ busy, error: "" })
  const io = categoryIo(injector())
  const refresh = async () => search.updateCategories(toCategories(await io.list()))
  try {
    try {
      await sendChange(io, change)
    } catch (e) {
      await refresh().catch(() => {})
      throw e instanceof Error && e.message ? e : new Error(REJECTED)
    }
    await refresh().catch(() => { throw new Error("저장했지만 분류를 다시 불러오지 못했습니다. 상품 목록을 새로 고쳐 확인해 주세요.") })
  } finally {
    set({ busy: null })
  }
}

export const addCategory = (search: ErpSearch, parent: number | null, name: string) => apply(search, "new", { type: "add", parent, name })
export const renameCategory = (search: ErpSearch, id: number, name: string) => apply(search, id, { type: "rename", id, name })

export async function sortCategories(search: ErpSearch, id: number, order: number[]) {
  if (state.busy != null) return
  const before = search.categories()?.categories ?? []
  // 놓은 자리로 바로 보이고, 실패하면 되돌린다.
  search.updateCategories(reorderCategories(before, order))
  try {
    await apply(search, id, { type: "sort", order })
  } catch (e) {
    // 다시 읽지 못했어도 저장되지 않은 순서를 남기지 않는다.
    const shown = search.categories()?.categories.map((c) => c.id)
    if (shown?.join() === reorderCategories(before, order).map((c) => c.id).join()) search.updateCategories(before)
    set({ error: (e as Error).message })
  }
}

/** 확인을 받고 하위 분류와 함께 지운다. 지웠으면 true. */
export async function removeCategory(search: ErpSearch, id: number): Promise<boolean> {
  if (state.busy != null) return false
  const { categories = [], picked = null } = search.categories() ?? {}
  const item = categories.find((c) => c.id === id)
  if (!item) return false
  const ids = categoryIds(categories, id)
  // 지우면 상품 목록을 다시 조회해야 하므로 저장하지 않은 수정이 있으면 먼저 알린다.
  const reloads = !!item.total || item.total == null || (picked != null && ids.includes(picked))
  let free = !reloads
  if (reloads) manualRefresh(search.view, () => { free = true })
  if (!free) {
    set({ error: "상품 목록을 조회하는 중이거나 저장하지 않은 수정이 있습니다. 마친 뒤 다시 삭제해 주세요." })
    return false
  }
  set({ error: "" })
  const yes = await ask({
    title: `‘${item.name}’ 분류를 삭제할까요?`,
    body: [
      ids.length > 1 ? `하위 분류 ${formatCount(ids.length - 1)}개도 함께 삭제됩니다.` : "",
      `이 분류의 상품은 삭제되지 않고 분류가 없는 상품이 됩니다${item.total ? `(지금 목록 기준 ${formatCount(item.total)}개)` : ""}.`,
      "삭제한 분류는 되돌릴 수 없습니다.",
    ].filter(Boolean).join(" "),
    action: "삭제", destructive: true,
  })
  if (!yes) return false
  let removed = true
  try {
    await apply(search, id, { type: "remove", id, ids })
  } catch (e) {
    removed = false
    set({ error: (e as Error).message })
  }
  // 일부만 지워졌을 수도 있어 남은 분류로 판단한다.
  if (picked != null && !search.categories()?.categories.some((c) => c.id === picked)) search.setCategory(null)
  else if (removed && reloads) search.reload(true)
  return removed
}
