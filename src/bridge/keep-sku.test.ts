/* 옵션 유형을 바꿔도 SKU 매칭을 지키는지. 상품은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"
import { keepSku } from "./keep-sku"

function fixture(values: number, linked = [{ prod_no: 11, sku_cd: "DEMO-1", prod_name: "예시", pack_unit: 2, cnt_limit: 50, opt_name1: "", sale_opt_seq: 9 }]) {
  const scope: any = {
    data: { sale_cnt_limit: 30 },
    prodOpt: { matchStockList: linked, options_table: [] },
    optChange: () => { scope.prodOpt.matchStockList = [{ prod_img: "빈 그림" }]; return "바꿈" },
    optFn1: () => { scope.prodOpt.options_table = Array.from({ length: values }, (_, i) => ({ attr1: "값" + i, sku_cd: "", prod_img: "빈 그림", pack_unit: 1, sale_opt_seq: i + 1 })) },
  }
  keepSku(scope)
  return scope
}

test("옵션이 하나면 연결돼 있던 SKU와 판매수량을 다시 채우고 옵션 값은 건드리지 않는다", () => {
  const scope = fixture(1)
  assert.equal(scope.optChange(), "바꿈")
  scope.optFn1()
  assert.deepEqual(scope.prodOpt.options_table, [{ attr1: "값0", sku_cd: "DEMO-1", prod_img: "빈 그림", pack_unit: 2, sale_opt_seq: 1, prod_no: 11, prod_name: "예시", cnt_limit: 50 }])
})

test("옵션이 여럿이거나 매칭이 없었으면 플토가 만든 줄을 그대로 둔다", () => {
  const many = fixture(2)
  many.optChange()
  many.optFn1()
  assert.deepEqual(many.prodOpt.options_table.map((r: any) => r.sku_cd), ["", ""])
  const none = fixture(1, [])
  none.optChange()
  none.optFn1()
  assert.equal(none.prodOpt.options_table[0].sku_cd, "")
  assert.equal(none.prodOpt.options_table[0].cnt_limit, undefined)
})

test("옵션을 만들지 못했으면 있던 줄을 바꾸지 않는다", () => {
  const scope = fixture(1)
  scope.optChange()
  const row = { sku_cd: "" }
  scope.prodOpt.options_table = [row]
  const bare: any = { ...scope, prodOpt: { matchStockList: [{ prod_no: 1, sku_cd: "X" }], options_table: [row] }, optChange: () => {}, optFn1: () => false }
  keepSku(bare)
  bare.optChange()
  bare.optFn1()
  assert.deepEqual(row, { sku_cd: "" })
})
