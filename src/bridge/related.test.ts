import assert from "node:assert/strict"
import { test } from "node:test"
import { relatedQuery, relatedRows } from "./related"

const source = { shop_cd: "A077", shop_id: "demo", shop_ord_no: "001", shop_sale_no: "02", sol_no: 1 }

test("같은 번호의 다른 계정과 마스터 상품은 제외하고 주문의 일치 상품을 먼저 표시한다", () => {
  const other = { ...source, shop_sale_no: "03" }
  const rows = [other, { ...source, shop_id: "other" }, { ...source, shop_cd: "Z000" },
    { ...source, sol_no: 2 }, source]
  assert.deepEqual(relatedRows(source, "order", rows), [source, other])
  assert.deepEqual(relatedRows(source, "product", rows), [source])
  assert.deepEqual(relatedRows({ ...source, shop_id: "" }, "product", rows), [])
  assert.deepEqual(relatedRows(source, "order", [{ ...source, shop_ord_no: "1" }]), [])
})

test("문의 조회는 주문 수집일을 기준으로 시작하고 상품은 별도의 등록일 범위를 사용한다", () => {
  const now = new Date(2026, 11, 16)
  const initial = relatedQuery(source, "order", false, now)
  assert.equal(initial.sdate, "2026-09-18")
  assert.equal(initial.search_word, "001")
  assert.equal(initial.search_type, "partial")
  assert.equal(relatedQuery(source, "order", true, now).sdate, "2025-12-16")
  assert.equal(relatedQuery(source, "product", false, now).search_key, "shop_sale_no")
})

test("복합 주문번호의 원주문번호와 상품주문번호를 찾고 일부 숫자만 같은 주문은 제외한다", () => {
  const combined = { ...source, shop_ord_no: "001 002", shop_ord_no_real: "001" }
  const results = [combined, { ...combined, shop_id: "another" }, { ...source, shop_ord_no: "1001" }]
  assert.deepEqual(relatedRows(source, "order", results), [combined])
  assert.deepEqual(relatedRows({ ...source, shop_ord_no: "002" }, "order", results), [combined])
  assert.deepEqual(relatedRows({ ...source, shop_ord_no: "00" }, "order", results), [])
})
