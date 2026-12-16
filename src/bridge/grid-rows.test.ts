import { test } from "node:test"
import assert from "node:assert/strict"
import type { ErpRow } from "./erp-grid"
import { businessRows } from "./grid-rows"
import { countSelection } from "./grid-selection"
import { productTree } from "./product-tree"

function row(uid: string, entity: ErpRow["entity"]): ErpRow {
  return { uid, entity, isSelected: false }
}

const templates = "main.setForm_template_list"
const products = "main.online_product_list"
const sku = "main.prod_product_list"

test("템플릿 42건 + 첫 행을 복사한 그룹 제목 21개에서 실제 템플릿만 남긴다", () => {
  const rows: ErpRow[] = []
  for (let i = 0; i < 21; i++) {
    const template = { template_no: 2 * i + 1, template_name: "공통", shop_id: "shop" + i }
    const heading = row("group" + i, { ...template, groupRowYn: true,
      _uiGridData: { uiGridClass: "ui-grid-group-header-row" } })
    heading.isSelected = true
    rows.push(heading, row("a" + i, template), row("b" + i, { ...template, template_no: 2 * i + 2 }))
  }
  rows[1].isSelected = true
  const data = rows.map(r => r.entity)
  const result = businessRows(rows, data, templates)
  assert.equal(result.length, 42)
  assert.equal(result[0], rows[1])
  assert.equal(result[41], rows[62])
  assert.equal(countSelection(result, false).selectedCount, 1)
  assert.equal(rows.length, 63)
  assert.equal(rows[0].isSelected, true)
})

test("표시 클래스나 그룹 표시만 있는 제목도 제외하고 합포장 행은 보존한다", () => {
  const heading = row("g", { _uiGridData: { uiGridClass: "x ui-grid-group-header-row y" } })
  const copy = row("copy", { groupRowYn: true })
  const normal = row("1", { _uiGridData: { uiGridClass: "ui-grid-bundle-even-row" } })
  const sibling = row("2", { ...normal.entity })
  const rows = [heading, copy, normal, sibling]
  assert.deepEqual(businessRows(rows, rows.map(r => r.entity), "main.order_shipment_order_list"), [normal, sibling])
})

test("갱신 전후 행이 겹치면 순서에 관계없이 새 응답의 객체와 체크 상태를 사용한다", () => {
  for (const [view, key] of [[products, "ol_shop_no"], [sku, "prod_no"], [templates, "template_no"]]) {
    const old = row("old", { [key]: 30, name: "이전" })
    const fresh = row("fresh", { [key]: "30", name: "변경" })
    old.isSelected = true
    for (const pair of [[old, fresh], [fresh, old]]) {
      const result = businessRows(pair, [fresh.entity], view)
      assert.equal(result.length, 1)
      assert.equal(result[0], fresh)
      assert.equal(countSelection(result, false).selectedCount, 0)
    }
  }
})

test("상품명·그룹 번호가 같아도 마스터와 여러 계정 상품을 각각 유지한다", () => {
  const common = { sale_no: 7, shop_sale_name: "상품", template_no: 2 }
  const master = row("master", { ...common, shop_cd: "Z000", ol_shop_no: 101,
    _uiGridData: { uiGridClass: "ui-grid-family-parent-row" } })
  const a = row("a", { ...common, shop_cd: "A001", ol_shop_no: 102 })
  const b = row("b", { ...common, shop_cd: "A001", ol_shop_no: 103 })
  const rows = [master, a, b]
  const result = businessRows([master, a, row("a2", { ...a.entity }), b], rows.map(r => r.entity), products)
  assert.deepEqual(result, rows)
  assert.equal(productTree(result, "", "", false).branches.get("master")?.count, 2)
})

test("번호가 없거나 다른 종류의 화면이면 값이 같아도 실제 행을 합치지 않는다", () => {
  const list = [row("a", { prod_no: 1 }), row("b", { prod_no: 1 }), row("c", { ol_shop_no: 0 }), row("d", { ol_shop_no: 0 })]
  for (const view of [products, "main.other"]) assert.deepEqual(businessRows(list, list.map(r => r.entity), view), list)
})
