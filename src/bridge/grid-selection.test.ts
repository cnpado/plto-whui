import { test } from "node:test"
import assert from "node:assert/strict"
import { countSelection, reconcileSelection } from "./grid-selection"

const row = (isSelected: boolean, shop_cd = "A001") => ({ isSelected, entity: { shop_cd } })

test("수정 후 같은 상품 한 건이 새 행으로 바뀌면 1 → 0 → 1", () => {
  const selection = { selectedCount: 1 }
  const old = row(true)
  const current = row(false)
  reconcileSelection([current], selection)
  assert.equal(selection.selectedCount, 0)
  current.isSelected = true
  selection.selectedCount++
  assert.equal(selection.selectedCount, 1)
  assert.equal(countSelection([current], false).selectedCount, 1)
  assert.equal(old.isSelected, true)
})
test("ERP가 복원한 실제 체크는 보존하고 잘못된 2건만 보정", () => {
  const rows = [row(true)]
  const selection = { selectedCount: 2 }
  reconcileSelection(rows, selection)
  assert.equal(selection.selectedCount, 1)
  assert.equal(rows[0].isSelected, true)
  reconcileSelection([], selection)
  assert.equal(selection.selectedCount, 0)
})
test("화면에서 숨겨진 선택을 누락하지 않고 마스터를 별도로 센다", () => {
  const rows = [row(true, "Z000"), { ...row(true), visible: false }, row(false)]
  assert.deepEqual(countSelection(rows, true), { selectedCount: 2, selectedMasters: 1, hiddenSelected: 1 })
  assert.equal(countSelection(rows, false).selectedMasters, 0)
})
