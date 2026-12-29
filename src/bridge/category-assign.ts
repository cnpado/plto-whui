/*
 * 마스터상품을 분류에 넣기. 저장은 플토의 「마스터상품 임의분류 설정」 창이 그대로 맡는다(2026-12-28 확인).
 * 창을 보이지 않게 열어 폴더를 고르고 적용한다. 고른 폴더나 상품 수가 다르면 저장하지 않고 닫는다.
 */
import { selectionMasters } from "./product-tree"
import { injector } from "./erp-shell"
import type { ErpGrid, ErpRow } from "./erp-grid"
import type { ErpSearch } from "./erp-search"
import { manualRefresh } from "./table-refresh"
import { categoryPath } from "@/lib/product-category"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

const label = (e: Element) => (e.textContent ?? "").replace(/\s+/g, "")

/** 플토의 「임의분류 설정」 메뉴. 권한이 없어 그리지 않았거나 쓸 수 없으면 null. */
export function assignButton(view: ParentNode): HTMLElement | null {
  const el = [...view.querySelectorAll<HTMLElement>('[ng-click="row.action();"]')].find((e) => label(e) === "마스터상품임의분류설정")
  return el && !el.closest(".disabled, [disabled]") ? el : null
}

export interface AssignRequest {
  /** 누르면 플토 창이 열리는 메뉴 */
  button: { click(): void }
  /** 플토 표의 함수 묶음. 누르는 동안만 selectedData가 마스터상품을 돌려준다. */
  methods: { selectedData: (...args: Any[]) => Any }
  masters: Any[]
  /** 맨 위부터 고른 폴더까지의 번호 */
  path: number[]
}

/** 보이지 않게 둔 창이 이 시간 안에 닫히지 않으면 사용자에게 보인다. */
const REVEAL_MS = 8000

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/**
 * 저장되면 true, 저장하지 않고 닫혔으면 false. 창을 열거나 고르지 못하면 저장하지 않고 오류를 던진다.
 * quiet는 ERP 창과 가림막을 숨기고 보인다. 열기 전에 숨기고 창이 화면에서 지워진 뒤에 푼다.
 */
export async function applyCategory(services: Any, request: AssignRequest, quiet: (on: boolean) => void): Promise<boolean> {
  const stack = services.get("$uibModalStack")
  if (stack.getTop()) throw new Error("먼저 열려 있는 창을 닫아 주세요.")
  let top: Any
  quiet(true)
  try {
    return await drive(services, stack, request, quiet, (t) => { top = t })
  } finally {
    for (let i = 0; i < 40 && top?.value.modalDomEl?.[0]?.isConnected; i++) await wait(25)
    quiet(false)
  }
}

async function drive(services: Any, stack: Any, { button, methods, masters, path }: AssignRequest, quiet: (on: boolean) => void, opened: (top: Any) => void): Promise<boolean> {
  // 쇼핑몰 상품 탭의 selectedData는 마스터상품을 빼므로, 플토가 대상을 읽는 순간에만 바꿔 준다.
  const original = methods.selectedData
  methods.selectedData = () => masters
  try { button.click() } finally { methods.selectedData = original }

  let top: Any
  const ready = () => {
    top = stack.getTop()
    return Array.isArray(top?.value.modalScope?.olCateSearchList) && top.value.modalScope.olCateSearchList.length > 0
  }
  for (let i = 0; i < 100 && !ready(); i++) await wait(50)
  opened(top)
  const scope = top?.value.modalScope
  const cancel = (message: string) => {
    top?.key.dismiss("cancel")
    return new Error(message)
  }
  if (!ready() || typeof scope.olCateSearchSelect !== "function" || typeof scope.apply !== "function" || !Array.isArray(scope.olCateDatas))
    throw cancel("플토의 분류 창을 열지 못했습니다.")

  // 분류 값은 상위부터 이은 번호다. 숫자로 넣으면 앞서 고른 폴더가 남으므로 늘 글자로 넣는다.
  const value = path.join("_")
  if (!scope.olCateSearchList.some((c: Any) => String(c.value) === value)) throw cancel("분류가 바뀌었습니다. 새로고침한 뒤 다시 넣어 주세요.")
  services.get("$rootScope").$apply(() => {
    scope.olCateSearchValue = value
    scope.olCateSearchSelect()
  })
  const picked = scope.olCateDatas.filter(Boolean).map((c: Any) => Number(c.ol_cate_no))
  if (scope.mode !== "setting" || picked.join("_") !== value || Number(scope.selectedLength) !== masters.length)
    throw cancel("고른 분류나 상품을 플토 창에서 확인하지 못해 넣지 않았습니다.")

  // 오래 걸리거나 ERP가 다른 창을 이어서 띄우면 사용자가 볼 수 있게 한다.
  const start = Date.now()
  const watch = setInterval(() => {
    const now = stack.getTop()
    if (Date.now() - start < REVEAL_MS && (!now || now.key === top.key)) return
    clearInterval(watch)
    quiet(false)
  }, 100)
  const closed = top.key.result.then(() => true, () => false)
  try {
    services.get("$rootScope").$apply(() => { scope.apply() })
    return await closed
  } finally {
    clearInterval(watch)
  }
}

const quietModal = (on: boolean) => { document.documentElement.toggleAttribute("data-whui-quiet-modal", on) }

// ---- 끌기와 진행 상태. 표와 폴더 패널이 함께 본다 --------------------------------

export interface AssignState {
  /** 끌고 있는 마스터상품. 아니면 null */
  drag: { grid: ErpGrid; masters: Any[] } | null
  /** 상품을 넣고 있는 폴더 */
  saving: number | null
}

let state: AssignState = { drag: null, saving: null }
const listeners = new Set<() => void>()
const set = (next: Partial<AssignState>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
export const assignState = () => state
export const subscribeAssign = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export const endCategoryDrag = () => { if (state.drag) set({ drag: null }) }

/** 이 행으로 넣을 마스터상품. 고른 행이면 고른 것 전부, 아니면 그 행만. 하위 상품은 자기 마스터상품으로 센다. */
export function mastersFor(grid: ErpGrid, row: ErpRow): Any[] {
  const rows = grid.snapshot().rows
  return selectionMasters(rows, row.isSelected ? rows.filter((r) => r.isSelected) : [row]).map((r) => r.entity)
}

export function startCategoryDrag(grid: ErpGrid, row: ErpRow): number {
  if (state.saving != null) return 0
  const masters = mastersFor(grid, row)
  if (masters.length) set({ drag: { grid, masters } })
  return masters.length
}

/** 분류에 넣고 건수를 다시 조회한다. 저장하지 않은 수정이 있으면 표가 막는다. */
export function assignToCategory(grid: ErpGrid, search: ErpSearch, masters: Any[], id: number) {
  if (state.saving != null || !masters.length) return
  manualRefresh(search.view, () => void run(grid, search, masters, id))
}

async function run(grid: ErpGrid, search: ErpSearch, masters: Any[], id: number) {
  const services = injector()
  set({ saving: id })
  try {
    const button = assignButton(search.view)
    if (!button) throw new Error("이 계정에서는 분류를 바꿀 수 없습니다.")
    const path = categoryPath(search.categories()?.categories ?? [], id).map((c) => c.id)
    if (!path.length) throw new Error("분류를 찾지 못했습니다. 새로고침한 뒤 다시 넣어 주세요.")
    await applyCategory(services, { button, methods: grid.screenMethods, masters, path }, quietModal)
    // 창이 어떻게 닫혔든 실제 건수를 다시 읽는다.
    search.reload(true)
  } catch (e) {
    services?.get("commonSVC").showToaster("error", "실패", e instanceof Error ? e.message : "분류에 넣지 못했습니다.")
  } finally {
    set({ saving: null })
  }
}
