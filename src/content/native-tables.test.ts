import assert from "node:assert/strict"
import { test } from "node:test"
import { tableRole } from "./native-tables"

const label = { heads: 1, cells: 1 }
const head = { heads: 4, cells: 0 }
const body = { heads: 0, cells: 4 }

test("이름과 값이 나란한 표는 양식, 제목 줄이 있는 표는 목록이다", () => {
  assert.equal(tableRole([label, { heads: 3, cells: 3 }]), "form")
  assert.equal(tableRole([head, body, body]), "list")
  assert.equal(tableRole([head]), "list")
  // 구역 제목 줄이 섞인 양식
  assert.equal(tableRole([{ heads: 1, cells: 0 }, label, label]), "form")
  // 배치용 표
  assert.equal(tableRole([body, body]), undefined)
  assert.equal(tableRole([]), undefined)
})
