import { test } from "node:test"
import assert from "node:assert/strict"
import { cellValue, safeSrc } from "./grid-cell"
import type { ErpColumn, ErpGrid, ErpRow } from "./erp-grid"

function sample(entity: Record<string, unknown>, template: string | null = null) {
  const calls: unknown[] = []
  const row = { entity } as ErpRow
  const grid = {
    cellTemplate: () => template,
    plainValue: (_: unknown, col: ErpColumn) => String(entity[col.key] ?? ""),
    productContentDetail: async (id: number) => {
      calls.push(id)
      return { header_content: "머리말", footer_content: "<br>" }
    },
    run: (expr: string, target: ErpRow, event: Event) => calls.push([expr, target === row, event.type]),
  } as unknown as ErpGrid
  return { calls, value: (key: string) => cellValue(grid, row, { key } as ErpColumn, true) }
}

test("원래 전화와 대체 번호를 구별하고 재고 이동 0과 주문 상태를 표시값으로 넘긴다", () => {
  const original = { order_tel: "0000", order_htel: "010-0000-0010", in_cnt: 0, ord_status: "배송완료" }
  const { value } = sample(original)
  assert.deepEqual(value("order_tel"), { kind: "phone", text: original.order_htel, fallback: true })
  assert.deepEqual(value("order_htel"), { kind: "phone", text: original.order_htel })
  assert.deepEqual(value("in_cnt"), { kind: "subtle", text: "0" })
  assert.deepEqual(value("ord_status"), { kind: "status", tone: "success", children: { kind: "plain", text: "배송완료" } })
  assert.equal(original.order_tel, "0000")
  assert.equal(safeSrc("https://example.invalid/a.png"), true)
  assert.equal(safeSrc("{{source}}"), false)
})

test("적용 정보는 힌트를 열 때만 읽고 원본이 허용한 링크만 실행한다", async () => {
  const entity = { addcontent_name: "기본", addcontent_no: 7, shop_sale_name_addcontent_name: "추가", shop_sale_name_addcontent_no: 8 }
  const { value, calls } = sample(entity, '<a ng-click="grid.appScope.addcontentRule(7)">기본</a>')
  const details = value("addcontent_name")
  if (!details || typeof details === "string" || Array.isArray(details) || details.kind !== "details")
    throw new Error("추가 정보 누락")
  assert.deepEqual(calls, [])
  assert.equal(details.items[0].open, undefined)
  assert.deepEqual(await details.items[1].load(), [{ label: "머리말", present: true }, { label: "꼬리말", present: false }])
  details.items[1].open?.(new Event("click"))
  assert.deepEqual(calls, [7, ["grid.appScope.addcontentRule(7)", true, "click"]])
  assert.equal(sample({ ...entity, shop_cd: "Z000" }).value("addcontent_name"), null)
})
