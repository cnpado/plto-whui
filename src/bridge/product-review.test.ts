import { test } from "node:test"
import assert from "node:assert/strict"
import type { ProductGroup } from "@/bridge/product-edits"
import { productReview } from "./product-review"

const group = (id: string, value: string, original = "40,000"): ProductGroup => ({
  id, items: [{id, identity:"shop:" + id, key:"sale_price", original, value, name:"시험 상품",
    status:id === "1" ? "판매중" : "", account:"시험몰", code:id}],
})

test("0원·절반 인하·50% 인상 상품부터 보고 같은 조건 안에서는 원래 순서를 지킨다", () => {
  const groups = [group("1","59,999"), group("2","0"), group("3","20,001"), group("4","20,000"), group("5","60,000")]
  groups[3].items.unshift({...groups[3].items[0], key:"cost_price", value:"0"})
  const {rows, cells, warnings, pending} = productReview(groups)
  assert.equal(cells, 6)
  assert.equal(warnings, 3)
  assert.equal(pending, 1)
  assert.deepEqual(rows.map(r => r.id), ["2","4","5","1","3"])
  assert.deepEqual(rows.map(r => r.parts[0].fields[0].warning), ["판매가 0원","50% 이상 인하","50% 이상 인상","",""])
  assert.equal(rows[1].parts[0].fields[1].warning, "")
  assert.equal(rows[0].parts[0].fields[0].label, "판매가")
  assert.equal(rows[0].parts[0].fields[0].after, "0")
  assert.equal(rows[0].title, "시험몰 · 시험 상품")
  assert.deepEqual(groups.map(g => g.id), ["1","2","3","4","5"])
  assert.equal(groups[3].items[0].key, "cost_price")
})

test("기존 판매가가 0원 또는 미입력이면 비율로 안내하지 않는다", () => {
  const {rows} = productReview([group("1","500","0"), group("2","500","")])
  assert.deepEqual(rows.map(r => r.parts[0].fields[0].warning), ["기존 판매가 0원","기존 판매가 미입력"])
})

test("상품 수가 같아도 대상이나 값이 바뀌면 이전 가격 확인을 쓰지 않는다", () => {
  const {review} = productReview([group("1","0")])
  assert.equal(review, productReview([group("1","0")]).review)
  assert(review && review !== productReview([group("2","0")]).review)
  assert(review !== productReview([group("1","0","10,000")]).review)
  assert(review !== productReview([group("1","1,000")]).review)
  assert.equal(productReview([group("1","45,000")]).review, "")
})
