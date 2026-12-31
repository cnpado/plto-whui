import { test } from "node:test"
import assert from "node:assert/strict"
import { arrange, defaults, fitPinned, parseLayout, productDefaults, skuDefaults, relocate } from "./order-layout"
import type { ErpColumn } from "@/bridge/erp-grid"

const column = (key: string, title = key) => ({ key, title, width: 100, minWidth: 30, maxWidth: 500, pinned: false } as ErpColumn)

test("금액과 재고 열은 정렬 제목과 가장 긴 숫자에 맞춰 원본의 빈 폭만 줄인다", () => {
  const price = { ...column("sale_price", "판매가"), sortable: true, width: 140 }
  const stock = { ...column("stock_cnt", "재고"), sortable: true }
  const safe = { ...column("stock_cnt_safe", "안전재고"), sortable: true }
  const rows = [{ uid: "1", entity: { sale_price: "189,000", stock_cnt: 12 }, isSelected: false }]
  const result = arrange([price, stock, safe, column("other")], productDefaults, productDefaults, rows)
  assert.deepEqual(result.map(c => c.width), [80, 64, 84, 100])
  rows.push({ uid: "2", entity: { sale_price: "999999999", stock_cnt: -123456 }, isSelected: false })
  assert.deepEqual(arrange([price, stock], productDefaults, productDefaults, rows).map(c => c.width), [96, 76])
  assert.equal(price.width, 140)
})

test("직접 정한 폭과 원본 배치를 우선하고 숫자 열의 너비 제한을 지킨다", () => {
  const price = { ...column("sale_price", "판매가"), width: 140 }
  const saved = parseLayout(JSON.stringify({ ...productDefaults, widths: { c_sale_cd: 200 } }), productDefaults)
  assert.equal(arrange([price], saved, productDefaults)[0].width, 80)
  assert.equal(arrange([price], { ...saved, widths: { sale_price: 124 } }, productDefaults)[0].width, 124)
  assert.equal(arrange([price], { ...saved, native: true }, productDefaults)[0].width, 140)
  assert.equal(arrange([{ ...price, minWidth: 92 }], saved, productDefaults)[0].width, 92)
  assert.equal(arrange([{ ...price, width: 76 }], saved, productDefaults)[0].width, 76)
})

test("판매종료일은 판매가 다음에 표시하고 명시적 숨김 및 원본 설정을 존중한다", () => {
  const source = [column("widget"), column("sale_img1"), { ...column("sale_etime"), nativeHidden: true }, column("sale_price")]
  const keys = (options: Partial<typeof productDefaults>) => arrange(source, { ...productDefaults, ...options }, productDefaults).map(c => c.key)
  assert.deepEqual(keys({}), ["sale_price", "sale_etime", "sale_img1"])
  assert.deepEqual(keys({visibility:{sale_etime:false}}), ["sale_price", "sale_img1"])
  assert.deepEqual(keys({native:true}), ["widget", "sale_img1", "sale_price"])
  assert(keys({visibility:{widget:true}}).includes("widget"))
  const sku = [column("prod_name"), { ...column("cost_price"), nativeHidden: true }]
  assert.deepEqual(arrange(sku, {...skuDefaults,visibility:{cost_price:true}}, skuDefaults).map(c=>c.key), ["prod_name","cost_price"])
})
const cols = ["delivery", "ord_status", "shop_name", "order_tel", "sale_cnt", "shop_add_opt_name", "shop_opt_name", "shop_sale_name", "to_name", "order_name", "shop_ord_no"].map(k => column(k))
test("공통 열은 첨부 순서를 적용하고 주문 단계별 나머지 열을 보존한다", () => {
  const source = [...cols, column("extra", "추가옵션수량")]
  const result = arrange(source, defaults)
  assert.deepEqual(result.map(c => c.key), [...defaults.fixed, ...defaults.free, "extra", "delivery"])
  assert.deepEqual(result.filter(c => c.pinned).map(c => c.key), defaults.fixed)
  assert.equal(result[6].width, 280)
  assert.equal(arrange(source, {...defaults, native:true}), source)
  assert.equal(source[0].key, "delivery")
})
test("고정 경계 이동과 너비 변경은 열이 없는 단계를 거쳐도 보존된다", () => {
  const settings = relocate(defaults, arrange(cols, defaults), "sale_cnt", true, "to_name")
  const saved = {...settings, widths:{...settings.widths, sale_cnt:70}}
  assert.equal(arrange(cols.filter(c => c.key !== "sale_cnt"), saved).length, cols.length-1)
  assert.equal(arrange(cols, saved)[5].width, 70)
  assert.equal(arrange(cols, saved)[5].pinned, true)
  assert.equal(relocate(saved, cols, "sale_cnt", false).fixed.includes("sale_cnt"), false)
})

test("숨긴 전화번호는 기본 고정하고 다른 숨김 열은 직접 표시한다", () => {
  const source = ["order_tel", "order_htel", "shop_name"].map(key => ({...column(key), nativeHidden:key !== "shop_name"}))
  assert.deepEqual(arrange(source, defaults).map(c=>c.key), ["shop_name", "order_tel"])
  const custom = {...defaults, visibility:{order_tel:false, order_htel:true}}
  assert.deepEqual(arrange(source, custom).map(c=>c.key), ["shop_name", "order_htel"])
  assert.equal(arrange(source, relocate(custom, source, "order_htel", true))[1].pinned, true)
  assert.deepEqual(arrange(source, {...custom, native:true}).map(c=>c.key), ["shop_name"])
})
test("좁은 화면의 고정 축소는 설정을 바꾸지 않는다", () => {
  const arranged = arrange(cols, defaults)
  assert.deepEqual(fitPinned(arranged, 400), [])
  // 앞의 92px과 스크롤 구간 320px을 제외하면 상태 열 한 칸을 고정할 수 있는 경계다.
  const first = 92 + 320 + defaults.widths.ord_status
  assert.deepEqual(fitPinned(arranged, first), ["ord_status"])
  assert.deepEqual(fitPinned(arranged, first - 1), [])
  assert.deepEqual(fitPinned(arranged, first, {ord_status:defaults.widths.ord_status + 1}), [])
  assert.deepEqual(fitPinned(arranged.slice(0, 2), 92 + defaults.widths.ord_status + defaults.widths.shop_name), ["ord_status", "shop_name"])
  // 이전에 94px을 저장한 사용자의 경계도 유지한다.
  assert.deepEqual(fitPinned(arranged, 506, {ord_status:94}), ["ord_status"])
  assert.deepEqual(fitPinned(arranged, 505, {ord_status:94}), [])
  assert.deepEqual(fitPinned(arranged, 2000), defaults.fixed)
  // 넓은 화면에서도 선택·합포장·메모(92px)를 더한 고정 영역은 절반을 넘지 않는다.
  assert.deepEqual(fitPinned(arranged, 1400), ["ord_status", "shop_name", "shop_ord_no", "order_name"])
})
test("이전 기본 순서만 갱신하고 사용자 너비와 사용자 배치를 유지한다", () => {
  const old = {fixed:["shop_ord_no","order_name","to_name"],free:["shop_sale_name","shop_opt_name","sale_cnt","shop_add_opt_name"],widths:{order_name:125}}
  assert.deepEqual(parseLayout(JSON.stringify(old)).fixed, defaults.fixed)
  assert.equal(parseLayout(JSON.stringify(old)).widths.order_name, 125)
  old.fixed.reverse()
  assert.deepEqual(parseLayout(JSON.stringify(old)), old)
})

test("상품 배치는 주문 배치와 분리하고 상품의 숨김 설정을 반영한다", () => {
  const source = ["sale_status", "shop_sale_name", "shop_cd", "order_name"].map(key => ({
    ...column(key), nativeHidden: key !== "sale_status",
  }))
  const initial = parseLayout(null, productDefaults)
  assert.deepEqual(arrange(source, initial, productDefaults).map(c => c.key), ["shop_cd", "shop_sale_name", "sale_status"])
  const hidden = { ...initial, visibility: { shop_cd: false } }
  assert.deepEqual(arrange(source, hidden, productDefaults).map(c => c.key), ["shop_sale_name", "sale_status"])
  assert.deepEqual(parseLayout(null), defaults)
})

test("기본 열 폭은 4px 단위로 두고 직접 조절해 둔 과거의 배치는 유지한다", () => {
  for (const layout of [defaults, productDefaults, skuDefaults])
    for (const width of Object.values(layout.widths)) assert.equal(width % 4, 0)
  const saved = parseLayout(JSON.stringify({ ...defaults, widths: { ord_status: 94, shop_name: 203 } }))
  assert.equal(saved.widths.ord_status, 94)
  assert.equal(saved.widths.shop_name, 203)
})
