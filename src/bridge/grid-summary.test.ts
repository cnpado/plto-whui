import { test } from "node:test"
import assert from "node:assert/strict"
import type { ErpGrid, ErpRow } from "./erp-grid"
import { rowReferences } from "./grid-lookup"
import { deliverySummary, productSummary, summaryRows } from "./grid-summary"

const settings = { qtyOn: true, qtyOver: 1, shipOn: true, shipMethods: ["방문수령"], badgeImgOn: true, logenQuantity: true }
const row = (uniq: number, bundle = "b"): ErpRow => ({ uid: String(uniq), isSelected: false, entity: {
  uniq, bundle_no: bundle, shop_ord_no: "O", shop_sale_no: "P", shop_sale_name: "주문 상품", sale_cnt: 2,
  sales: 29000, order_htel: "010-0000-0001", order_tel: "000", ship_method: "방문 수령",
  invoice_no: "A", return_invoice_no: "B", carr_no: "C",
} })

test("같은 묶음의 현재 상품부터 보이고 수량·배송 강조와 대체 전화, 송장별 조회를 구별한다", () => {
  const selected = row(2)
  const rows = [row(1), selected, row(3, "c")]
  assert.deepEqual(summaryRows(rows, "2", null).bundle.map(r => r.uid), ["2", "1"])
  assert.equal(summaryRows([], "2", selected).stale, true)
  const noEdit = () => undefined
  const product = productSummary(selected, settings, noEdit, true)
  assert.equal(product.fields.find(f => f.label === "수량")?.emphasis, true)
  const calls: string[] = []
  const grid = { canSeePrice: () => false, run(expr: string, target: ErpRow) {
    assert.equal(target, selected)
    calls.push(expr)
  } } as unknown as ErpGrid
  const fields = deliverySummary(grid, selected, settings, noEdit)
  assert.equal(fields.some(f => f.label === "주문금액"), false)
  assert.equal(fields.find(f => f.label === "배송방법")?.emphasis, true)
  assert.deepEqual(fields.find(f => f.label === "주문자 전화")?.value, { kind: "phone", text: "010-0000-0001", fallback: true })
  fields.forEach(field => field.action?.run(new Event("click")))
  assert.deepEqual(calls, [
    "$root.shipmentTrackingView(row.entity.carr_no, row.entity.invoice_no)",
    "$root.shipmentTrackingView(row.entity.carr_no, row.entity.return_invoice_no)",
  ])
})

test("같은 상품의 번호·아이콘은 한 연결을 쓰고 권한을 다시 확인해도 조회하지 않는다", async () => {
  const selected = row(2)
  const calls: unknown[] = []
  let prices = true
  const grid = {
    isOrderList: true,
    canSeePrice: () => prices,
    async related(target: ErpRow, kind: string, extended: boolean) {
      calls.push([target === selected, kind, extended])
      return { rows: [{ sale_price: 37000, shop_sale_name: "현재 상품" }], partial: false }
    },
    openRelated(target: ErpRow, kind: string) { calls.push([target === selected, kind]) },
  } as unknown as ErpGrid
  const links = rowReferences(grid, selected)
  const source = links("shop_sale_no")!.source
  assert.equal(links("shop_sale_name")?.source, source)
  assert.equal(links("shop_ord_no"), undefined)
  assert.deepEqual(calls, [])
  const data = await source.load(false)
  const amounts = () => data.read()[0].fields.filter(f => f.label?.endsWith("금액") || f.label === "현재 판매가").map(f => f.value)
  assert.deepEqual(amounts(), ["37,000원", "29,000원"])
  prices = false
  assert.deepEqual(amounts(), [])
  source.navigate.run()
  assert.deepEqual(calls, [[true, "product", false], [true, "product"]])
  const inquiry = rowReferences({ ...grid, serviceKind: "inquiry" } as ErpGrid, selected)
  await inquiry("shop_ord_no")!.source.load(true)
  assert.deepEqual(calls[2], [true, "order", true])
})
