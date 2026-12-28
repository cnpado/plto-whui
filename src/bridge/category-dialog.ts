/*
 * 플토 「카테고리 템플릿 설정」 창(SetCategoryCtrl)을 새 화면에 잇는다.
 *
 * 창과 컨트롤러(조회·저장·설정)는 플토 것을 쓰고, 양식만 새 화면(ui/CategoryTemplateDialog)이 붙을 자리로 바꾼다.
 * 쇼핑몰 상세 양식은 쇼핑몰마다 달라 플토 것을 #test_N에 그대로 그린다. 새 화면은 그 자리를 <slot>으로 보여 준다.
 *
 * 원본에서 고친 동작
 * - 상세를 펼친 채 템플릿이나 검색 결과를 바꾸면 이전 분류가 남았다. 먼저 접고, 바뀐 값으로 다시 펼친다.
 * - 다시 검색하면 상세에서 확인한 분류까지 덮어썼다. 확인한 분류는 남긴다.
 * - 상세의 「초기화」는 이 창에 함수가 없었다.
 * - 조회에 실패하면 로딩 표시가 끝나지 않았다.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

export interface CategoryTemplate { id: number; name: string }
export type TemplateTab = "all" | "recently" | "bookmark"

/** none: 비어 있음, saved: 템플릿에 저장된 값, pending: 저장할 값, check: 상세를 열어 확인해야 하는 값 */
export type ShopStatus = "none" | "saved" | "pending" | "check"

export interface CategoryShop {
  key: string
  name: string
  account: string
  category: string
  status: ShopStatus
  /** 고정된 쇼핑몰은 바꿀 수 없다. */
  pinned: boolean
  /** 검색한 뒤 고를 수 있는 분류 */
  candidates: string[]
  chosen: number
  /** 분류 검색을 지원하는 쇼핑몰인지 */
  searchable: boolean
}

export interface CategoryDialogView {
  products: number
  templates: Record<TemplateTab, CategoryTemplate[]>
  selected: number | "new" | null
  shops: CategoryShop[]
  /** 저장할 쇼핑몰 수 */
  saveCount: number
  /** 모든 쇼핑몰의 분류가 정해졌는지 */
  ready: boolean
  /** 마지막으로 검색한 말. 검색 전이면 비어 있다. */
  searched: string
  open: number | null
  opening: number | null
  busy: "template" | "search" | "save" | "apply" | null
}

export interface CategoryDialogSource {
  subscribe(listener: () => void): () => void
  view(): CategoryDialogView
  select(template: CategoryTemplate): void
  create(): void
  search(word: string): void
  choose(shop: number, candidate: number | null): void
  toggle(shop: number): void
  save(): void
  apply(): void
  close(): void
}

const FUNCTIONS = ["setCategory", "createCategory", "findCategory", "infoOpen", "changeUpdate", "resetCateSearch", "getSelectionCateClass", "saveCateTemplate", "ok", "close"]

const isCategoryDialog = (scope: Any) =>
  "master_prod_count" in (scope ?? {}) && Array.isArray(scope.selected_shop) && Array.isArray(scope.categoryList?.all) &&
  FUNCTIONS.every((name) => typeof scope[name] === "function")

const STATUS: Record<string, ShopStatus> = { "border-success": "pending", "border-blue-600": "pending", "border-danger": "check" }

/** 컨트롤러를 새 화면이 쓰는 값과 동작으로 바꾼다. 모르는 모양이면 null. */
export function categoryDialogSource(scope: Any, services: Any, detailAt: (index: number) => HTMLElement | null): CategoryDialogSource | null {
  if (!isCategoryDialog(scope)) return null
  const { infoOpen, changeUpdate } = scope
  const $timeout = services.get("$timeout")
  const toast = (text: string) => services.get("commonSVC").showToaster("error", "실패", text)
  const listeners = new Set<() => void>()
  let busy: CategoryDialogView["busy"] = null
  let opening: number | null = null
  let searched = ""

  const shops = (): Any[] => scope.selected_shop
  const valueOf = (shop: Any) => scope.updateCateData[shop.shop_cd]?.[shop.shop_id] || null
  const setValue = (shop: Any, value: Any) => { (scope.updateCateData[shop.shop_cd] ??= {})[shop.shop_id] = value }
  const isOpen = (index: number) => {
    const el = detailAt(index)
    return !!el && el.style.display !== "none"
  }
  const openIndex = () => shops().findIndex((_, i) => isOpen(i))
  const options = (shop: Any): Any[] => {
    const origin = scope.originData[shop.shop_cd]?.[shop.shop_id]
    const all = [origin?.category_names ? origin : null, ...(scope.applyList[shop.shop_cd]?.[shop.shop_id] ?? []), ...(scope.simCateList?.[shop.pa_shop_cd] ?? [])]
    return [...new Set(all.filter(Boolean))]
  }

  const read = (): CategoryDialogView => {
    const open = openIndex()
    const { all, recently, bookmark } = scope.categoryList
    return {
      products: scope.master_prod_count,
      templates: { all, recently: recently ?? [], bookmark: bookmark ?? [] },
      selected: scope.sol_cate_no ?? null,
      saveCount: scope.saveCnt ?? 0,
      ready: !!scope.sol_cate_no && !!scope.saveFlag,
      searched, busy, opening,
      open: open < 0 ? null : open,
      shops: shops().map((shop) => {
        const value = valueOf(shop)
        const candidates = scope.search_yn && !shop.pin_yn ? options(shop) : []
        return {
          key: `${shop.shop_cd}|${shop.shop_id}`, name: shop.shop_name, account: shop.shop_id, pinned: !!shop.pin_yn,
          category: value?.category_names ?? "",
          status: value ? STATUS[scope.getSelectionCateClass(value)] ?? "saved" : "none",
          candidates: candidates.map((c) => c.category_names ?? ""), chosen: candidates.indexOf(value),
          searchable: !!shop.scrap_cate_yn,
        }
      }),
    }
  }
  let view = read()
  const notify = () => {
    view = read()
    listeners.forEach((l) => l())
  }
  // 상세의 확인, 플토가 띄운 저장 창처럼 새 화면 밖에서 바뀐 값도 따라간다.
  scope.$watch(() => [scope.sol_cate_no, scope.saveFlag, scope.saveCnt, scope.search_yn, scope.categoryList.all.length, openIndex(),
    ...shops().map((s) => `${valueOf(s)?.category_names}/${scope.getSelectionCateClass(valueOf(s))}`)].join("|"), notify)

  /** 플토 함수는 화면 갱신(digest) 안에서 시작해야 양식을 그린다. */
  const native = <T,>(fn: () => T): T => {
    let result!: T
    if (scope.$root.$$phase) result = fn()
    else scope.$apply(() => { result = fn() })
    return result
  }
  const work = async (kind: NonNullable<CategoryDialogView["busy"]>, run: () => Promise<unknown>) => {
    if (busy || opening !== null) return
    busy = kind
    notify()
    try {
      await run()
    } finally {
      busy = null
      notify()
    }
  }

  const collapse = () => {
    const index = openIndex()
    if (index >= 0) void native(() => infoOpen(index, shops()[index]))
    return index
  }
  const expand = async (index: number) => {
    if (index < 0 || opening !== null) return
    opening = index
    notify()
    try {
      await native(() => infoOpen(index, shops()[index]))
      await $timeout(() => {})
    } catch {
      toast("쇼핑몰 카테고리 상세를 불러오지 못했습니다. 다시 펼쳐 주세요.")
    } finally {
      opening = null
      notify()
    }
  }
  /** 접힌 줄에서는 저장할 개수만 다시 센다. */
  const recount = (index: number) => native(() => changeUpdate(index, "category_selection", shops()[index]))

  // 상세의 「확인」은 끝나면 이 함수로 자기 줄을 접는다.
  scope.infoOpen = async (index: number) => {
    const same = collapse() === index
    notify()
    if (!same) await expand(index)
  }
  // 상세의 「초기화」: 아직 저장하지 않은 변경을 버리고 고른 템플릿의 분류로 되돌린다.
  scope.shopInfoDelete = async () => {
    const index = collapse()
    const shop = shops()[index]
    if (!shop) return
    if (!valueOf(shop)?.isOrigin) {
      setValue(shop, scope.originData[shop.shop_cd]?.[shop.shop_id] || "")
      if (scope.applyList[shop.shop_cd]) scope.applyList[shop.shop_cd][shop.shop_id] = []
      await recount(index)
    }
    await expand(index)
  }

  const clearSearch = () => {
    searched = ""
    scope.search.word = ""
    scope.search_yn = false
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    view: () => view,
    select: (template) => void work("template", async () => {
      collapse()
      try {
        await native(() => scope.setCategory(template))
        await $timeout(clearSearch)
      } catch {
        await $timeout(() => {
          scope.cateLoadYn = false
          scope.sol_cate_no = undefined
        })
        toast("카테고리 템플릿을 불러오지 못했습니다. 다시 선택해 주세요.")
      }
    }),
    create: () => void work("template", async () => {
      collapse()
      native(() => scope.createCategory())
      searched = ""
      await scope.resetCateSearch(true)
    }),
    search: async (word) => {
      let index = -1
      await work("search", async () => {
        index = collapse()
        const kept = shops().map((shop) => ({ shop, value: valueOf(shop) })).filter(({ value }) => value?.isApply && !value.isOrigin)
        scope.search.word = word
        scope.search_yn = false
        await native(() => scope.findCategory())
        searched = scope.search_yn ? word : ""
        for (const { shop, value } of kept) setValue(shop, value)
        if (kept.length) await recount(shops().indexOf(kept[0].shop))
      })
      await expand(index)
    },
    choose: async (index, candidate) => {
      const shop = shops()[index]
      if (!shop || busy || opening !== null) return
      const reopen = collapse() === index
      setValue(shop, candidate === null ? "" : options(shop)[candidate] ?? "")
      await recount(index)
      notify()
      if (reopen) await expand(index)
    },
    toggle: (index) => { if (!busy && opening === null) void scope.infoOpen(index) },
    save: () => void work("save", async () => {
      const created = scope.sol_cate_no === "new"
      try {
        await native(() => scope.saveCateTemplate())
        if (!created || scope.sol_cate_no === "new") return
        const list = await services.get("categoryModel").categorySelectList()
        if (Array.isArray(list?.data?.all)) await $timeout(() => { scope.categoryList = list.data })
      } catch {
        // 실패 안내는 플토가 띄운다. 새 템플릿의 이름 창을 닫은 것도 여기로 온다.
      }
    }),
    apply: () => void work("apply", async () => {
      try {
        await native(() => scope.ok())
      } catch {
        toast("설정 결과를 확인하지 못했습니다. 상품의 카테고리를 확인한 뒤 다시 시도해 주세요.")
      }
    }),
    close: () => native(() => scope.close()),
  }
}

/** 새 화면이 붙을 자리와 플토가 쇼핑몰 상세를 그릴 자리. 상세 양식의 공통 모양은 .modal-body 안에만 적용된다. */
const markup = (count: number) => `<div data-whui-category-host><fieldset slot="detail" class="modal-body" ng-disabled="matchingData.pin_yn">${
  Array.from({ length: count }, (_, i) => `<div id="test_${i}" style="display: none"></div>`).join("")}</fieldset></div>`

const installed = new WeakSet<object>()

export function installCategoryDialog(services: Any, enabled: () => boolean, mount: (host: HTMLElement, source: CategoryDialogSource) => () => void) {
  const stack = services?.get("$uibModalStack")
  if (typeof stack?.open !== "function" || installed.has(stack)) return
  installed.add(stack)
  const original = stack.open
  stack.open = function (this: unknown, instance: unknown, options: Any) {
    const scope = options?.scope
    if (!enabled() || typeof options?.content !== "string" || !isCategoryDialog(scope)) return original.call(this, instance, options)
    const result = original.call(this, instance, { ...options, content: markup(scope.selected_shop.length) })
    const modal: HTMLElement | undefined = stack.getTop()?.value.modalDomEl?.[0]
    if (!modal) return result
    modal.dataset.whuiCategory = ""
    modal.setAttribute("aria-label", "카테고리 템플릿 설정")
    const source = categoryDialogSource(scope, services, (index) => modal.querySelector<HTMLElement>(`#test_${index}`))!
    // 창 틀은 원본 양식을 읽은 뒤에 그려진다.
    let unmount: (() => void) | undefined
    const attach = () => {
      const host = modal.querySelector<HTMLElement>("[data-whui-category-host]")
      if (host) unmount = mount(host, source)
      return !!host
    }
    const observer = new MutationObserver(() => { if (attach()) observer.disconnect() })
    if (!attach()) observer.observe(modal, { childList: true, subtree: true })
    scope.$on("$destroy", () => {
      observer.disconnect()
      unmount?.()
    })
    return result
  }
}
