import assert from "node:assert/strict"
import { test } from "node:test"
import type { ErpGrid, ErpRow } from "./erp-grid"
import { activeRow, serviceDetail, workspaceFor } from "./grid-workspace"

test("원본 답변을 붙이는 표와 상품 편집 표, 주문 상세 표, 일반 표를 한 번만 고른다", () => {
  const views = { service: () => "service", product: () => "product", order: () => "order", list: () => "list" }
  const choose = (attrs: object, match = false) => workspaceFor({ ...attrs, gridEl: { closest: () => match } } as unknown as ErpGrid, views)
  assert.equal(choose({ serviceKind: "inquiry" }), "service")
  assert.equal(choose({ skuProduct: true }), "product")
  assert.equal(choose({}, true), "product")
  assert.equal(choose({ isOrderList: true }), "order")
  assert.equal(choose({}), "list")
  const row: ErpRow = { uid: "1", isSelected: false, entity: { uniq: 42 } }
  assert.deepEqual(activeRow(row), { row, uniq: "42" })
})

test("열려 있는 원본 상세는 다시 그려도 유지하고 화면 전환 시 같은 노드와 탭을 복원한다", () => {
  const calls: string[] = []
  const marker = { replaceWith: (el: unknown) => { assert.equal(el, node); calls.push("restore") } }
  const node = { slot: "", before: (el: unknown) => assert.equal(el, marker), removeAttribute: (attr: string) => calls.push(attr) }
  const view = {
    isConnected: true,
    ownerDocument: { createComment: () => marker },
    querySelector(query: string) {
      if (query === "[left-content-summary]") return node
      if (query.includes("tabAction(3)")) return null
      return { click: () => calls.push(query.includes("tabAction(1)") ? "summary" : "original") }
    },
  }
  const grid = { wrapper: { closest: () => view }, serviceKind: "inquiry", serviceRow: () => ({}) } as unknown as ErpGrid
  const { tabs } = serviceDetail(grid)
  assert.deepEqual(tabs.map(t => t.label), ["답변", "요약"])
  const detach = tabs[1].mount({ append(el: unknown) { assert.equal(el, node); calls.push("attach") } } as unknown as Element, "example")
  assert.equal(node.slot, "example")
  assert.equal(tabs[1].mount, serviceDetail(grid).tabs[1].mount)
  detach?.()
  assert.deepEqual(calls, ["summary", "attach", "slot", "restore", "original"])
})
