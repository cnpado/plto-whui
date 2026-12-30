import { test } from "node:test"
import assert from "node:assert/strict"
import { erpTime, erpTimeText, timeText } from "./date"

test("플토의 시각은 시간대가 없으면 한국 시각으로 읽고 로그와 메모에 같은 형식으로 표시한다", () => {
  const at = Date.UTC(2026, 11, 30, 15, 5)
  for (const raw of ["2026-12-31 00:05:00", "2026-12-31T00:05:00+09:00", "2026-12-30T15:05:00.000Z"]) {
    assert.equal(erpTime(raw), at)
    assert.equal(erpTimeText(raw), timeText(at))
  }
})

test("시각이 없거나 알 수 없으면 임의의 시각을 만들지 않는다", () => {
  assert.equal(erpTimeText(), "–")
  assert.equal(erpTimeText(" "), "–")
  assert.equal(erpTimeText("2026-12-30"), "2026-12-30")
  assert.equal(erpTimeText("기존 기록"), "기존 기록")
})
