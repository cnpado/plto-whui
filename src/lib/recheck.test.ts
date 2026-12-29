import assert from "node:assert/strict"
import { test } from "node:test"
import { ORDER_STATUS } from "@/bridge/order-status"
import { isRepeat, mine, SHOP_STATUS, unowned, type Recheck } from "./recheck"

const item = (id: string, more: Partial<Recheck> = {}): Recheck =>
  ({ id, product: "예시 상품", shop: "예시몰", account: "demo", number: "A-" + id, days: 0, owner: null, changes: [], ...more })

test("담당이 없는 건만 오래된 순서로 알리고, 나중에 처리하기로 한 건은 빼 둔다", () => {
  const items = [item("1", { days: 1 }), item("2", { days: 5 }), item("3", { later: "쇼핑몰 답변을 기다림" }),
    item("4", { owner: { name: "김민지", mine: false, minutes: 3 } }), item("5", { owner: { name: "나", mine: true, minutes: 3 } })]
  assert.deepEqual(unowned(items).map(i => i.id), ["2", "1"])
  assert.deepEqual(mine(items).map(i => i.id), ["5"])
})

test("전에 바꾼 상태를 다시 고르면 반복 건이다", () => {
  const back = item("1", { changes: [{ by: "김민지", day: "12월 23일", from: "취소요청", to: "취소완료" }, { by: "김민지", day: "12월 23일", from: "신규주문", to: "취소요청" }] })
  assert.equal(isRepeat(back, "취소완료"), true)
  assert.equal(isRepeat(back, "취소요청"), false)
  assert.equal(isRepeat(item("2"), "취소완료"), false)
})

test("고를 수 있는 상태는 모두 플토가 쓰는 상태이고 주문재확인은 없다", () => {
  const all = SHOP_STATUS.flatMap(([, list]) => list)
  assert.equal(all.every(s => Object.hasOwn(ORDER_STATUS, s)), true)
  assert.equal(all.includes("주문재확인"), false)
})
