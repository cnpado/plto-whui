/*
 * 상품 수정 창에서 「옵션 없음」을 조합형이나 독립형으로 바꿔도 연결된 SKU상품을 잃지 않게 한다.
 * 플토는 옵션 유형을 바꾸는 순간 매칭을 비우고 옵션생성으로 빈 줄을 만든다. 옵션이 하나뿐이면 어느 SKU인지 분명하므로 다시 채운다.
 * 옵션이 둘 이상이면 어느 줄의 SKU인지 알 수 없어 그대로 둔다.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

/** SKU 매칭 창에서 고르면 플토가 줄에 채우는 값 */
const SKU_FIELDS = ["prod_no", "sku_cd", "prod_name", "prod_img", "prod_weight", "attri", "sale_price", "stock_cnt", "stock_cnt_safe", "safe_stock",
  "pack_unit", "depot_no", "depot_name", "set_no", "set_cd", "set_name", "set_prod_list", "main_prod_no", "set_sale_price", "set_img"]
const blank = (v: unknown) => v === undefined || v === null || v === ""

export function keepSku(scope: Any) {
  const { optChange, optFn1 } = scope
  if (typeof optChange !== "function" || typeof optFn1 !== "function") return
  let kept: Any = null
  scope.optChange = function (this: unknown, ...args: unknown[]) {
    if (args[0] !== "옵션없음") {
      const linked = (scope.prodOpt?.matchStockList ?? []).filter((r: Any) => r?.prod_no)
      if (linked.length === 1) kept = { ...linked[0] }
    }
    return optChange.apply(this, args)
  }
  scope.optFn1 = function (this: unknown, ...args: unknown[]) {
    const before = scope.prodOpt?.options_table
    const result = optFn1.apply(this, args)
    const rows = scope.prodOpt?.options_table
    if (kept && rows !== before && rows?.length === 1 && !rows[0].prod_no && blank(rows[0].sku_cd)) {
      for (const key of SKU_FIELDS) if (!blank(kept[key])) rows[0][key] = kept[key]
      const limit = blank(kept.cnt_limit) ? scope.data?.sale_cnt_limit : kept.cnt_limit
      if (blank(rows[0].cnt_limit) && !blank(limit)) rows[0].cnt_limit = limit
    }
    return result
  }
}
