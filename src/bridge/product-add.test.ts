/* 상품 등록 양식의 구역 나누기와 화면 상태를 잇는 시험. 상품은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { installProductAdd, placeSkuRow, registerSource, skuSource, SKU_SECTIONS } from "./product-add"

function host(extra: Record<string, unknown>) {
  const watchers: { get: () => unknown; run: (value: unknown) => void; last: unknown }[] = []
  const digest = () => watchers.forEach((w) => { const v = w.get(); if (v !== w.last) { w.last = v; w.run(v) } })
  const scope: any = {
    $watch: (get: () => unknown, run: (v: unknown) => void) => watchers.push({ get, run, last: get() }),
    $apply: (fn: () => void) => { fn(); digest() },
    $on: () => {},
    ...extra,
  }
  return { scope, digest }
}

test("SKU 항목을 이름으로 구역에 나눈다", () => {
  assert.equal(placeSkuRow("SKU상품명").section, "info")
  assert.equal(placeSkuRow("브랜드/제조사").cell, "fields")
  assert.equal(placeSkuRow("배송처(출고처)").section, "option")
  assert.equal(placeSkuRow("합포장 여부").section, "price")
  assert.equal(placeSkuRow("규격").cell, "size")
  assert.equal(placeSkuRow("{{!$root.osse_sol ? '입고단위' : '낱본 수량'}}").section, "price")
  assert.equal(placeSkuRow("누적 입고 수량").section, "stock")
  assert.equal(placeSkuRow("새로 생긴 항목").section, "model")
  assert.equal(!!(SKU_SECTIONS.every((s) => s.tab === 2)), true)
})

test("카테고리를 정하기 전에는 이유와 함께 잠그고, 정하면 푼다", () => {
  const { scope, digest } = host({
    tabActive: 1, tabDisabled: true, uid_tooptip_custom: "", data: { site_list: [], c_sale_cd: "" }, flag: {},
    validTab: () => false,
  })
  scope.changeTab = (n: number) => { if (!scope.tabDisabled) scope.tabActive = n }
  const source = registerSource(scope)
  assert.equal(source.steps?.length, 5)
  assert.equal(!!(source.view().locked), true)
  scope.tabDisabled = false
  scope.data.site_list = [{}, {}]
  scope.data.prodall = { name: "예시 상품", market: { brand_name: "예시브랜드" } }
  digest()
  assert.equal(source.view().name, "예시 상품")
  assert.equal(source.view().brand, "예시브랜드")
  assert.equal(source.view().locked, undefined)
  assert.equal(source.view().shop, "쇼핑몰 2곳")
  const jumps: number[] = []
  source.onJump((tab) => jumps.push(tab))
  source.show(3)
  assert.equal(source.view().tab, 3)
  assert.deepEqual(jumps, [])
  scope.changeTab(2)
  assert.deepEqual(jumps, [2])
})

test("SKU 양식은 저장을 누른 뒤에만 확인할 곳을 표시하고, 메모와 로그의 번호를 맞춘다", () => {
  const { scope, digest } = host({ detailType: "edit", tabActive: 0, clickSubmit: false, prodData: { prod_name: "예시 상품", sku_cd: "DEMO-1", stock_status: "품절" } })
  const form = new EventTarget()
  const source = skuSource(scope, form)
  assert.deepEqual(source.view().invalid, [])
  assert.equal(source.view().status, "품절")
  assert.equal(!!(source.view().tone), true)
  assert.equal(source.plain, false)
  source.show(7)
  assert.equal(scope.tabActive, 5)
  assert.equal(source.view().tab, 7)
  source.show(2)
  assert.equal(scope.tabActive, 0)
  // 플토가 저장할 때 규격·추가 정보 탭으로 옮겨도 한 화면이다.
  scope.tabActive = 3
  scope.clickSubmit = true
  digest()
  assert.equal(source.view().tab, 2)
  assert.deepEqual(source.view().invalid, [2])
  let jumped = -1
  const stop = source.onJump((tab) => { jumped = tab })
  form.dispatchEvent(new Event("submit"))
  assert.equal(jumped, 0)
  stop()
  const add = skuSource(host({ detailType: "add", tabActive: 0, prodData: { sku_cd: "x", stock_status: "정상" } }).scope, form)
  assert.equal(add.plain, true)
  assert.equal(add.view().status, "")
  assert.equal(add.view().title, "SKU상품 등록")
})

test("맡은 양식만 바꾸고, 바꾸지 못하면 받은 그대로 돌려준다", () => {
  const defaults = { transformResponse: [] as ((data: unknown) => unknown)[] }
  const root: any = {}
  const services = { get: (name: string) => name === "$http" ? { defaults } : root }
  const errors: unknown[] = []
  let on = true
  installProductAdd(services, () => on, (e) => errors.push(e))
  installProductAdd(services, () => on, (e) => errors.push(e))
  assert.equal(defaults.transformResponse.length, 1)
  const change = defaults.transformResponse[0]
  const rows = { data: [] }
  assert.equal(change(rows), rows)
  assert.equal(change("<div>다른 화면</div>"), "<div>다른 화면</div>")
  // 시험 환경에는 document가 없어 양식을 다시 짤 때 오류가 난다.
  const form = '<form id="prodform_add"></form>'
  assert.equal(change(form), form)
  assert.equal(errors.length, 1)
  on = false
  assert.equal(change(form), form)
  assert.equal(errors.length, 1)
  const { scope } = host({})
  assert.equal(root.whuiForm(scope), root.whuiForm(scope))
  assert.equal(root.whuiForm(scope) === root.whuiForm(host({}).scope), false)
})
