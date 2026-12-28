/*
 * 플토 「카테고리 템플릿 설정」 창(SetCategoryCtrl)의 동작 보정.
 *
 * 창과 저장 요청은 플토 것을 그대로 쓰고, 창 안에서만 도는 아래 문제를 고친다.
 * - 쇼핑몰 상세를 펼친 채 템플릿을 바꾸면 이전 템플릿의 분류가 남아, 확인을 누르면 옛 분류가 들어간다.
 * - 펼친 채 분류를 검색하면 줄 번호를 다른 목록(matchingInfo)에서 찾고 쇼핑몰 코드도 빠뜨려 상세 조회가 실패한다.
 * - 다른 줄을 펼치면 앞 줄이 빈 채로 열려 있어, 다시 펼칠 때 첫 클릭이 먹지 않는다.
 * - 상세의 「초기화」는 이 창에 함수가 없어 눌러도 반응이 없다.
 * - 템플릿을 연달아 누르면 늦게 온 응답이 섞이고, 조회에 실패하면 로딩 표시가 끝나지 않는다.
 * - 새 템플릿을 만들 때 앞서 고친 개수와 검색 결과가 남는다.
 * - 템플릿 찾기에 괄호 등을 넣으면 정규식 오류로 목록이 멈춘다.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

/** 창 상태. 모양(content/category-dialog)과 하단 안내가 쓴다. */
export type CategoryDialogState = "empty" | "new" | "incomplete" | "ready"

export function dialogState(scope: Any): CategoryDialogState {
  if (!scope.sol_cate_no) return "empty"
  if (scope.sol_cate_no === "new") return "new"
  return scope.saveFlag ? "ready" : "incomplete"
}

const isCategoryDialog = (scope: Any) =>
  "master_prod_count" in (scope ?? {}) && Array.isArray(scope.selected_shop) &&
  ["setCategory", "createCategory", "infoOpen", "changeUpdate", "resetCateSearch"].every((name) => typeof scope[name] === "function")

/** 창의 함수를 고쳐 끼운다. 모르는 모양이면 false를 돌려주고 원본을 그대로 둔다. */
export function repairCategoryDialog(scope: Any, services: Any, modal: ParentNode): boolean {
  if (!isCategoryDialog(scope)) return false
  const { setCategory, createCategory, infoOpen, changeUpdate } = scope
  const $timeout = services.get("$timeout")

  // 플토는 펼친 줄 번호를 selected_shop에서 정하고 matchingInfo에서 읽는다. 같은 목록을 보게 한다.
  Object.defineProperty(scope, "matchingInfo", { configurable: true, enumerable: true, get: () => scope.selected_shop, set: () => {} })

  const rowAt = (index: number) => modal.querySelector<HTMLElement>(`#test_${index}`)
  const isOpen = (index: number) => {
    const row = rowAt(index)
    return !!row && row.style.display !== "none"
  }
  const openRow = () => scope.selected_shop.findIndex((_: unknown, i: number) => isOpen(i))
  scope.infoOpen = (index: number, shop: Any) => {
    scope.selected_shop.forEach((_: unknown, i: number) => {
      if (i !== index && isOpen(i)) rowAt(i)!.style.display = "none"
    })
    return infoOpen(index, shop)
  }
  scope.changeUpdate = (index: number, type: string, shop: Any) => changeUpdate(index, type, scope.selected_shop[index] ?? shop)
  const collapse = () => {
    const index = openRow()
    if (index >= 0) scope.infoOpen(index, scope.selected_shop[index])
    return index
  }
  const clearSearch = () => {
    scope.search.word = ""
    scope.search_yn = false
  }

  scope.setCategory = async (cate: Any) => {
    if (scope.cateLoadYn) return
    collapse()
    try {
      await setCategory(cate)
      await $timeout(clearSearch)
    } catch {
      await $timeout(() => {
        scope.cateLoadYn = false
        scope.sol_cate_no = undefined
      })
      services.get("commonSVC").showToaster("error", "실패", "카테고리 템플릿을 불러오지 못했습니다. 다시 선택해 주세요.")
    }
  }

  scope.createCategory = () => {
    if (scope.cateLoadYn) return
    collapse()
    createCategory()
    // 검색어와 검색 결과를 비우고 저장할 개수를 다시 센다.
    return scope.resetCateSearch(true)
  }

  // 상세의 「초기화」: 아직 저장하지 않은 변경을 버리고 고른 템플릿의 분류로 되돌린다.
  scope.shopInfoDelete = async () => {
    const index = collapse()
    const shop = scope.selected_shop[index]
    if (!shop) return
    const { shop_cd, shop_id } = shop
    if (!scope.updateCateData[shop_cd]?.[shop_id]?.isOrigin) {
      scope.updateCateData[shop_cd][shop_id] = scope.originData[shop_cd]?.[shop_id] || ""
      if (scope.applyList[shop_cd]) scope.applyList[shop_cd][shop_id] = []
    }
    // 접힌 줄에서는 저장할 개수만 다시 센다.
    await scope.changeUpdate(index, "category_selection", shop)
    await $timeout(() => scope.infoOpen(index, shop))
  }

  scope.categoryNameFilter = (cate: Any) => {
    const key = String(scope.categorySearchKey ?? "").trim().toLowerCase()
    return !key || `${cate.name ?? ""} ${cate.id}`.toLowerCase().includes(key)
  }
  return true
}

/** 플토가 다시 그린 목록에 고른 템플릿과 버튼 이름을 표시한다. */
function mark(scope: Any, modal: HTMLElement) {
  const state = dialogState(scope)
  modal.dataset.whuiCategory = state
  for (const item of modal.querySelectorAll(".select-model-ul > li")) {
    if (state !== "empty" && item.querySelector(".text-danger")?.textContent?.trim() === String(scope.sol_cate_no)) item.setAttribute("aria-current", "true")
    else item.removeAttribute("aria-current")
  }
  modal.querySelector('[ng-click="createCategory()"]')?.setAttribute("aria-pressed", String(state === "new"))
  for (const button of modal.querySelectorAll('[ng-click^="infoOpen"]')) button.setAttribute("aria-label", "쇼핑몰 카테고리 상세")
}

const installed = new WeakSet<object>()

export function installCategoryDialog(services: Any, enabled: () => boolean) {
  const stack = services?.get("$uibModalStack")
  if (typeof stack?.open !== "function" || installed.has(stack)) return
  installed.add(stack)
  const original = stack.open
  stack.open = function (this: unknown, instance: unknown, options: Any) {
    const result = original.call(this, instance, options)
    const scope = options?.scope
    if (!enabled() || !isCategoryDialog(scope)) return result
    const modal: HTMLElement | undefined = stack.getTop()?.value.modalDomEl?.[0]
    if (!modal || !repairCategoryDialog(scope, services, modal)) return result
    // 목록은 값이 바뀐 다음에 그려지므로 한 박자 뒤에 표시한다.
    scope.$watch(() => `${scope.sol_cate_no}|${scope.saveFlag}|${scope.categorySearchKey}`, () => { setTimeout(() => mark(scope, modal)) })
    // 검색 전에는 분류 목록이 잠겨 있다. 누르면 검색칸으로 안내한다.
    modal.addEventListener("click", (e) => {
      if (scope.search_yn || !(e.target as Element).closest(".select2-container--disabled")) return
      modal.querySelector<HTMLInputElement>('[ng-model="search.word"]')?.focus()
    })
    return result
  }
}
