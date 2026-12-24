import { test } from "node:test"
import assert from "node:assert/strict"
import { DispatchGrid } from "./dispatch"
import { ErpGrid, type ErpRow } from "./erp-grid"

const row = (uid: string, bundle_no: unknown) => ({ uid, isSelected: false, entity: { uniq: uid, bundle_no } }) as ErpRow

function orders(rows: ErpRow[], onToggle?: (row: ErpRow) => void) {
  const selection = {
    toggleRowSelection(entity: ErpRow["entity"]) {
      const target = rows.find(r => r.entity === entity)!
      target.isSelected = !target.isSelected
      onToggle?.(target)
    },
  }
  const grid: ErpGrid = Object.create(ErpGrid.prototype, {
    grid: { value: { api: { selection } } },
    productQuery: { value: undefined },
    businessRows: { value: () => rows },
    apply: { value: (fn: () => void) => fn() },
  })
  return { grid, selected: () => rows.filter(r => r.isSelected).map(r => r.uid) }
}

test("대표 체크박스는 같은 묶음 전체를 켜고 끄며 다른 선택은 보존한다", () => {
  const rows = [row("a", 33), row("x", 44), row("b", "33"), row("c", 33)]
  const { grid, selected } = orders(rows)
  grid.toggleRow(rows[1])
  grid.toggleBundle(rows[0])
  assert.deepEqual(selected(), ["a", "x", "b", "c"])
  grid.toggleBundle(rows[0])
  assert.deepEqual(selected(), ["x"])
})

test("대표 행을 포함해 일부만 선택된 묶음은 모두 선택한다", () => {
  const rows = [row("a", 33), row("b", 33)]
  const { grid, selected } = orders(rows)
  grid.toggleRow(rows[0])
  assert.deepEqual(selected(), ["a"])
  grid.toggleBundle(rows[0])
  assert.deepEqual(selected(), ["a", "b"])
})

test("묶음번호가 없는 주문은 서로 묶지 않는다", () => {
  const rows = [row("a", 0), row("b", 0), row("c", ""), row("d", ""), row("e", null), row("f", undefined)]
  const { grid, selected } = orders(rows)
  for (const i of [0, 2, 4]) grid.toggleBundle(rows[i])
  assert.deepEqual(selected(), ["a", "c", "e"])
})

test("ERP가 나머지 행을 먼저 선택해도 다시 해제하지 않는다", () => {
  const rows = [row("a", 33), row("b", 33)]
  const { grid, selected } = orders(rows, target => { rows.forEach(r => { r.isSelected = target.isSelected }) })
  grid.toggleBundle(rows[0])
  assert.deepEqual(selected(), ["a", "b"])
})

test("통합 출고는 페이지가 갈라진 묶음도 전체 선택한다", () => {
  class TestGrid extends DispatchGrid {
    protected schedule() { /* 행 상태를 동기적으로 확인한다. */ }
  }
  class Source extends ErpGrid {
    constructor() {
      const el = { closest: () => null } as unknown as HTMLElement
      super(el, el, {
        rows: [], columns: [], appScope: {}, options: { paginationPageSize: 2, totalItems: 0 },
        api: { pagination: { getPage: () => 1, getTotalPages: () => 1 } },
      }, { get: () => ({}) })
    }
  }
  const grid = new TestGrid(new Source(), [{ uniq: 1, bundle_no: 44 }, { uniq: 2, bundle_no: 33 }, { uniq: 3, bundle_no: 33 }], false)
  grid.toggleBundle(grid.snapshot().rows[1])
  assert.deepEqual(grid.selectedIds(), ["2", "3"])
  grid.toggleBundle(grid.snapshot().rows[1])
  assert.deepEqual(grid.selectedIds(), [])
})
