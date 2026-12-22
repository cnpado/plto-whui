import assert from "node:assert/strict"
import { test } from "node:test"
import { withAll } from "./StatusRow"

test("여럿을 고르는 상태에 전체가 없으면 만들고, 누르면 고른 상태만 끈다", () => {
  const clicked: string[] = []
  const option = (label: string, active: boolean) => ({ label, active, select: () => clicked.push(label) })
  const all = withAll([option("판매대기", true), option("판매중", false), option("반려", true)])[0]
  assert.deepEqual([all.label, all.active], ["전체", false])
  all.select()
  assert.deepEqual(clicked, ["판매대기", "반려"])
  assert.equal(withAll([option("판매중", false)])[0].active, true)
})

test("ERP에 전체가 있으면 그대로 쓰고, 고른 상태가 없을 때만 켠다", () => {
  const option = (label: string, active: boolean) => ({ label, active, select() {} })
  assert.deepEqual(withAll([option("전체", false), option("판매중", false)]).map((o) => o.active), [true, false])
  assert.deepEqual(withAll([option("전체", false), option("판매중", true)]).map((o) => o.active), [false, true])
})
