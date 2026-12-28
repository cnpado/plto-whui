import { test } from "node:test"
import assert from "node:assert/strict"
import { tabCountLabel, parseTabs, moveTab, openTabs, returnTab, staleTabs } from "./work-tabs"

test("invalid storage resets safely and duplicate pins collapse", () => {
  assert.deepEqual(parseTabs("{"), { pins: [] })
  assert.deepEqual(parseTabs('{"pins":["a",1,"a","b"],"hidden":true}'), { pins: ["a","b"] })
})

test("move in either direction without mutating pins or accepting unknown drops", () => {
  const pins = ["a","b","c"]
  assert.deepEqual(moveTab(pins,"a","c"), ["b","c","a"])
  assert.deepEqual(moveTab(pins,"c","a"), ["c","a","b"])
  assert.deepEqual(moveTab(pins,"x","a"), ["a","b","c"])
})

test("일반 탭은 중복 없이 열고 고정 전환 시 한 영역에만 남긴다", () => {
  assert.deepEqual(openTabs(["a","b"], [], [], "a"), ["a","b"])
  assert.deepEqual(openTabs(["a","b"], [], ["a"], "a"), ["b"])
  assert.deepEqual(openTabs(["b"], ["a"], [], "c"), ["b","a","c"])
  assert.deepEqual(openTabs([], ["a"], ["a"], "a"), [])
})

test("닫은 탭을 건너뛰고 마지막으로 방문한 탭에 복귀한다", () => {
  assert.equal(returnTab(["c","b","a"], ["a","b"]), "b")
  assert.equal(returnTab(["c"], ["a"]), "a")
  assert.equal(returnTab([], []), undefined)
})

test("탭의 0건과 다섯 자리 숫자는 그대로 표시하고 큰 수는 축약한다", () => {
  assert.equal(tabCountLabel("0"), "0")
  assert.equal(tabCountLabel("1234"), "1,234")
  assert.equal(tabCountLabel("8913"), "8,913")
  assert.equal(tabCountLabel("10000"), "10,000")
  assert.equal(tabCountLabel("99999"), "99,999")
  assert.equal(tabCountLabel("100000"), "10만")
  assert.equal(tabCountLabel("1000000"), "99만+")
})

test("개수를 넘으면 오래 안 본 탭부터 닫는다", () => {
  assert.deepEqual(staleTabs(["a", "b", "c"], ["c", "a", "b"], 3), [])
  assert.deepEqual(staleTabs(["a", "b", "c"], ["c", "a", "b"], 2), ["b"])
  assert.deepEqual(staleTabs(["a", "b", "c"], ["c"], 2), ["b"])
})
