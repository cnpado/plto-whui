import { test } from "node:test"
import assert from "node:assert/strict"
import { arrange, defaults, relocate } from "./order-layout"
import type { ErpColumn } from "@/bridge/erp-grid"

const column = (key: string, title = key) => ({ key, title, width: 100, minWidth: 30, maxWidth: 500, pinned: false } as ErpColumn)
const cols = ["delivery", "sale_cnt", "shop_add_opt_name", "shop_opt_name", "shop_sale_name", "to_name", "order_name", "shop_ord_no"].map(k => column(k))
test("공통 열은 ERP가 표시하는 항목만 재배치하고 주문 단계별 나머지 열을 보존한다", () => {
  const source = [...cols, column("extra", "추가옵션수량")]
  const result = arrange(source, defaults)
  assert.deepEqual(result.map(c => c.key), [...defaults.fixed, ...defaults.free, "extra", "delivery"])
  assert.deepEqual(result.filter(c => c.pinned).map(c => c.key), defaults.fixed)
  assert.equal(result[3].width, 280)
  assert.equal(arrange(source, {...defaults, native:true}), source)
  assert.equal(source[0].key, "delivery")
})
test("고정 경계 이동과 너비 변경은 열이 없는 단계를 거쳐도 보존된다", () => {
  const settings = relocate(defaults, arrange(cols, defaults), "sale_cnt", true, "to_name")
  const saved = {...settings, widths:{...settings.widths, sale_cnt:70}}
  assert.equal(arrange(cols.filter(c => c.key !== "sale_cnt"), saved).length, cols.length-1)
  assert.equal(arrange(cols, saved)[2].width, 70)
  assert.equal(arrange(cols, saved)[2].pinned, true)
  assert.equal(relocate(saved, cols, "sale_cnt", false).fixed.includes("sale_cnt"), false)
})
