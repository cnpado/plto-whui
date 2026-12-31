import assert from "node:assert/strict"
import { test } from "node:test"
import { alertState, closeAlerts, openAlerts, setClaimSummary, setMemoSummary, shownTab, startTab, tabOpen } from "./alert-state"

const claim = { count: 0, urgent: false, fresh: false, failed: false }
const memo = { count: 0, fresh: false, tagged: 0, dismiss: () => {}, alert: false }

test("태그한 메모, 한쪽에만 있는 새 소식, 마지막 탭 순서로 연다", () => {
  assert.equal(startTab({ tab: "claim", claim: { ...claim, fresh: true }, memo: { ...memo, tagged: 1 } }), "memo")
  assert.equal(startTab({ tab: "claim", claim, memo: { ...memo, fresh: true } }), "memo")
  assert.equal(startTab({ tab: "memo", claim: { ...claim, fresh: true }, memo }), "claim")
  assert.equal(startTab({ tab: "memo", claim: { ...claim, fresh: true }, memo: { ...memo, fresh: true } }), "memo")
})

test("쓸 수 없는 탭은 고르지 않는다", () => {
  assert.equal(shownTab({ tab: "claim", claim: null, memo }), "memo")
  assert.equal(shownTab({ tab: "memo", claim, memo: null }), "claim")
  assert.equal(startTab({ tab: "claim", claim: null, memo }), "memo")
})

test("열린 채 탭을 바꿀 때만 바꾼 것으로 치고, 한 번에 한 탭만 보인다", () => {
  setClaimSummary(claim)
  setMemoSummary(memo)
  openAlerts("claim")
  assert.equal(alertState().switched, false)
  openAlerts("memo")
  assert.equal(alertState().switched, true)
  assert.deepEqual([tabOpen(alertState(), "claim"), tabOpen(alertState(), "memo")], [false, true])
  const before = alertState()
  setMemoSummary({ ...memo })
  assert.equal(alertState(), before)
  closeAlerts()
  assert.equal(tabOpen(alertState(), "memo"), false)
})
