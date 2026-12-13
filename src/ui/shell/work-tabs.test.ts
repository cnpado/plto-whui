import { test } from "node:test"
import assert from "node:assert/strict"
import { parseTabs, moveTab, openTabs, returnTab } from "./work-tabs"

test("invalid storage resets safely and duplicate pins collapse", () => {
  assert.deepEqual(parseTabs("{"), { pins: [], hidden: false })
  assert.deepEqual(parseTabs('{"pins":["a",1,"a","b"],"hidden":true}'), { pins: ["a","b"], hidden: true })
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
