import { test } from "node:test"
import assert from "node:assert/strict"
import { RecentViews } from "./recent-views"

test("최근 표는 용량과 만료 시간 안에서만 유지한다", () => {
  const views = new RecentViews<string>(2, 100)
  views.save("A", "orders", "1", 0)
  views.save("A", "stock", "2", 1)
  views.save("A", "orders", "3", 2)
  views.save("A", "products", "4", 3)
  assert.equal(views.get("A", "stock", 4), undefined)
  assert.equal(views.get("A", "orders", 101)?.value, "3")
  assert.equal(views.get("A", "orders", 102), undefined)
})

test("화면이 비거나 계정이 바뀌면 과거 표를 복원하지 않는다", () => {
  const views = new RecentViews<string>()
  views.save("A", "orders", "old")
  views.save("A", "orders", null)
  assert.equal(views.get("A", "orders"), undefined)
  views.save("A", "orders", "old")
  assert.equal(views.get("B", "orders"), undefined)
  assert.equal(views.get("A", "orders"), undefined)
  views.save("", "orders", "old")
  assert.equal(views.get("", "orders"), undefined)
})
