import assert from "node:assert/strict"
import { test } from "node:test"
import { nextRadio, nextTab } from "./radio-keys"

test("라디오는 방향키로 옮기고 끝에서 반대쪽으로 돈다", () => {
  assert.equal(nextRadio("ArrowDown", 0, 3), 1)
  assert.equal(nextRadio("ArrowRight", 2, 3), 0)
  assert.equal(nextRadio("ArrowUp", 0, 3), 2)
  assert.equal(nextRadio("ArrowLeft", 2, 3), 1)
  assert.equal(nextRadio("Home", 2, 3), 0)
  assert.equal(nextRadio("End", 0, 3), 2)
})

test("옮기는 키가 아니면 그대로 둔다", () => {
  for (const key of ["Enter", " ", "Tab", "Escape", "a"]) assert.equal(nextRadio(key, 0, 3), null)
  assert.equal(nextRadio("ArrowDown", 0, 0), null)
})

test("가로 탭은 좌우로 순환하고 Home·End로 처음과 끝에 간다", () => {
  assert.equal(nextTab("ArrowRight", 2, 3), 0)
  assert.equal(nextTab("ArrowLeft", 0, 3), 2)
  assert.equal(nextTab("Home", 2, 3), 0)
  assert.equal(nextTab("End", 0, 3), 2)
  for (const key of ["Tab", "ArrowUp", "ArrowDown", "Escape", " "]) assert.equal(nextTab(key, 1, 3), null)
  assert.equal(nextTab("Home", -1, 3), null)
})
