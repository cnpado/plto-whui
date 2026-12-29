import assert from "node:assert/strict"
import { test } from "node:test"
import type { FlagRecord, Note } from "@/bridge/team-memos"
import type { LogMemo } from "@/bridge/memo-log"
import { compareMemos, freshNote, memoWork, parseSeenMemos } from "./memo-work"

const message = (seq: number, by: string, to: string[] = [], seen: string[] = []) => ({ seq, by, to, seen, text: "예시", at: seq })
const note = (id: string, messages = [message(1, "a")], more = {}) => ({ id, messages, version: 1, created: 1, updated: 1, name: "", phone: "", ...more }) as unknown as Note
const done = { completed: { by: "a", at: 1 } }, link = { link: { uniq: "1", number: "A" } }, important = { important: { by: "a", at: 1 } }
const none = { known: [], fresh: [], call: [] }

test("끝나지 않은 메모를 세고, 태그와 중요 메모가 있으면 급하다", () => {
  assert.deepEqual(memoWork([note("1"), note("2", undefined, done), note("3", undefined, link)], [], [], "me"), { count: 1, urgent: false })
  // 주문 연결과 전화상담 접수를 기다리는 메모는 연결될 때까지 센다.
  const waiting = [note("4", undefined, { auto: true }), note("5", undefined, { source: "phone", pending: { uniq: "1" } })]
  assert.deepEqual(memoWork(waiting, [], [], "me"), { count: 2, urgent: false })
  assert.deepEqual(memoWork([note("1", [message(1, "a", ["me"])])], [], [], "me"), { count: 1, urgent: true })
  assert.deepEqual(memoWork([note("1", [message(1, "a", ["me"], ["me"])])], [], [], "me"), { count: 1, urgent: false })
  // 다른 직원을 태그한 메모는 나에게 급하지 않다.
  assert.equal(memoWork([note("1", [message(1, "a", ["b"])])], [], [], "me").urgent, false)
  assert.deepEqual(memoWork([note("1", undefined, { ...link, ...important })], [], [], "me"), { count: 1, urgent: true })
})

test("중요 표시한 플레이오토 메모를 세고 완료된 것은 뺀다", () => {
  const flags = [{ memo: "10" }, { memo: "11" }] as FlagRecord[]
  assert.deepEqual(memoWork([], flags, [{ id: "erp-11", status: "완료" }] as LogMemo[], "me"), { count: 1, urgent: true })
  assert.deepEqual(memoWork([], [], [], "me"), { count: 0, urgent: false })
})

test("새 메모와 나를 태그한 답글만 새 소식이고, 처음에는 알리지 않는다", () => {
  const old = note("1", [message(1, "a", ["me"])])
  const first = compareMemos([old], "me", null)
  assert.deepEqual([first.fresh, first.call], [[], []])
  const next = compareMemos([old, note("2"), note("3", [message(1, "me")])], "me", first)
  assert.deepEqual([next.fresh, next.call], [["n:2"], []])
  const reply = compareMemos([note("3", [message(1, "me"), message(2, "a"), message(3, "a", ["me"])])], "me", next)
  assert.deepEqual([reply.fresh, reply.call], [["t:3:3"], ["t:3:3"]])
  assert.equal(freshNote(note("3"), reply.fresh), true)
  assert.equal(freshNote(note("33"), reply.fresh), false)
})

test("확인하거나 완료하면 새 표시가 사라지고, 완료를 취소해도 다시 알리지 않는다", () => {
  const tagged = compareMemos([note("1", [message(1, "a", ["me"])])], "me", none)
  assert.deepEqual(tagged.call, ["t:1:1"])
  assert.deepEqual(compareMemos([note("1", [message(1, "a", ["me"], ["me"])])], "me", tagged).call, [])
  const closed = compareMemos([note("2", undefined, done)], "me", none)
  assert.deepEqual(closed.fresh, [])
  assert.deepEqual(compareMemos([note("2")], "me", closed).fresh, [])
})

test("손상된 저장값은 처음 쓰는 것으로 본다", () => {
  for (const raw of [null, "{", "{}", '{"known":[1],"fresh":[],"call":[]}']) assert.equal(parseSeenMemos(raw), null)
})
