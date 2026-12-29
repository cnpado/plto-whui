import assert from "node:assert/strict"
import { test } from "node:test"
import { claimCounts, claimQuery, compareClaims, groupClaims, isFresh, OPEN_CLAIMS, parseSeen, toClaim } from "./claims"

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
    row("4", "취소요청", undefined, { out_time: "2026-12-27 10:00:00" }), row("5", "반품지연"), row("6", "주문재확인", "2026-12-01 10:00:00"))
  const g = groupClaims(list)
  assert.deepEqual(g.urgent.map(c => c.id), ["3", "2", "5"])
  assert.deepEqual(g.open.map(c => c.id), ["4", "1"])
  assert.deepEqual(g.recheck.map(c => c.id), ["6"])
})

test("처음에는 쌓여 있던 클레임을 새 소식으로 알리지 않는다", () => {
  const first = compareClaims(claims(row("1", "반품요청")), null)
  assert.deepEqual(first.added, [])
  assert.deepEqual(first.seen.fresh, [])
  const next = compareClaims(claims(row("1", "반품접수"), row("2", "교환요청"), row("3", "주문재확인")), first.seen)
  assert.deepEqual(next.added.map(c => c.id), ["2"])
  // 다시 조회해도 두 번 알리지 않고, 「새」 표시는 남는다.
  const again = compareClaims(claims(row("1", "반품접수"), row("2", "교환요청")), next.seen)
  assert.deepEqual(again.added, [])
  assert.equal(isFresh(claims(row("2", "교환요청"))[0], again.seen), true)
  // 처리되면 표시도 빠진다.
  assert.deepEqual(compareClaims([], again.seen).seen, { known: [], fresh: [] })
})

test("같은 주문이라도 반품에서 교환으로 바뀌면 새로 알린다", () => {
  const before = compareClaims(claims(row("1", "반품요청")), null)
  assert.equal(compareClaims(claims(row("1", "교환요청")), before.seen).added.length, 1)
})

test("손상된 저장값은 처음 쓰는 것으로 본다", () => {
  for (const raw of [null, "", "{", "{}", '{"known":[1],"fresh":[]}']) assert.equal(parseSeen(raw), null)
  assert.deepEqual(parseSeen('{"known":["1:반품"],"fresh":[]}'), { known: ["1:반품"], fresh: [] })
  assert.deepEqual(claimCounts(claims(row("1", "반품요청"), row("2", "반품요청"), row("3", "취소요청"))), [{ kind: "취소", count: 1 }, { kind: "반품", count: 2 }])
})
