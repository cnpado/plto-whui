/* 카테고리 템플릿 설정 창과 새 화면을 잇는 시험. 쇼핑몰과 분류는 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { categoryDialogSource, installCategoryDialog } from "./category-dialog"

const saved = (name: string) => ({ category_names: name, isOrigin: true })
const settle = () => new Promise((done) => setTimeout(done, 5))

function fixture() {
  const rows = [0, 1].map(() => ({ style: { display: "none" } }))
  const calls: unknown[][] = []
  const toasts: unknown[][] = []
  const watchers: [() => unknown, () => void, unknown?][] = []
  const digest = () => watchers.forEach((w) => { const v = w[0](); if (v !== w[2]) { w[2] = v; w[1]() } })
  const scope: any = {
    $root: {}, $watch: (get: () => unknown, run: () => void) => watchers.push([get, run]), $on: () => {},
    $apply: (fn: () => void) => { fn(); digest() },
    master_prod_count: 1, sol_cate_no: 10, saveCnt: 0, saveFlag: true, search: { word: "" }, search_yn: false,
    categoryList: { all: [{ id: 10, name: "예시 : 가" }, { id: 20, name: "예시 : 나" }] },
    selected_shop: [{ shop_cd: "S1", shop_id: "a", pa_shop_cd: "P1", shop_name: "가상몰" }, { shop_cd: "S2", shop_id: "b", pa_shop_cd: "P2", shop_name: "예시몰" }],
    updateCateData: { S1: { a: saved("원본1") }, S2: { b: saved("원본2") } },
    originData: { S1: { a: saved("원본1") }, S2: { b: saved("원본2") } },
    applyList: { S1: { a: [] }, S2: { b: [] } }, simCateList: {},
    getSelectionCateClass: (v: any) => !v || v.isOrigin ? "border-default" : v.isApply || v.end_yn ? "border-success" : "border-danger",
    setCategory: async (t: any) => { calls.push(["set", t.id, rows[0].style.display]); scope.sol_cate_no = t.id },
    createCategory: () => { calls.push(["new"]); scope.sol_cate_no = "new" },
    resetCateSearch: async (init?: boolean) => { calls.push(["reset", init]) },
    findCategory: async () => { calls.push(["find", scope.search.word, rows[0].style.display]); scope.search_yn = true },
    changeUpdate: async (index: number) => { calls.push(["count", index, rows[index].style.display]) },
    infoOpen: async (index: number) => {
      const row = rows[index]
      const open = row.style.display === "none"
      rows.forEach((r) => { r.style.display = "none" })
      if (open) row.style.display = ""
      calls.push([open ? "open" : "close", index])
    },
    saveCateTemplate: async () => {}, ok: async () => { calls.push(["ok"]) }, close: () => { calls.push(["leave"]) },
  }
  const services = { get: (name: string) => name === "$timeout" ? async (fn: () => void) => { fn(); digest() }
    : name === "categoryModel" ? { categorySelectList: async () => ({ data: { all: [{ id: 30, name: "예시 : 새것" }] } }) }
      : { showToaster: (...a: unknown[]) => toasts.push(a) } }
  const source = () => categoryDialogSource(scope, services, (i) => rows[i] as any)!
  return { scope, services, rows, calls, toasts, source }
}

test("템플릿을 바꾸면 펼친 상세를 먼저 접고 검색을 비운다", async () => {
  const { scope, calls, source } = fixture()
  const s = source()
  s.toggle(0)
  await settle()
  assert.equal(s.view().open, 0)
  s.select({ id: 20, name: "" })
  await settle()
  assert.deepEqual(calls, [["open", 0], ["close", 0], ["set", 20, "none"]])
  assert.deepEqual([s.view().selected, s.view().open, s.view().searched, scope.search_yn], [20, null, "", false])

  calls.length = 0
  s.create()
  await settle()
  assert.deepEqual(calls, [["new"], ["reset", true]])
  assert.equal(s.view().selected, "new")
})

test("다른 줄을 펼치면 앞 줄을 접고, 같은 줄을 다시 누르면 접는다", async () => {
  const { calls, source } = fixture()
  const s = source()
  for (const i of [0, 1, 1]) { s.toggle(i); await settle() }
  assert.deepEqual(calls, [["open", 0], ["close", 0], ["open", 1], ["close", 1]])
  assert.equal(s.view().open, null)
})

test("불러오는 중에는 다른 동작을 받지 않고, 실패하면 다시 고를 수 있게 푼다", async () => {
  const { scope, calls, toasts, source } = fixture()
  scope.setCategory = async () => { scope.cateLoadYn = true; await settle(); throw Error("조회 실패") }
  const s = source()
  s.select({ id: 20, name: "" })
  assert.equal(s.view().busy, "template")
  s.create()
  s.toggle(0)
  s.search("예시")
  await settle(); await settle()
  assert.deepEqual(calls, [])
  assert.deepEqual([s.view().busy, s.view().selected, scope.cateLoadYn, toasts.length], [null, null, false, 1])
})

test("검색하면 펼친 상세를 새 값으로 다시 열고, 상세에서 확인한 분류는 남긴다", async () => {
  const { scope, calls, source } = fixture()
  const applied = { category_names: "확인함", isApply: true }
  scope.updateCateData.S1.a = applied
  scope.applyList.S1.a = [applied]
  const find = scope.findCategory
  scope.findCategory = async () => {
    await find()
    scope.simCateList = { P1: [{ category_names: "후보1" }], P2: [{ category_names: "후보2" }] }
    scope.updateCateData.S1.a = scope.originData.S1.a
  }
  const s = source()
  s.toggle(0)
  await settle()
  calls.length = 0
  s.search("예시")
  await settle()
  assert.deepEqual(calls, [["close", 0], ["find", "예시", "none"], ["count", 0, "none"], ["open", 0]])
  const [shop] = s.view().shops
  assert.deepEqual([s.view().searched, shop.category, shop.status, shop.candidates, shop.chosen], ["예시", "확인함", "pending", ["원본1", "확인함", "후보1"], 1])
})

test("후보를 고르거나 비우면 저장할 개수를 다시 세고, 고정된 쇼핑몰은 후보를 주지 않는다", async () => {
  const { scope, calls, source } = fixture()
  scope.search_yn = true
  scope.simCateList = { P1: [{ category_names: "후보1", end_yn: true }, { category_names: "후보2" }], P2: [{ category_names: "후보" }] }
  scope.selected_shop[1].pin_yn = true
  const s = source()
  s.choose(0, 2)
  await settle()
  assert.deepEqual([s.view().shops[0].category, s.view().shops[0].status], ["후보2", "check"])
  s.choose(0, null)
  await settle()
  assert.deepEqual([scope.updateCateData.S1.a, s.view().shops[0].status], ["", "none"])
  assert.deepEqual(calls, [["count", 0, "none"], ["count", 0, "none"]])
  assert.deepEqual(s.view().shops[1].candidates, [])
})

test("상세의 초기화는 저장하지 않은 변경만 템플릿의 분류로 되돌린다", async () => {
  const { scope, calls, source } = fixture()
  const s = source()
  await scope.shopInfoDelete()
  assert.deepEqual(calls, [], "펼친 줄이 없으면 아무것도 하지 않는다")
  scope.updateCateData.S1.a = { category_names: "고침", isApply: true }
  s.toggle(0)
  await settle()
  await scope.shopInfoDelete()
  assert.equal(scope.updateCateData.S1.a, scope.originData.S1.a)
  assert.equal(s.view().open, 0)

  scope.updateCateData.S2.b = saved("방금 저장함")
  s.toggle(1)
  await settle()
  await scope.shopInfoDelete()
  assert.equal(scope.updateCateData.S2.b.category_names, "방금 저장함", "이미 저장한 분류를 예전 값으로 돌리지 않는다")
})

test("새 템플릿을 저장하면 목록을 다시 읽고, 이름 창을 닫으면 그대로 둔다", async () => {
  const { scope, source } = fixture()
  scope.sol_cate_no = "new"
  const s = source()
  scope.saveCateTemplate = async () => { throw "cancel" }
  s.save()
  await settle()
  assert.deepEqual([s.view().selected, s.view().templates.all.length, s.view().busy], ["new", 2, null])
  scope.saveCateTemplate = async () => { scope.sol_cate_no = 30 }
  s.save()
  await settle()
  assert.deepEqual([s.view().selected, s.view().templates.all[0].id], [30, 30])
})

test("설정은 한 번만 보내고 실패하면 알린다", async () => {
  const { scope, calls, toasts, source } = fixture()
  const s = source()
  s.apply()
  s.apply()
  await settle()
  assert.deepEqual(calls, [["ok"]])
  scope.ok = async () => { throw Error("실패") }
  s.apply()
  await settle()
  assert.equal(toasts.length, 1)
  assert.equal(s.view().busy, null)
})

test("모르는 창과 새 화면을 끈 상태에서는 원본 양식을 그대로 연다", () => {
  const { scope } = fixture()
  const opened: any[] = []
  const stack = { open: (_: unknown, o: any) => { opened.push(o.content) }, getTop: () => undefined }
  let on = true
  installCategoryDialog({ get: () => stack }, () => on, () => () => {})
  const open = (s: unknown) => (stack.open as any)({}, { scope: s, content: "원본" })
  open(scope)
  assert.equal(opened[0].includes(`id="test_1"`), true)
  open({ ...scope, findCategory: undefined })
  open(undefined)
  on = false
  open(scope)
  assert.deepEqual(opened.slice(1), ["원본", "원본", "원본"])
})
