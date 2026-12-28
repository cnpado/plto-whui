/* 상품 분류 폴더 시험. 이름과 수는 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { categoryPath, categoryRows } from "./product-category"

const list = [
  { id: 1, parent: null, name: "소모품", total: 9 },
  { id: 2, parent: 1, name: "용지", total: 9 },
  { id: 3, parent: 2, name: "A4", total: 4 },
  { id: 4, parent: null, name: "입력장치", total: 0 },
  { id: 5, parent: 99, name: "상위 없음", total: 1 },
]
const names = (expanded: number[], query = "") => categoryRows(list, new Set(expanded), query).map((r) => r.depth + r.name)

test("펼친 폴더의 하위만 보이고 상위를 모르는 분류는 맨 위에 둔다", () => {
  assert.deepEqual(names([]), ["0소모품", "0입력장치", "0상위 없음"])
  assert.deepEqual(names([1, 2]), ["0소모품", "1용지", "2A4", "0입력장치", "0상위 없음"])
  // 상위가 접혀 있으면 펼쳐 둔 하위도 보이지 않는다.
  assert.deepEqual(names([2]), ["0소모품", "0입력장치", "0상위 없음"])
})

test("이름을 찾으면 맞는 분류를 상위와 함께 펼친다", () => {
  assert.deepEqual(names([], " a4 "), ["0소모품", "1용지", "2A4"])
  assert.equal(categoryRows(list, new Set(), "용지").at(-1)?.branch, false)
  assert.deepEqual(names([], "없는 이름"), [])
})

test("분류 경로는 맨 위부터 읽고 순환해도 멈춘다", () => {
  assert.deepEqual(categoryPath(list, 3).map((c) => c.name), ["소모품", "용지", "A4"])
  assert.deepEqual(categoryPath(list, 100), [])
  assert.equal(categoryPath([{ id: 1, parent: 2, name: "가", total: 0 }, { id: 2, parent: 1, name: "나", total: 0 }], 1).length, 2)
})
