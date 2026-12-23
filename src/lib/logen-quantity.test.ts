import { test } from "node:test"
import assert from "node:assert/strict"
import { logenQuantities } from "./logen-quantity"
import type { Entity } from "./dispatch-job"

const bundle = "1000000000000001"
const blue = "토너 CLT-C510S 파랑  - 1 개# "
const red = "토너 CLT-M510S 빨강  - 1 개# "
const original = blue + "," + red
const expected = blue.replace("1 개", "2 개") + "," + red
const items = ["토너 CLT-M510S 빨강","토너 CLT-C510S 파랑","토너 CLT-C510S 파랑"].map((shop_sale_name,i) =>
  ({uniq:i+1, bundle_no:bundle, shop_sale_name, sale_cnt:1}))
const ids = ["1","2","3"]

function check(value = original, orders: Entity[] = items, selected = ids) {
  const row = {묶음번호:bundle, 온라인상품명:value}
  const { changes, skipped } = logenQuantities([row], orders, selected)
  return [changes.get(row), skipped]
}

test("로젠 묶음의 동일 상품만 합산하고 이미 합산되거나 반복 출력된 값은 유지", () => {
  assert.deepEqual(check(), [expected,0])
  assert.deepEqual(check(expected), [undefined,0])
  assert.deepEqual(check(blue + "," + original), [undefined,0])
  assert.deepEqual(check(red + "," + blue), [red + "," + blue.replace("1 개","2 개"),0])
})

test("옵션과 주문별 수량을 반영하고 다른 옵션이나 상품코드는 합치지 않는다", () => {
  const orders = items.slice(1).map(o=>({...o,shop_opt_name:"A,B",sale_cnt:2}))
  const value = "토너 CLT-C510S 파랑 A,B - 2 개# "
  assert.deepEqual(check(value,orders,ids.slice(1)),[value.replace("2 개","4 개"),0])
  for (const change of [{shop_opt_name:"B"},{shop_sale_no:"other"},{sale_cnt:3},{sale_cnt:0},
    {add_opt_name:"사은품"},{ord_status:"취소완료"}]) {
    assert.deepEqual(check(value,[orders[0],{...orders[1],...change}],ids.slice(1)),[undefined,1])
  }
})

test("선택 누락, 미확인 형식, 과다 출력, 여러 행은 원본 유지 후 경고", () => {
  assert.deepEqual(check(original,items,ids.slice(1)),[undefined,1])
  assert.deepEqual(check(original,items.slice(1)),[undefined,1])
  for (const text of [blue, original.replace("1 개","3 개"),original.trim(),original + ",기타"]) {
    assert.deepEqual(check(text), [undefined,1])
  }
  const row = {묶음번호:bundle,온라인상품명:original}
  assert.equal(logenQuantities([row,row],items,ids).skipped,2)
})
