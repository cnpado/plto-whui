/* 마스터상품을 저장할 때 함께 저장할 항목과 쇼핑몰. 상품과 계정은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"
import { masterChanges, masterItems, masterResult, masterShops } from "./master-save"

const row = (ol_shop_no: number, shop_cd: string, more = {}) =>
  ({ ol_shop_no, shop_cd, pa_shop_cd: shop_cd, shop_name: "몰" + shop_cd, shop_id: "demo" + ol_shop_no, std_ol_yn: 0, sale_no: 7, sale_status: "판매대기", sale_price: 1000, ...more })
const nick = () => ""

test("수정한 항목의 이름을 함께 저장할 항목으로 바꾼다", () => {
  assert.deepEqual(masterChanges([
    { section: "price", label: "단위가격" }, { section: "info", label: "마스터 상품명" }, { section: "option", label: "등록 상품 선택" },
    { section: "option", label: "추가구매옵션" }, { section: "model", label: "모델명/브랜드/제조사" }, { section: "model", label: "ISBN" },
    { section: "image", label: "이미지" }, { section: "detail", label: "상세설명" }, { section: "ship", label: "박스 사이즈" }, { section: "info", label: "마스터상품 카테고리" },
  ], false), {
    items: ["opt", "addOpt", "unit_price", "shop_sale_name", "model_brand_maker", "isbn", "img", "detail_desc"],
    other: ["박스 사이즈"], category: true, unsure: false,
  })
  assert.deepEqual(masterChanges([{ section: "ship", label: "배송처" }], true), { items: [], other: ["배송처"], category: false, unsure: true })
  assert.deepEqual(masterChanges([{ section: "ship", label: "배송처" }], true, true).items, ["depot_no"])
})

test("ESM 마스터로 묶인 상품은 짝이 있는 것만 남기고 옵션을 바꿀 수 없는 상품을 표시한다", () => {
  const shops = masterShops([
    row(1, "A001", { ebay_shop_mas_no: 5, std_ol_yn: 1 }), row(2, "A006", { ebay_shop_mas_no: 5, std_ol_yn: 1 }),
    row(3, "A001", { ebay_shop_mas_no: 6 }), row(4, "A006", { ebay_shop_mas_no: null }), row(5, "A524"), row(6, "B378", { std_ol_yn: 1 }), row(7, "A001X", { std_ol_yn: 2 }),
  ], nick)
  assert.deepEqual(shops.map((s) => s.id), ["1", "2", "4", "5", "6", "7"])
  assert.deepEqual(shops.map((s) => s.fixedOption), [false, false, false, true, true, true])
  assert.deepEqual(shops.map((s) => s.categoryOption), [true, true, true, false, false, false])
  assert.deepEqual(shops.map((s) => s.type), ["단일", "단일", "", "", "단일", "물류"])
  assert.equal(masterShops([row(3, "A001"), row(8, "A112")], nick).length, 2)
})

test("ERP 창과 같은 모양으로 돌려주고 모든 항목이면 빈 목록을 보낸다", () => {
  const shops = masterShops([row(1, "A112", { shop_cate_cd_add_info: "C1" }), row(2, "A524", { shop_cate_cd: "C2" })], nick)
  const result = masterResult(shops, ["opt"], false) as Record<string, any>
  assert.deepEqual(result.add_ol_shop_no, [1, 2])
  assert.deepEqual(result.add_sale_price, [1000, 1000])
  assert.deepEqual(result.add_editOption, ["opt"])
  assert.deepEqual(result.add_selected_shop[0], { pa_shop_cd: "A112", shop_cd: "A112", shop_id: "demo1", ol_shop_no: 1, std_ol_yn: 0, shop_cate_cd: "C1", ebay_shop_mas_no: undefined })
  assert.equal(result.add_selected_shop[1].shop_cate_cd, "C2")
  const all = masterItems(true).flatMap((g) => g.items.map((i) => i.value))
  assert.deepEqual(masterResult(shops, all, true).add_editOption, [])
  assert.equal(masterResult(shops, all.slice(1), true).add_editOption.length, all.length - 1)
})
