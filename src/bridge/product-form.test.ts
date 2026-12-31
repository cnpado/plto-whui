/* 상품 수정 창의 구역 나누기와 창 상태를 잇는 시험. 상품은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { installProductForm, isProductForm, placeRow, productFormSource } from "./product-form"

function fixture() {
  const watchers: { get: () => unknown; run: (value: unknown) => void; last: unknown }[] = []
  const digest = () => watchers.forEach((w) => { const v = w.get(); if (v !== w.last) { w.last = v; w.run(v) } })
  const invalid = new Set<number>()
  const scope: any = {
    tabActive: 1, prodOpt: {}, modal_title: "가상몰 - demo", modal_title_sub: "",
    data: { pa_shop_cd: "P1", shop_cd: "S1", shop_sale_name: "예시 상품", c_sale_cd: "demo-01", shop_sale_no: 123, sale_status: "판매중" },
    $watch: (get: () => unknown, run: (v: unknown) => void) => watchers.push({ get, run, last: get() }),
    $apply: (fn: () => void) => { fn(); digest() },
    changeTab: (n: number) => { scope.tabActive = n }, validTab: (n: number) => invalid.has(n), submitListner: () => {},
  }
  return { scope, digest, invalid }
}

test("항목을 이름으로 구역에 나눈다", () => {
  assert.equal(placeRow("쇼핑몰 상품명").section, "info")
  assert.equal(placeRow("카테고리").section, "info")
  assert.equal(placeRow(" 쇼핑몰 판매수량 ").section, "price")
  assert.equal(placeRow("등록 상품 선택 (SKU상품 매칭)").span, "wide")
  assert.equal(placeRow("모델명/브랜드/제조사").span, "full")
  assert.equal(placeRow("ISBN 코드").section, "model")
  assert.equal(placeRow("쇼핑몰 상품명").cell, "name")
  assert.equal(placeRow("해외배송여부").cell, "fields")
  assert.equal(placeRow("새로 생긴 항목").cell, undefined)
})

test("카테고리를 구역의 맨 앞에, 모르는 항목을 맨 뒤에 둔다", () => {
  const names = ["새로 생긴 항목", "ISBN 코드", "쇼핑몰 상품명", "카테고리"]
  assert.deepEqual([...names].sort((a, b) => placeRow(a).order - placeRow(b).order), ["카테고리", "쇼핑몰 상품명", "ISBN 코드", "새로 생긴 항목"])
  assert.equal(placeRow("새로 생긴 항목").section, "model")
})

test("옵션 전용 창과 다른 창은 바꾸지 않는다", () => {
  const { scope } = fixture()
  assert.equal(isProductForm(scope), true)
  assert.equal(isProductForm({ ...scope, isOptionOnly: true }), false)
  assert.equal(isProductForm({ ...scope, validTab: undefined }), false)
  assert.equal(isProductForm(undefined), false)
})

test("상품 정보와 확인할 탭이 바뀌면 알린다", () => {
  const { scope, digest, invalid } = fixture()
  const source = productFormSource(scope)
  let calls = 0
  const stop = source.subscribe(() => { calls++ })
  assert.deepEqual(source.view(), { kind: "쇼핑몰 상품", name: "예시 상품", brand: "", shop: "가상몰 - demo", code: "demo-01", shopNo: "123", status: "판매중", tone: "success", invalid: [], tab: 1, limits: [] })
  digest()
  assert.equal(calls, 0)
  scope.data.shop_sale_name = "새 이름"
  invalid.add(2)
  digest()
  assert.equal(calls, 1)
  assert.equal(source.view().name, "새 이름")
  scope.data.typing_model = { brand: "직접 입력" }
  scope.data.search_model = { brand: "모델 검색" }
  assert.equal(productFormSource(scope).view().brand, "직접 입력")
  scope.data.search_model.flag = true
  assert.equal(productFormSource(scope).view().brand, "모델 검색")
  delete scope.data.typing_model
  delete scope.data.search_model
  assert.deepEqual(source.view().invalid, [2])
  stop()
  invalid.clear()
  digest()
  assert.equal(calls, 1)
})

test("플토가 탭을 바꾸면 그 자리로 보내고, 화면이 바꾸면 보내지 않는다", () => {
  const { scope } = fixture()
  const source = productFormSource(scope)
  const jumps: number[] = []
  source.onJump((tab) => jumps.push(tab))
  source.show(6)
  assert.equal(scope.tabActive, 6)
  source.show(2)
  assert.equal(scope.tabActive, 2)
  assert.deepEqual(jumps, [])
  scope.changeTab(3)
  assert.equal(scope.tabActive, 3)
  assert.deepEqual(jumps, [3])
})

test("양식을 다시 짜지 못하면 플토 창을 그대로 연다", () => {
  const { scope } = fixture()
  const opened: any[] = []
  const errors: unknown[] = []
  const stack: any = { open: (_: unknown, options: unknown) => { opened.push(options) }, getTop: () => undefined }
  let on = true
  installProductForm({ get: () => stack }, () => on, (e) => errors.push(e))
  // 시험 환경에는 document가 없어 양식을 다시 짤 때 오류가 난다.
  const product = { content: '<form id="prodform_edit"></form>', scope }
  stack.open({}, product)
  assert.equal(opened[0], product)
  assert.equal(errors.length, 1)
  const other = { content: "<div></div>", scope }
  stack.open({}, other)
  on = false
  stack.open({}, product)
  assert.equal(opened[1], other)
  assert.equal(opened[2], product)
  assert.equal(errors.length, 1)
})
