import { test } from "node:test"
import assert from "node:assert/strict"
import { arrangeMenu, findScreens } from "./menu-layout"
import type { MenuItem, MenuSection } from "@/bridge/erp-shell"

const item = (label: string, state: string | null): MenuItem => ({ label, state: state && "main." + state, badge: null, anchor: null as unknown as HTMLElement })
const section = (key: string, items: MenuItem[], direct: MenuItem | null = null): MenuSection => ({ key, label: key, title: key, items, direct })
const menu = [
  section("navi-order", [item("신규주문", "order_shipment_order_list"), item("주문 SKU상품 매칭", "order_shipment_mapping"), item("새 화면", "order_new")]),
  section("navi-customer_inquiry", [], item("문의", "order_customer_inquiry_list")),
  section("navi-product", [item("쇼핑몰 상품 관리", "online_product_list")]),
  section("navi-pay_list", [item("이용료 결제", null), item("결제 내역", "pay_history")]),
  section("navi-extra", [item("가격비교", "danawaenuri")]),
]

test("화면 이름으로 묶음을 옮기고, 없는 화면은 원래 묶음에 남기며, 숨은 묶음은 뺀다", () => {
  const out = arrangeMenu(menu)
  assert.deepEqual(out.map(s => s.key), ["navi-order", "navi-customer_inquiry", "navi-product", "navi-settings", "navi-extra"])
  assert.deepEqual(out[0].items.map(i => i.label), ["신규주문", "새 화면"])
  assert.equal(out[1].direct?.label, "문의")
  assert.deepEqual(out[2].groups.map(g => [g.heading, g.items.map(i => i.label)]), [["상품", ["쇼핑몰 상품 관리"]], ["SKU 매칭", ["주문 SKU상품 매칭"]]])
  assert.deepEqual(out[3].items.map(i => i.label), ["결제 내역", "이용료 결제"])
})

test("화면 찾기는 띄어쓰기 없이 이름과 묶음에서 찾는다", () => {
  const out = arrangeMenu(menu)
  assert.deepEqual(findScreens(out, "sku매칭").map(r => r.item.label), ["주문 SKU상품 매칭"])
  assert.deepEqual(findScreens(out, "상품 관리").map(r => r.path), ["상품 관리 · 상품", "상품 관리 · SKU 매칭"])
  assert.equal(findScreens(out, "").length, 7)
  assert.equal(findScreens(out, "없는 화면").length, 0)
})
