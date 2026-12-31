import assert from "node:assert/strict"
import { test } from "node:test"
import type { FlagRecord, Note } from "@/bridge/team-memos"
import type { LogMemo } from "@/bridge/memo-log"
import { compareMemos, freshNote, memoWork, onTop, parseSeenMemos } from "./memo-work"

const message = (seq: number, by: string, to: string[] = [], seen: string[] = []) => ({ seq, by, to, seen, text: "예시", at: seq })
const note = (id: string, messages = [message(1, "a")], more = {}) => ({ id, messages, version: 1, created: 1, updated: 1, name: "", phone: "", ...more }) as unknown as Note
const done = { completed: { by: "a", at: 1 } }, link = { link: { uniq: "1", number: "A" } }, important = { important: { by: "a", at: 1 } }
const none = { known: [], fresh: [], call: [] }

test("확인하지 않은 태그와 중요 메모만 세고 일반 메모는 세지 않는다", () => {
  const waiting = note("4", undefined, { auto: true })
  assert.equal(memoWork([note("1"), note("2", undefined, done), note("3", undefined, link), waiting], [], [], "me"), 0)
  assert.equal(memoWork([note("1", [message(1, "a", ["me"])])], [], [], "me"), 1)
  assert.equal(memoWork([note("1", [message(1, "a", ["me"], ["me"])])], [], [], "me"), 0)
  // 다른 직원을 태그한 메모는 세지 않는다.
  assert.equal(memoWork([note("1", [message(1, "a", ["b"])])], [], [], "me"), 0)
  assert.equal(memoWork([note("1", undefined, { ...link, ...important })], [], [], "me"), 1)
})

test("중요 표시한 플레이오토 메모를 세고 완료된 것과 보류로 자동 고정된 것은 뺀다", () => {
  const flags = [{ memo: "10" }, { memo: "11" }, { memo: "12", reason: "hold" }] as FlagRecord[]
  assert.equal(memoWork([], flags, [{ id: "erp-11", status: "완료" }] as LogMemo[], "me"), 1)
})

test("등록을 확인하지 못한 메모는 고정하고, 보류로 자동 고정된 메모는 고정 영역에 두지 않는다", () => {
  const pending = { pending: { uniq: "1", number: "A" } }
  assert.equal(memoWork([note("1", undefined, pending)], [], [], "me"), 1)
  assert.equal(memoWork([note("1", undefined, { ...pending, ...link })], [], [], "me"), 0)
  const log = { id: "erp-10", status: "등록" } as LogMemo
  assert.equal(onTop({ log }, [{ memo: "10" }] as FlagRecord[], "me"), true)
  assert.equal(onTop({ log }, [{ memo: "10", reason: "hold" }] as FlagRecord[], "me"), false)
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

test("공지는 내가 확인할 때까지만 세고 말풍선으로 알린다", () => {
  const notice = (seen: string[], more = {}) => note("1", undefined, { notice: { by: "a", at: 5, seen }, ...more })
  assert.equal(memoWork([notice(["a"])], [], [], "me"), 1)
  assert.equal(memoWork([notice(["a", "me"])], [], [], "me"), 0)
  assert.equal(memoWork([notice(["a"], done)], [], [], "me"), 0)
  // 이미 있던 메모를 공지로 올려도 새 소식이다.
  const before = compareMemos([note("1")], "me", { known: ["n:1"], fresh: [], call: [] })
  const posted = compareMemos([notice(["a"])], "me", before)
  assert.deepEqual(posted.call, ["p:1:5"])
  assert.equal(freshNote(notice(["a"]), posted.fresh), true)
  assert.deepEqual(compareMemos([notice(["a", "me"])], "me", posted).call, [])
})
