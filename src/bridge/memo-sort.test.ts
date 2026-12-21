import { test } from "node:test"
import assert from "node:assert/strict"
import { memoRank, segments, sortGroups } from "./memo-sort"

test("중요 > 메모 있음 > 없음, 같은 단계는 원래 순서", () => {
  const rows = [
    { id: "a", memo_yn: 0 }, { id: "b", memo_yn: 1 }, { id: "c", memo_yn: 1, important: true },
    { id: "d", memo_yn: 1 }, { id: "e", memo_yn: 0, important: true },
  ]
  const rank = (r: typeof rows[number]) => memoRank(r, !!r.important)
  assert.deepEqual(sortGroups(rows.map(r => [r]), rank).flat().map(r => r.id), ["c", "b", "d", "a", "e"])
})

test("묶음은 한 덩어리로 옮기고 가장 높은 행을 따른다", () => {
  const rows = [
    { id: "a", g: undefined, r: 0 }, { id: "b1", g: "B", r: 0 }, { id: "b2", g: "B", r: 2 }, { id: "c", g: undefined, r: 1 },
  ]
  const groups = segments(rows, r => r.g)
  assert.deepEqual(groups.map(g => g.map(r => r.id)), [["a"], ["b1", "b2"], ["c"]])
  assert.deepEqual(sortGroups(groups, r => r.r).flat().map(r => r.id), ["b1", "b2", "c", "a"])
})
