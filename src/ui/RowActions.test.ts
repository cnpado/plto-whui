import assert from "node:assert/strict"
import { test } from "node:test"
import type { ErpGrid, ErpRow, ErpSnapshot } from "@/bridge/erp-grid"
import { countSelection } from "@/bridge/grid-selection"
import { rowActions } from "./RowActions"

function setup(bundles: unknown[], isOrderList = true) {
  const rows: ErpRow[] = bundles.map((bundle_no, i) => ({
    uid: String(i), entity: { bundle_no }, isSelected: true,
  }))
  const opened: ErpRow[] = []
  const snapshot = () => ({
    rows: rows.filter(r => r.visible !== false), ...countSelection(rows, false),
  }) as ErpSnapshot
  const grid = {
    isOrderList, snapshot,
    templateButton: (row: ErpRow) => ({ disabled: false, click: () => opened.push(row) }),
  } as unknown as ErpGrid
  const detail = () => rowActions(grid, rows.at(-1)!, !isOrderList, snapshot()).detail!
  return { rows, opened, detail }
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
  for (const { detail, opened } of [setup([1, 2]), setup([null, ""]), setup([1, 1], false)]) {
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
