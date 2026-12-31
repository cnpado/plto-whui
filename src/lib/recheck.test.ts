import assert from "node:assert/strict"
import { test } from "node:test"
import { ORDER_STATUS } from "@/bridge/order-status"
import { toClaim } from "./claims"
import { isRepeat, LATER_REASONS, mine, returned, SHOP_STATUS, statusChoices, statusEffect, toRechecks, unowned, type Recheck, type RecheckFeed } from "./recheck"

// 서버 파일은 묶지 않고 그대로 불러온다. 이유는 bridge/price-runs.test.ts와 같다.
const { LATER } = await import(new URL("../../../server/memos.mjs", import.meta.url).href) as { LATER: string[] }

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

test("담당자는 이름으로, 내가 맡은 건은 따로 보이고 플토 내역이 없으면 처리 기록을 쓴다", () => {
  const claim = (uniq: string, ord_status = "주문재확인") => toClaim({ uniq, ord_status, shop_sale_name: "상품", shop_cd: "A1", shop_id: "demo", shop_ord_no: "N" + uniq })!
  const at = Date.parse("2026-12-29T12:00:00+09:00")
  const feed: RecheckFeed = { at, me: "u1", staff: ["u1", "u2"], names: { u1: "김민지", u2: "박서준" }, records: [
    { id: "1", owner: { by: "u1", from: "u2", minutes: 2 }, log: [] },
    { id: "2", owner: { by: "u2", minutes: 5 }, log: [{ at, kind: "done", by: "u2", from: "주문재확인", to: "취소완료" }] },
    { id: "3", done: 60000, log: [] },
  ] }
  const claims = [claim("1"), claim("2"), claim("3"), claim("4"), claim("5", "반품요청")]
  const items = toRechecks(claims, at - 120000, feed, new Map([["1", [{ by: "이도윤", day: "12월 1일", from: "신규주문", to: "취소요청" }]]]))
  assert.deepEqual(items.map(i => i.id), ["1", "2", "4"])
  assert.deepEqual(items[0].owner, { name: "김민지", mine: true, minutes: 2, from: "박서준" })
  assert.equal(returned(items[0])?.by, "이도윤")
  assert.deepEqual(items[1].changes, [{ by: "박서준", day: "12월 29일", from: "주문재확인", to: "취소완료" }])
  assert.equal(items[2].owner, null)
  assert.equal(items[0].order, claims[0].order)
  // 처리한 뒤에 다시 조회했는데도 주문재확인이면 되돌아온 것이다.
  assert(toRechecks(claims, at - 30000, feed, new Map()).some(i => i.id === "3"))
})

test("배송 없는 주문에는 플토가 받는 상태만 남고, 재고가 움직이는 변경은 미리 알린다", () => {
  assert.deepEqual(statusChoices(item("1", { noShip: true })).map(([g]) => g), ["취소", "반품", "클레임 없음"])
  assert(/복구.*동기화되지/.test(statusEffect(item("1", { stock: true }), "취소완료")!))
  assert(/차감/.test(statusEffect(item("1", { stock: true }), "배송완료")!))
  assert.equal(statusEffect(item("1"), "배송완료"), undefined)
  assert.equal(statusEffect(item("1", { stock: true }), "반품완료"), undefined)
})

test("미루는 사유는 메모 서버와 같다", () => assert.deepEqual(LATER_REASONS, LATER))
