import { test } from "node:test"
import assert from "node:assert/strict"
import { ScreenTiming } from "./screen-timing"

test("메뉴 클릭부터 검색 영역까지와 그 후 첫 결과까지 따로 기록한다", () => {
  const lines: string[] = []
  let now = 0
  const timing = new ScreenTiming(line => lines.push(line), () => now)
  const grid = {}
  timing.click("main.a")
  now = 75
  timing.start("main.a")
  now = 200
  timing.header("main.old")
  timing.header("main.a")
  now = 230
  timing.header("main.a")
  timing.bind("main.a", grid)
  now = 900
  timing.result(grid, true)
  assert.deepEqual(lines, [
    "전환 +200ms · 검색 영역 표시 · main.a",
    "전환 +230ms · 새 표 연결 · main.a",
    "전환 +900ms · 빈 목록 표시 · 검색 영역 이후 700ms · main.a",
  ])
})

test("전환 도중 탭을 바꾸면 이전 화면의 늦은 결과와 이후 스크롤은 시간에 포함하지 않는다", () => {
  const lines: string[] = []
  let now = 0
  const timing = new ScreenTiming(line => lines.push(line), () => now)
  const first = {}, last = {}
  timing.start("main.a")
  timing.bind("main.a", first)
  now = 100
  timing.start("main.b")
  now += 10
  timing.bind("main.b", last, true)
  timing.query(first, "기본 정렬 재조회")
  timing.rows(first)
  timing.result(first, false)
  now += 5
  timing.arrived("main.b")
  now += 10
  timing.rows(last)
  timing.rows(last)
  now += 15
  timing.result(last, false)
  timing.result(last, false)
  assert.deepEqual(lines.slice(1), [
    "전환 +10ms · 기존 표 연결 · main.b",
    "전환 +15ms · ERP 전환 완료 · main.b",
    "전환 +25ms · ERP 행 준비 · main.b",
    "전환 +40ms · 첫 행 표시 · main.b",
  ])
})
