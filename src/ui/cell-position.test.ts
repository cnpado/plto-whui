import {test} from "node:test"
import assert from "node:assert/strict"
import {cellPosition} from "./cell-position"

test("칸 편집기와 안내가 아래에 맞으면 그대로, 부족하면 위로 옮긴다", () => {
  const anchor = {left: 40, top: 200, bottom: 236}
  assert.deepEqual(cellPosition(anchor, 240, 32, 400, 280), {left: 40, top: 240})
  assert.deepEqual(cellPosition(anchor, 240, 52, 400, 280), {left: 40, top: 144})
})

test("양쪽 모두 좁으면 화면과 겹치는 쪽으로 맞추고 가장자리 여백을 남긴다", () => {
  assert.deepEqual(cellPosition({left: 312, top: 4, bottom: 40}, 280, 220, 320, 240), {left: 32, top: 12})
  assert.deepEqual(cellPosition({left: -12, top: 120, bottom: 156}, 340, 200, 356, 224), {left: 8, top: 8})
})
