import { test } from "node:test"
import assert from "node:assert/strict"
import { ErpGrid, type ErpRow } from "./erp-grid"

function fixture(kind: "work" | "inquiry") {
  const row: ErpRow = { uid: "1", entity: { id: 12, worklog_job_no: 34, inq_uniq: 56 }, isSelected: false }
  const events: unknown[][] = []
  const scope = {
    $root: { $$phase: true }, tabIndex: "shop", workData: { shop: { 12: {} } },
    gridDataLoading: false, selectedInq: { inq_uniq: 0 }, selectedJobId: 0,
    grid: { methods: { selectedData: () => [] } },
    detail: (...args: unknown[]) => events.push(args),
    $emit: (...args: unknown[]) => events.push(args),
  }
  const grid: ErpGrid = Object.create(ErpGrid.prototype, {
    serviceKind: { value: kind }, stillAttached: { value: () => true },
    wrapper: { value: { closest: () => null } }, grid: { value: { rows: [row], appScope: scope } },
  })
  return { row, events, scope, grid }
}

test("문의 포커스는 체크 상태를 바꾸지 않고 이미 열린 답변을 초기화하지 않는다", () => {
  const { row, events, scope, grid } = fixture("inquiry")
  grid.showServiceRow(row)
  assert.equal(events[0][0], "OnSelectChangeBefore")
  assert.equal(row.isSelected, false)
  scope.selectedInq.inq_uniq = 56
  grid.showServiceRow(row)
  assert.equal(events.length, 1)
  assert.equal(grid.serviceRow(), row)
  scope.gridDataLoading = true
  assert.equal(grid.serviceRow(), null)
  scope.gridDataLoading = false
  scope.selectedInq.inq_uniq = 57
  assert.equal(grid.serviceRow(), null)
})

test("작업 결과는 현재 표와 작업 유형에 있는 행만 원본 상세에 전달한다", () => {
  const { row, events, scope, grid } = fixture("work")
  grid.showServiceRow({ ...row })
  grid.showServiceRow(row)
  scope.selectedJobId = 12
  assert.equal(grid.serviceRow(), row)
  scope.tabIndex = "excel"
  grid.showServiceRow(row)
  row.visible = false
  assert.equal(grid.serviceRow(), null)
  assert.deepEqual(events, [[12, 34]])
})
