/* 주문재확인 처리 시험. 주문은 지어낸 것이고 플토와 서버에 연결하지 않는다. 기록은 실제 메모 서버 코드로 남긴다. */
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { test } from "node:test"
import type { RecheckRecord } from "@/lib/recheck"
import type { PriceRequest } from "./price-runs"
import { applyRecheck, historyOf, saveRecheck, type RecheckIO } from "./recheck"

type Book = ((req: object, by: string, staff: string[]) => unknown) & { list: () => RecheckRecord[] }
// 서버 파일은 묶지 않고 그대로 불러온다. 이유는 bridge/price-runs.test.ts와 같다.
const { recheckBook } = await import(new URL("../../../server/memos.mjs", import.meta.url).href) as { recheckBook: (db: unknown, now: () => number) => Book }

const target = { id: "101", number: "N-1" }
function setup(status = "주문재확인") {
  const clock = { now: Date.now() }
  const book = recheckBook(new DatabaseSync(":memory:"), () => clock.now)
  const as = (by: string): PriceRequest => async <T>(op: string, data = {}) => book({ op, ...data }, by, ["a", "b"]) as T
  const state = { status, sent: [] as string[][], ignore: false, error: "", lost: false, finds: 0 }
  const io: RecheckIO = {
    wait: async () => {},
    find: async () => {
      state.finds++
      if (state.lost && state.sent.length) throw new Error("조회 실패")
      return state.status ? { status: state.status, bundle: "B1" } : null
    },
    send: async (id, bundle, next) => {
      state.sent.push([id, bundle, next])
      if (!state.ignore) state.status = next
      if (state.error) throw new Error(state.error)
    },
  }
  return { as, book, clock, io, state }
}

test("플토를 바꾸고 다시 조회해 확인한 뒤에만 처리 기록을 남긴다", async () => {
  const s = setup()
  const [record] = (await applyRecheck(s.io, s.as("a"), target, "반품완료"))!
  assert.deepEqual(s.state.sent, [["101", "B1", "반품완료"]])
  assert.deepEqual(record.log.map(l => [l.kind, l.to]), [["done", "반품완료"]])
})

test("플토가 바뀌지 않으면 한 번만 보내고 실패로 알리며 다른 직원이 이어서 처리할 수 있다", async () => {
  const s = setup()
  s.state.ignore = true
  await assert.rejects(applyRecheck(s.io, s.as("a"), target, "반품완료"), /아직 주문재확인으로 남아/)
  assert.equal(s.state.sent.length, 1)
  assert.deepEqual(s.book.list(), [])
  s.state.ignore = false
  assert.equal((await applyRecheck(s.io, s.as("b"), target, "반품완료"))![0].log[0].by, "b")
})

test("응답이 끊겼어도 조회해서 바뀌었으면 완료, 조회도 안 되면 확인하라고 알린다", async () => {
  const s = setup()
  s.state.error = "플토의 응답이 없습니다."
  assert(await applyRecheck(s.io, s.as("a"), target, "취소완료"))
  const lost = setup()
  lost.state.lost = true
  await assert.rejects(applyRecheck(lost.io, lost.as("a"), target, "취소완료"), /다시 바꾸기 전에/)
  assert.equal(lost.state.sent.length, 1)
})

test("이미 다른 상태로 바뀐 주문에는 보내지 않는다", async () => {
  const changed = setup("교환완료")
  await assert.rejects(applyRecheck(changed.io, changed.as("a"), target, "반품완료"), /이미 교환완료/)
  const same = setup("반품완료")
  assert(await applyRecheck(same.io, same.as("a"), target, "반품완료"))
  const gone = setup("")
  await assert.rejects(applyRecheck(gone.io, gone.as("a"), target, "반품완료"), /찾지 못했습니다/)
  assert.deepEqual([changed, same, gone].flatMap(x => x.state.sent), [])
})

test("미룬 주문도 다른 직원이 바로 처리한다", async () => {
  const s = setup()
  const [later] = await saveRecheck(s.as("a"), "later", "101", { reason: "구매자에게 확인 중" })
  assert.equal(later.later?.by, "a")
  const [done] = (await applyRecheck(s.io, s.as("b"), target, "반품완료"))!
  assert.equal(done.later, undefined)
  assert.deepEqual(done.log.map(l => [l.kind, l.by]), [["later", "a"], ["done", "b"]])
})

test("플토는 바뀌었는데 기록만 실패하면 실패로 알리지 않는다", async () => {
  const s = setup()
  const api: PriceRequest = async (op, data) => { if (op === "recheck.done") throw new Error("끊김"); return s.as("a")(op, data) }
  assert.equal(await applyRecheck(s.io, api, target, "반품완료"), null)
  assert.equal(s.state.status, "반품완료")
})

test("수동변경 내역은 주문별로 최근 것부터 묶는다", () => {
  const row = (uniq: string, wdate: string, new_status: string) => ({ uniq, wdate, prev_status: "신규주문", new_status, wm_name: "김민지" })
  const map = historyOf([row("1", "2026-12-23 11:00:00", "취소요청"), row("1", "2026-12-23 13:00:00", "취소완료"), row("2", "2026-12-29 00:10:00", "반품요청")])
  assert.deepEqual(map.get("1")!.map(c => c.to), ["취소완료", "취소요청"])
  assert.equal(map.get("2")![0].day, "12월 29일")
  assert.throws(() => historyOf(undefined))
})
