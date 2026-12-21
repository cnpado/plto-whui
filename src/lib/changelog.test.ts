import { test } from "node:test"
import assert from "node:assert/strict"
import { afterInstall, changes, createClaim, unreadChanges, type ChangeState } from "./changelog"

test("첫 설치와 새 소식이 없는 업데이트는 안내하지 않는다", () => {
  const installed = afterInstall({}, "1", true)
  assert.deepEqual(installed, { seen: changes[0].id })
  assert.deepEqual(afterInstall(installed, "2", false), installed)
  assert.equal(new Set(changes.map(c => c.id)).size, changes.length)
})

test("이전 버전에서 넘어오면 아직 보지 않은 변경만 모아서 표시한다", () => {
  assert.deepEqual(unreadChanges(undefined), changes)
  const seen = changes[1].id
  const pending = afterInstall({ seen }, "2", false)
  assert.deepEqual(afterInstall(pending, "3", false), { seen, pending: "3" })
  assert.deepEqual(unreadChanges(seen), [changes[0]])
})

test("다른 버전은 안내를 소비하지 않고 동시 요청 중 한 탭만 표시한다", async () => {
  let state: ChangeState = afterInstall({}, "2", false)
  const claim = createClaim(async () => state, async next => { state = next })
  assert.equal(await claim("1"), null)
  const results = await Promise.all([claim("2"), claim("2")])
  assert.equal(results.filter(Boolean).length, 1)
  assert.equal(await claim("2"), null)
  assert.deepEqual(state, { seen: changes[0].id })
})
