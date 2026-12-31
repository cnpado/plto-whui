/*
 * 상품 수정 창에서 연 SKU상품 매칭 창에 처음 찾을 말을 넣는다.
 * 플토는 늘 전체 SKU상품을 최근 코드 순으로 열어, 줄에 적은 SKU코드나 지금 상품의 모델명을 다시 입력해야 했다.
 * 값만 넣고 조회와 매칭은 플토가 한다. 다른 화면에서 연 매칭 창은 그대로 둔다.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

const word = (v: unknown) => typeof v === "string" || typeof v === "number" ? String(v).trim() : ""
/** 상품 수정 창마다 마지막으로 찾기를 누른 줄 */
const rows = new WeakMap<object, Any>()

/** 어느 줄에서 매칭 창을 열었는지 기억한다. */
export function rememberSkuRow(scope: Any) {
  const { prodProductSearch } = scope
  if (typeof prodProductSearch !== "function") return
  scope.prodProductSearch = function (this: unknown, ...args: unknown[]) {
    rows.set(scope, (args[1] as Any)?.[args[0] as number])
    return prodProductSearch.apply(this, args)
  }
}

/** 매칭 창이 처음 조회하기 전에 부른다. product는 아래에 열려 있는 상품 수정 창이다. */
export function prefillSkuSearch(picker: Any, product: Any, later: (run: () => void) => void = (run) => { setTimeout(run) }) {
  const row = product && rows.get(product)
  const grid = picker?.productGrid
  const form = grid?.searchForm
  const request = grid?.options?.externalRequestOptions
  if (!row || !form || picker.tabActive !== "productGrid" || word(form.search_word) || typeof request?.requestDidAction !== "function") return
  rows.delete(product)
  // 아직 연결하지 않은 줄에 적은 코드는 찾으려고 적은 것이다.
  const code = row.prod_no ? "" : word(row.sku_cd)
  const model = word(product.data?.model)
  if (!code && !model) return
  const before = form.search_key
  form.search_key = code ? "sku_cd" : "prod_name"
  form.search_word = code || model
  if (code) return
  // SKU상품명에 모델명이 없으면 빈 목록 대신 플토가 원래 보이던 전체 목록을 보인다.
  const { requestDidAction } = request
  request.requestDidAction = function (this: unknown, ...args: unknown[]) {
    request.requestDidAction = requestDidAction
    const result = requestDidAction.apply(this, args)
    if (!Number((args[0] as Any)?.recordsTotal) && form.search_word === model) later(() => {
      form.search_key = before
      form.search_word = ""
      picker.searchDo(true, true)
    })
    return result
  }
}
