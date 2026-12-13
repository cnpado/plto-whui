import { test } from "node:test"
import assert from "node:assert/strict"
import { parseTabs, moveTab } from "./work-tabs"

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
