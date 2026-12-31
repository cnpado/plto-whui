import assert from "node:assert/strict"
import { test } from "node:test"
import { claimCounts, claimQuery, compareClaims, groupClaims, heldClaims, isFresh, OPEN_CLAIMS, parseSeen, releaseClaims, stopMark, toClaim } from "./claims"

const now = Date.parse("2026-12-29T10:00:00+09:00")
const row = (uniq: string, ord_status: string, claim_time = "2026-12-28 23:50:00", more = {}) =>
  ({ uniq, ord_status, claim_time, shop_sale_name: "예시 상품", shop_name: "예시몰", shop_ord_no: "A-" + uniq, wdate: "2026-12-20 09:00:00", ...more })
const claims = (...rows: ReturnType<typeof row>[]) => rows.map(r => toClaim(r, now)!)

test("끝난 클레임과 일반 주문은 세지 않는다", () => {
  for (const s of ["취소완료", "반품완료", "교환완료", "맞교환완료", "신규주문", "삭제"]) {
    assert.equal(OPEN_CLAIMS.includes(s), false, s)
    assert.equal(toClaim(row("1", s), now), null, s)
  }
  for (const s of ["취소요청", "반품요청", "반품회수완료", "교환요청", "맞교환요청", "주문재확인"]) assert.equal(OPEN_CLAIMS.includes(s), true, s)
  assert.equal(toClaim(row("1", "맞교환요청"), now)?.kind, "교환")
})

test("지난 날은 한국 날짜로 세고 클레임 시각이 없으면 상태가 바뀐 날을 쓴다", () => {
  assert.equal(toClaim(row("1", "반품요청"), now)?.days, 1)
  assert.equal(toClaim(row("1", "반품요청", "2026-12-29 00:01:00"), now)?.days, 0)
  assert.equal(toClaim(row("1", "반품요청", "0000-00-00 00:00:00", { ord_status_mdate: "2026-12-26 10:00:00" }), now)?.days, 3)
  const q = claimQuery(Date.parse("2026-12-29T01:00:00+09:00"))
  assert.equal(q.edate, "2026-12-29")
  assert.equal(q.sdate, "2025-12-30")
})

test("출고 전 취소, 지연·보류, 오래된 건이 급하다. 주문재확인은 급한 건에 넣지 않는다", () => {
  const list = claims(row("1", "반품요청"), row("2", "반품요청", "2026-12-22 10:00:00"), row("3", "취소요청"),
    row("4", "취소요청", undefined, { out_time: "2026-12-27 10:00:00" }), row("5", "반품지연"), row("6", "주문재확인", "2026-12-01 10:00:00"), row("7", "반품접수"))
  const g = groupClaims(list)
  assert.deepEqual(g.stop.map(c => c.id), ["3"])
  assert.deepEqual(g.pinned.map(c => c.id), ["2", "5"])
  assert.deepEqual(g.waiting.map(c => c.id), ["7"])
  assert.deepEqual(g.open.map(c => c.id), ["4", "1"])
  assert.deepEqual(g.recheck.map(c => c.id), ["6"])
})

test("처음에는 쌓여 있던 클레임을 새 소식으로 알리지 않는다", () => {
  const first = compareClaims(claims(row("1", "반품요청")), null)
  assert.deepEqual(first.added, [])
  assert.deepEqual(first.seen.fresh, [])
  const next = compareClaims(claims(row("1", "반품접수"), row("2", "교환요청"), row("3", "주문재확인")), first.seen)
  assert.deepEqual(next.added.map(c => c.id), ["2"])
  // 다시 조회해도 두 번 알리지 않고, 새 소식 점은 남는다.
  const again = compareClaims(claims(row("1", "반품접수"), row("2", "교환요청")), next.seen)
  assert.deepEqual(again.added, [])
  assert.equal(isFresh(claims(row("2", "교환요청"))[0], again.seen), true)
  // 처리되면 표시도 빠진다.
  assert.deepEqual(compareClaims([], again.seen).seen, { known: [], fresh: [], hold: [] })
})

test("같은 주문이라도 반품에서 교환으로 바뀌면 새로 알린다", () => {
  const before = compareClaims(claims(row("1", "반품요청")), null)
  assert.equal(compareClaims(claims(row("1", "교환요청")), before.seen).added.length, 1)
})

test("손상된 저장값은 처음 쓰는 것으로 본다", () => {
  for (const raw of [null, "", "{", "{}", '{"known":[1],"fresh":[]}']) assert.equal(parseSeen(raw), null)
  assert.deepEqual(parseSeen('{"known":["1:반품"],"fresh":[]}'), { known: ["1:반품"], fresh: [], hold: [] })
  assert.deepEqual(claimCounts(claims(row("1", "반품요청"), row("2", "반품요청"), row("3", "취소요청"))), [{ kind: "취소", count: 1 }, { kind: "반품", count: 2 }])
})

test("출고 전 취소요청은 확인할 때까지 남고, 출고되거나 처리되면 빠진다", () => {
  const seen = { known: [], fresh: [], hold: [] }
  const list = claims(row("1", "취소요청"), row("2", "취소요청", undefined, { out_time: "2026-12-27 10:00:00" }), row("3", "반품요청"))
  const first = compareClaims(list, seen)
  assert.deepEqual(heldClaims(list, first.seen).map(c => c.id), ["1"])
  // 다시 조회하거나 목록을 열어도 남는다.
  assert.deepEqual(compareClaims(list, { ...first.seen, fresh: [] }).seen.hold, first.seen.hold)
  // 확인한 뒤에는 다시 뜨지 않는다.
  assert.deepEqual(compareClaims(list, { ...first.seen, hold: [] }).seen.hold, [])
  assert.deepEqual(compareClaims([], first.seen).seen.hold, [])
})

test("취소된 주문과 같은 묶음의 주문만 멈춘다", () => {
  const stops = claims(row("1", "취소요청", undefined, { bundle_no: "1000000000000001" }), row("9", "취소요청", undefined, { bundle_no: "0" }))
  const order = (uniq: string, bundle_no: string, ord_status = "출고대기", out_time = "") => ({ uniq, bundle_no, ord_status, out_time })
  assert.equal(stopMark(order("1", "1000000000000001"), stops), "self")
  assert.equal(stopMark(order("2", "1000000000000001"), stops), "mate")
  assert.equal(stopMark(order("3", "1000000000000003"), stops), undefined)
  // 묶음이 없는 주문끼리 같은 묶음으로 보지 않는다.
  for (const none of ["", "0"]) assert.equal(stopMark(order("3", none), stops), undefined)
  assert.equal(stopMark(order("1", "1000000000000001", "취소요청"), stops), undefined)
  assert.equal(stopMark(order("2", "1000000000000001", "배송중", "2026-12-28 10:00:00"), stops), undefined)
  assert.equal(stopMark(order("2", "1000000000000001", "취소완료"), stops), undefined)
})

test("쇼핑몰 주문과 맞춰 볼 정보를 함께 담고, 없는 값과 자리만 채운 값은 비운다", () => {
  const { order } = toClaim(row("1", "주문재확인", undefined, {
    shop_opt_name: "블랙", shop_add_opt_name: "보증 1년", sale_cnt: 2, sales: "58000.00", out_time: "2026-12-21 16:40:00",
    order_name: "홍길동", order_htel: "000-0000-0000", order_tel: "02-000-1234", to_name: "김가상", to_htel: "010-0000-5678",
    to_zipcd: "00000", to_addr1: "가상시 견본로 12", to_addr2: "101동", carr_name: "예시택배", invoice_no: "0000123",
  }), now)!
  assert.equal(order.option, "블랙 / 보증 1년")
  assert.equal(order.count, "2")
  assert.equal(order.price, "58,000원")
  assert.equal(order.shipped.startsWith("12월 21일"), true)
  assert.deepEqual(order.orderer, { name: "홍길동", phone: "02-000-1234" })
  assert.deepEqual(order.receiver, { name: "김가상", phone: "010-0000-5678" })
  assert.equal(order.address, "[00000] 가상시 견본로 12 101동")
  assert.equal(order.invoice, "0000123")
  const empty = toClaim(row("2", "주문재확인", undefined, { out_time: "0000-00-00 00:00:00", order_htel: "010-0000-0000" }), now)!.order
  assert.deepEqual([empty.shipped, empty.price, empty.address, empty.orderer.phone], ["", "", "", ""])
})

test("확인한 취소요청만 알림에서 내린다", () => {
  const [one, two] = claims(row("1", "취소요청"), row("2", "취소요청"))
  const { seen } = compareClaims([one, two], { known: [], fresh: [], hold: [] })
  assert.deepEqual(heldClaims([one, two], releaseClaims(seen, [one])).map(c => c.id), ["2"])
})
