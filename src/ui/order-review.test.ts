import { test } from "node:test"
import assert from "node:assert/strict"
import { orderReport } from "./order-review"

const saved = { uniq: "1", title: "주문1", status: "saved" } as const
const unknown = { uniq: "2", title: "주문2", status: "unverified", reason: "응답 누락" } as const
const held = { uniq: "3", title: "주문3", status: "held", reason: "다른 페이지" } as const

test("한 건 이상 전부 확인될 때만 결과 창을 생략한다", () => {
  assert.equal(orderReport([]).complete, false)
  assert.equal(orderReport([saved]).complete, true)
  assert.equal(orderReport([saved, unknown]).complete, false)
  assert.equal(orderReport([saved, held]).complete, false)
  assert.equal(orderReport([saved, { ...unknown, status: "mismatch", fields: [] }]).complete, false)
})

test("다시 확인한 주문은 같은 줄을 갱신하고 다른 주문의 결과를 지우지 않는다", () => {
  const checked = { ...saved, uniq: unknown.uniq, title: unknown.title }
  assert.deepEqual(orderReport([checked], [saved, unknown]), { outcomes: [saved, checked], complete: true })
  assert.deepEqual(orderReport([checked], [saved, unknown, held]), { outcomes: [saved, checked, held], complete: false })
})
