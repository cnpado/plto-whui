/* 카테고리 템플릿 설정 창 보정 시험. 쇼핑몰과 분류는 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { dialogState, repairCategoryDialog } from "./category-dialog"

function fixture() {
  const rows = [0, 1].map(() => ({ style: { display: "none" } }))
  const calls: unknown[][] = []
  const toasts: unknown[][] = []
  const shops = [{ shop_cd: "S1", shop_id: "a", pa_shop_cd: "P1" }, { shop_cd: "S2", shop_id: "b" }]
  const scope: any = {
    master_prod_count: 1, selected_shop: shops, sol_cate_no: 10, search: { word: "예시" }, search_yn: true, categorySearchKey: "",
    updateCateData: { S1: { a: { name: "고침" } }, S2: { b: { name: "원본", isOrigin: true } } },
    originData: { S1: { a: { name: "원본", isOrigin: true } }, S2: { b: { name: "예전" } } },
    applyList: { S1: { a: [{ name: "고침" }] }, S2: { b: [] } },
    setCategory: async (cate: any) => { calls.push(["set", cate.id, rows[0].style.display]); scope.sol_cate_no = cate.id },
    createCategory: () => { calls.push(["new"]); scope.sol_cate_no = "new" },
    changeUpdate: async (index: number, _type: string, shop: any) => { calls.push(["count", index, shop.pa_shop_cd]) },
    resetCateSearch: async (init?: boolean) => { calls.push(["reset", init]) },
    infoOpen: (index: number) => {
      const row = rows[index]
      const open = row.style.display === "none"
      row.style.display = open ? "" : "none"
      calls.push([open ? "open" : "close", index])
    },
  }
  const services = { get: (name: string) => name === "$timeout" ? async (fn: () => void) => fn() : { showToaster: (...a: unknown[]) => toasts.push(a) } }
  const modal: any = { querySelector: (s: string) => rows[Number(s.replace("#test_", ""))] ?? null }
  return { scope, services, modal, calls, toasts, rows }
}

test("템플릿을 바꾸거나 새로 만들면 펼친 상세를 먼저 접고 검색을 비운다", async () => {
  const { scope, services, modal, calls } = fixture()
  assert.equal(repairCategoryDialog(scope, services, modal), true)
  scope.infoOpen(0)
  await scope.setCategory({ id: 20 })
  assert.deepEqual(calls, [["open", 0], ["close", 0], ["set", 20, "none"]])
  assert.deepEqual([scope.search.word, scope.search_yn], ["", false])

  calls.length = 0
  scope.infoOpen(1)
  await scope.createCategory()
  assert.deepEqual(calls, [["open", 1], ["close", 1], ["new"], ["reset", true]])
  assert.equal(dialogState(scope), "new")
})

test("불러오는 중에는 다른 템플릿을 받지 않고 실패하면 다시 고를 수 있게 푼다", async () => {
  const { scope, services, modal, calls, toasts } = fixture()
  scope.setCategory = async () => { scope.cateLoadYn = true; throw Error("조회 실패") }
  repairCategoryDialog(scope, services, modal)
  await scope.setCategory({ id: 20 })
  assert.equal(scope.cateLoadYn, false)
  assert.equal(dialogState(scope), "empty")
  assert.equal(toasts.length, 1)

  scope.cateLoadYn = true
  await scope.setCategory({ id: 30 })
  scope.createCategory()
  assert.equal(toasts.length, 1)
  assert.deepEqual(calls, [])
})

test("초기화는 저장하지 않은 변경만 고른 템플릿의 분류로 되돌리고 상세를 다시 연다", async () => {
  const { scope, services, modal, calls } = fixture()
  repairCategoryDialog(scope, services, modal)
  await scope.shopInfoDelete()
  assert.deepEqual(calls, [])

  scope.infoOpen(0)
  await scope.shopInfoDelete()
  assert.equal(scope.updateCateData.S1.a, scope.originData.S1.a)
  assert.deepEqual(scope.applyList.S1.a, [])
  assert.deepEqual(calls, [["open", 0], ["close", 0], ["count", 0, "P1"], ["open", 0]])

  scope.infoOpen(1)
  await scope.shopInfoDelete()
  assert.equal(scope.updateCateData.S2.b.name, "원본", "이미 저장한 분류를 예전 값으로 돌리지 않는다")
})

test("다른 줄을 펼치면 앞 줄을 닫아 다시 누를 때 바로 펼친다", () => {
  const { scope, services, modal, calls } = fixture()
  repairCategoryDialog(scope, services, modal)
  for (const index of [0, 1, 0, 0]) scope.infoOpen(index)
  assert.deepEqual(calls, [["open", 0], ["open", 1], ["open", 0], ["close", 0]])
})

test("펼친 줄은 화면과 같은 쇼핑몰 목록에서 찾고 쇼핑몰 코드를 채워 조회한다", async () => {
  const { scope, services, modal, calls } = fixture()
  scope.matchingInfo = []
  repairCategoryDialog(scope, services, modal)
  scope.matchingInfo = [{ shop_cd: "다른 순서" }]
  assert.equal(scope.matchingInfo[1], scope.selected_shop[1])
  await scope.changeUpdate(0, "category_selection", { shop_cd: "S1", shop_id: "a" })
  assert.deepEqual(calls, [["count", 0, "P1"]])
})

test("템플릿 찾기는 특수문자를 글자 그대로 찾는다", () => {
  const { scope, services, modal } = fixture()
  repairCategoryDialog(scope, services, modal)
  const found = (key: string) => {
    scope.categorySearchKey = key
    return [{ id: 101, name: "사무용품 > 복사(A4)" }, { id: 202, name: "Office" }].filter(scope.categoryNameFilter).map((c) => c.id)
  }
  assert.deepEqual(found("("), [101])
  assert.deepEqual(found(" office "), [202])
  assert.deepEqual(found("20"), [202])
  assert.deepEqual(found(""), [101, 202])
})

test("모르는 창은 건드리지 않는다", () => {
  const { scope, services, modal } = fixture()
  const original = scope.setCategory
  delete scope.changeUpdate
  assert.equal(repairCategoryDialog(scope, services, modal), false)
  assert.equal(scope.setCategory, original)
  assert.equal(repairCategoryDialog(undefined, services, modal), false)
})

test("쇼핑몰마다 분류가 정해져야 설정할 수 있는 상태가 된다", () => {
  assert.equal(dialogState({}), "empty")
  assert.equal(dialogState({ sol_cate_no: 1, saveFlag: false }), "incomplete")
  assert.equal(dialogState({ sol_cate_no: 1, saveFlag: true }), "ready")
})
