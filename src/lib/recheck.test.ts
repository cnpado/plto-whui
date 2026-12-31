import assert from "node:assert/strict"
import { test } from "node:test"
import { ORDER_STATUS } from "@/bridge/order-status"
import { toClaim } from "./claims"
import { isRepeat, LATER_REASONS, returned, SHOP_STATUS, statusChoices, statusEffect, toRechecks, type Recheck, type RecheckFeed } from "./recheck"

// 서버 파일은 묶지 않고 그대로 불러온다. 이유는 bridge/price-runs.test.ts와 같다.
const { LATER } = await import(new URL("../../../server/memos.mjs", import.meta.url).href) as { LATER: string[] }

const item = (id: string, more: Partial<Recheck> = {}): Recheck =>
  ({ id, product: "예시 상품", shop: "예시몰", account: "demo", number: "A-" + id, days: 0, changes: [], ...more })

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

test("미룬 사유를 붙여 오래된 것부터 보이고, 플토 내역이 없으면 처리 기록을 쓴다", () => {
  const claim = (uniq: string, ord_status = "주문재확인", claim_time = "") => toClaim({ uniq, ord_status, claim_time, shop_sale_name: "상품", shop_cd: "A1", shop_id: "demo", shop_ord_no: "N" + uniq })!
  const at = Date.parse("2026-12-29T12:00:00+09:00")
  const feed: RecheckFeed = { at, names: { u1: "김민지", u2: "박서준" }, records: [
    { id: "1", later: { by: "u1", reason: "구매자에게 확인 중" }, log: [] },
    { id: "2", log: [{ at, kind: "done", by: "u2", from: "주문재확인", to: "취소완료" }] },
    { id: "3", done: 60000, log: [] },
  ] }
  const claims = [claim("1"), claim("2"), claim("3"), claim("4"), claim("5", "반품요청")]
  const items = toRechecks(claims, at - 120000, feed, new Map([["1", [{ by: "이도윤", day: "12월 1일", from: "신규주문", to: "취소요청" }]]]))
  assert.deepEqual(items.map(i => i.id), ["1", "2", "4"])
  assert.equal(items[0].later, "구매자에게 확인 중")
  assert.equal(returned(items[0])?.by, "이도윤")
  assert.deepEqual(items[1].changes, [{ by: "박서준", day: "12월 29일", from: "주문재확인", to: "취소완료" }])
  assert.equal(items[2].later, undefined)
  assert.deepEqual(toRechecks([claim("8", "주문재확인", "2026-12-28"), claim("9", "주문재확인", "2026-12-01")], at, feed, new Map()).map(i => i.id), ["9", "8"])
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
