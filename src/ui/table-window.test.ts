import {test} from "node:test"
import assert from "node:assert/strict"
import {rowPositions, visibleRows} from "./table-window"

const {positions, rowCount} = rowPositions(5, 36, 4, 80, [0, 0, 2, 3, 4], i => i === 2 || i === 4)
const items = positions.map(({top, height}, index) => ({index, start: top, end: top + height}))

test("머리와 추가 상세 행만 행 번호에 세고 묶음 간격은 높이에만 센다", () => {
  assert.deepEqual(positions.map(p => p.row), [2, 3, 4, 6, 7])
  assert.equal(rowCount, 8)
  assert.deepEqual(positions.map(p => p.top), [4, 40, 80, 200, 240])
  assert.equal(rowPositions(0, 36, 4, 80, [], () => false).rowCount, 1)
})

test("세로 가상 스크롤 앞이나 뒤에 남은 편집 행 하나와 빈 공간이 전체 높이를 보존한다", () => {
  for (const active of [0, 4]) {
    const range = visibleRows(items.slice(1, 4), active, positions)
    assert.equal(range.length, 4)
    assert.deepEqual(range, items.filter(i => i.index === active || i.index > 0 && i.index < 4))
    let top = 0
    let total = 0
    for (const row of range) {
      const gap = row.start - top
      assert(gap >= 0)
      total += gap + positions[row.index].height
      top = row.end
    }
    assert.equal(total + items.at(-1)!.end - top, 360)
  }
})

test("인접하지 않은 편집 행은 한 번만 그리고 초점이 없거나 표가 숨겨지면 빈 행을 만들지 않는다", () => {
  const page = items.slice(3)
  assert.deepEqual(visibleRows(page, 0, positions).map(i => i.index), [0, 3, 4])
  assert.deepEqual(visibleRows([], 1, positions), [])
  for (const active of [-1, 3, 4, 99]) assert.equal(visibleRows(page, active, positions), page)
})
