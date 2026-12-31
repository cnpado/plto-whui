/* 상품 분류 폴더 시험. 이름과 수는 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { categoryIds, categoryNameError, categoryPath, categoryRows, categoryTree, mergeCategories, movedOrder, pickedCategory, readCategories, reorderCategories, steppedOrder } from "./product-category"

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

test("분류를 고르면 하위까지 보내고 보낸 번호에서 고른 분류를 되찾는다", () => {
  assert.deepEqual(categoryIds(list, 1), [1, 2, 3])
  assert.deepEqual(categoryIds(list, 3), [3])
  assert.equal(pickedCategory(list, [3, 2, 1]), 1)
  assert.equal(pickedCategory(list, [3]), 3)
  assert.equal(pickedCategory(list, []), null)
})

test("플토 집계의 문자 번호와 빈 상위를 읽는다", () => {
  assert.deepEqual(readCategories([{ ol_cate_no: "7", pa_ol_cate_no: null, ol_cate_name: "용지", accum_cnt: "3" }]),
    [{ id: 7, parent: null, name: "용지", total: 3 }])
})

test("분류 경로는 맨 위부터 읽고 순환해도 멈춘다", () => {
  assert.deepEqual(categoryPath(list, 3).map((c) => c.name), ["소모품", "용지", "A4"])
  assert.deepEqual(categoryPath(list, 100), [])
  assert.equal(categoryPath([{ id: 1, parent: 2, name: "가", total: 0 }, { id: 2, parent: 1, name: "나", total: 0 }], 1).length, 2)
})

test("메뉴 나무는 모든 분류를 한 번씩 담고 상위를 모르면 맨 위에 둔다", () => {
  const shape = (nodes: ReturnType<typeof categoryTree>): unknown[] => nodes.map((n) => n.children.length ? [n.name, shape(n.children)] : n.name)
  assert.deepEqual(shape(categoryTree(list)), [["소모품", [["용지", ["A4"]]]], "입력장치", "상위 없음"])
})

test("이름은 플토와 같은 길이로 재고 같은 자리에서만 겹침을 막는다", () => {
  assert.equal(categoryNameError(list, null, "가나다라마바사아자차"), "")
  assert.equal(categoryNameError(list, null, "가나다라마바사아자차a").includes("10자"), true)
  assert.equal(categoryNameError(list, null, "소모품").includes("이름이 같은"), true)
  assert.equal(categoryNameError(list, 1, "소모품"), "")
  assert.equal(categoryNameError(list, null, "소모품", 1), "")
})

test("같은 상위 안에서만 순서를 바꾸고 제자리면 바꾸지 않는다", () => {
  const flat = ["가", "나", "다"].map((name, i) => ({ id: i + 1, parent: null, name }))
  assert.deepEqual(movedOrder(flat, 3, 1, "before"), [3, 1, 2])
  assert.deepEqual(movedOrder(flat, 1, 2, "after"), [2, 1, 3])
  assert.equal(movedOrder(flat, 1, 2, "before"), null)
  assert.equal(movedOrder(list, 3, 1, "after"), null)
  assert.deepEqual(steppedOrder(flat, 2, 1), [1, 3, 2])
  assert.equal(steppedOrder(flat, 3, 1), null)
  assert.deepEqual(reorderCategories(list, [4, 1]).map((c) => c.id), [4, 2, 3, 1, 5])
})

test("고친 목록에 건수를 옮기고 지운 분류의 상품은 상위에서 뺀다", () => {
  const next = [{ id: 1, parent: null, name: "소모품류" }, { id: 4, parent: null, name: "입력장치" }, { id: 6, parent: 1, name: "새 분류" }]
  assert.deepEqual(mergeCategories(list, next).map((c) => [c.name, c.total]), [["소모품류", 0], ["입력장치", 0], ["새 분류", 0]])
  assert.deepEqual(mergeCategories(list, list.filter((c) => c.id !== 3)).map((c) => c.total), [5, 5, 0, 1])
  // 건수를 모르던 분류는 고친 뒤에도 모른다.
  assert.equal(mergeCategories([{ id: 1, parent: null, name: "소모품" }], [{ id: 1, parent: null, name: "소모품" }])[0]!.total, undefined)
})
