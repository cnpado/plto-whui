import assert from "node:assert/strict"
import { test } from "node:test"
import type { ErpGrid, ErpRow, ErpSnapshot } from "@/bridge/erp-grid"
import { countSelection } from "@/bridge/grid-selection"
import { rowActions } from "./grid-actions"
import { memoCell, rowMemoLevel } from "./grid-memo"

function setup(bundles: unknown[], isOrderList = true) {
  const rows: ErpRow[] = bundles.map((bundle_no, i) => ({
    uid: String(i), entity: { bundle_no }, isSelected: true,
  }))
  const opened: ErpRow[] = []
  const snapshot = () => ({
    rows: rows.filter(r => r.visible !== false), ...countSelection(rows, false),
  }) as ErpSnapshot
  const grid = {
    isOrderList, snapshot, findAction: () => null,
    detailButton: (row: ErpRow) => ({ disabled: false, click: () => opened.push(row) }),
    templateButton: () => null,
  } as unknown as ErpGrid
  const detail = () => rowActions(grid, rows.at(-1)!, !isOrderList, snapshot()).detail!
  return { rows, opened, detail, grid, snapshot }
}

test("한 묶음에서 우클릭한 주문만 열고 선택은 유지한다", () => {
  const { rows, opened, detail } = setup([123, "123", "123"])
  const action = detail()
  assert.equal(action.disabled, false)
  action.click(new Event("click"))
  assert.deepEqual(opened, [rows[2]])
  assert.equal(rows.every(r => r.isSelected), true)
})

test("다른 묶음, 묶음번호 누락, 상품 다중 선택은 상세를 열지 않는다", () => {
  for (const { detail, opened } of [setup([1, 2]), setup([0, "0"]), setup([null, ""]), setup([1, 1], false)]) {
    const action = detail()
    assert.equal(action.disabled, true)
    action.click(new Event("click"))
    assert.deepEqual(opened, [])
  }
  assert.equal(setup([null]).detail().disabled, false)
})

test("메뉴를 연 뒤 다른 묶음이 선택되면 숨겨진 행도 실행 시 다시 검사한다", () => {
  const { rows, opened, detail } = setup([2, 1, 1])
  rows[0].isSelected = false
  rows[0].visible = false
  const action = detail()
  assert.equal(action.disabled, false)
  rows[0].isSelected = true
  action.click(new Event("click"))
  assert.deepEqual(opened, [])
  assert.equal(detail().disabled, true)
})

test("마스터상품과 하위 상품이 함께 선택되면 어느 행에서든 마스터상품을 연다", () => {
  const { rows, opened, grid, snapshot } = setup([1, 1, 1, 1], false)
  rows.forEach((r, i) => { r.entity = { sale_no: i < 3 ? 7 : 8, shop_cd: i === 1 ? "Z000" : "A" } })
  rows[3].isSelected = false
  const detail = (i: number) => rowActions(grid, rows[i], true, snapshot()).detail!
  for (const i of [0, 1]) {
    const action = detail(i)
    assert.equal(action.disabled, false)
    assert.equal(action.label, "마스터상품 상세")
    action.click(new Event("click"))
  }
  assert.deepEqual(opened, [rows[1], rows[1]])
  assert.deepEqual(rows.map(r => r.isSelected), [true, true, true, false])
  // 메뉴를 연 뒤 다른 상품이 섞이면 열지 않는다.
  const stale = detail(1)
  rows[3].isSelected = true
  stale.click(new Event("click"))
  assert.equal(opened.length, 2)
  assert.equal(detail(1).disabled, true)
  // 마스터상품 없이 하위 상품만 여럿이면 막는다.
  rows[1].isSelected = rows[3].isSelected = false
  assert.equal(detail(0).disabled, true)
  // 하위 상품 하나만 고르면 그 상품을 연다.
  rows[2].isSelected = false
  detail(0).click(new Event("click"))
  assert.equal(opened.at(-1), rows[0])
})

test("주문과 상품의 메모 열은 각각의 권한을 유지하고 같은 방식으로 접힌 상세를 연다", () => {
  const { grid, rows } = setup([1])
  const row = rows[0]
  let opened = 0
  const open = () => { opened++ }
  assert.equal(memoCell(grid, row, false, open), null)
  assert.equal(memoCell(grid, row, true, open), null)
  Object.assign(row.entity, { memo_yn: 1, uniq: 17, ol_shop_no: 17, prod_no: 17 })
  const order = memoCell(grid, row, false, open)!
  const event = new Event("click")
  order.open(event)
  assert.equal(event.cancelBubble, false)
  const flags = { flags: [{ code: "prod_no" as const, target: "17", memo: "1", by: "1", at: 1 }], notes: [], ready: true, names: {} }
  assert.equal(rowMemoLevel(flags, row), "open")
  assert.equal(rowMemoLevel(flags, row, "prod_no"), "pinned")
  assert.equal(rowMemoLevel(flags, row, "ol_shop_no"), "open")
  grid.templateButton = () => ({ disabled: false, click: () => {} })
  const product = memoCell(grid, row, true, open)!
  product.open(event)
  assert.equal(event.cancelBubble, true)
  assert.equal(opened, 2)
  grid.templateButton = () => ({ disabled: true, click: () => {} })
  assert.equal(memoCell(grid, row, true, open)?.disabled, true)
})
