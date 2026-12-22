import { test } from "node:test"
import assert from "node:assert/strict"
import { currentDetail, detailTarget } from "./detail-target"
import type { ErpGrid, ErpRow } from "./erp-grid"

function fixture() {
  const row: ErpRow = { uid: "2", isSelected: true, entity: { uniq: 12, ol_shop_no: 23, prod_no: 34, sol_no: 1 } }
  const state = { rows: [{ ...row, uid: "1", entity: { uniq: 11 } }, row], loading: false }
  const button = { disabled: false }
  const grid = {
    isOrderList: true, skuProduct: false, stillAttached: () => true, snapshot: () => state,
    templateButton: () => button,
  }
  return { row, grid, source: grid as unknown as ErpGrid, state, button }
}

test("주문 상세는 첫 번째 선택이 아닌 우클릭한 행의 메모를 연결한다", () => {
  const { row, source, state } = fixture()
  const target = detailTarget(source, row, false)!
  assert.equal(target.code, "uniq")
  assert.equal(target.id, "12")
  assert.equal(currentDetail(target), true)
  state.loading = true
  assert.equal(currentDetail(target), false)
  state.loading = false
  state.rows[1] = { ...row }
  assert.equal(currentDetail(target), false)
})

test("상세를 연 뒤 계정이나 대상 번호가 달라지면 이전 메모에 접근하지 않는다", () => {
  const { row, source } = fixture()
  const target = detailTarget(source, row, false)!
  row.entity.sol_no = 2
  assert.equal(currentDetail(target), false)
  row.entity.sol_no = 1
  row.entity.uniq = 13
  assert.equal(currentDetail(target), false)
})

test("상품 종류별 메모 키를 구분하고 사용할 수 없는 메모는 원본에 맡긴다", () => {
  const { row, source, grid, button } = fixture()
  grid.isOrderList = false
  assert.equal(detailTarget(source, row, false), undefined)
  assert.equal(detailTarget(source, row, true)?.id, "23")
  grid.skuProduct = true
  assert.equal(detailTarget(source, row, true)?.id, "34")
  button.disabled = true
  assert.equal(detailTarget(source, row, true), undefined)
  button.disabled = false
  delete row.entity.prod_no
  assert.equal(detailTarget(source, row, true), undefined)
})
