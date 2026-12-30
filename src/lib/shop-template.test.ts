/* 쇼핑몰과 템플릿은 모두 지어낸 것이다. */
import { test } from "node:test"
import assert from "node:assert/strict"
import { currentTemplates, findShopTemplates, fromReference, sameName, summarize, type TemplateShop } from "./shop-template"

const A = { no: 1, name: "무료배송 예약판매" }, B = { no: 2, name: "무료배송 오늘출발" }
const shop = (key: string, templates = [A, B], now: (typeof A | null)[] = [null], selling = false): TemplateShop =>
  ({ key, shop: "가상스토어", nick: "#가상 메인", templates, products: now.map((template, i) => ({ id: key + i, template, selling, match: { name: "", brand: "", path: [], category: "", free: null, others: [] } })) })

test("지금 템플릿은 많은 순으로 세고 미지정은 마지막에 둔다", () => {
  assert.deepEqual(currentTemplates(shop("a", [A, B], [null, null, null, A, B, B])),
    [{ name: B.name, count: 2 }, { name: A.name, count: 1 }, { name: null, count: 3 }])
})

test("이미 같은 템플릿인 상품과 고르지 않은 쇼핑몰은 바뀌는 수에서 뺀다", () => {
  const shops = [shop("a", [A, B], [null, A, B], true), shop("b", [A, B], [B])]
  assert.deepEqual(summarize(shops, { a: 1 }), { changed: 2, replaced: 1, selling: 2 })
  assert.deepEqual(summarize(shops, {}), { changed: 0, replaced: 0, selling: 0 })
})

test("다른 상품의 구성에서 지금 있는 템플릿만 가져오고 나머지 선택은 남긴다", () => {
  const shops = [shop("a"), shop("b"), shop("c")]
  assert.deepEqual(fromReference(shops, { c: 2 }, { id: "9", name: "", code: "", templates: { a: 1, b: 99 } }), { picks: { a: 1, c: 2 }, filled: 1 })
})

test("같은 이름은 고르지 않은 쇼핑몰에서만, 하나로 정해질 때만 찾는다", () => {
  const other = { no: 7, name: A.name }
  assert.deepEqual(sameName([shop("a"), shop("b", [other]), shop("c", [A, other]), shop("d", [B])], { a: 1 }, A.name), { b: 7 })
})

test("이름과 코드로 찾는다", () => {
  assert.deepEqual(findShopTemplates([A, B], "무료 예약"), [A])
  assert.deepEqual(findShopTemplates([A, B], "2"), [B])
})
