import { test } from "node:test"
import assert from "node:assert/strict"
import { holdMemo, shippedHolds } from "./hold-memo"
import type { ErpMemo } from "./erp-grid"
import type { LogMemo } from "./memo-log"

const memo = (no: number, content: string, status = "등록"): ErpMemo =>
  ({ no, writer: "1", status, content, author: "", created: "", modified: "" })

test("보류 사유와 내용이 같은 등록 메모 중 가장 최근 것을 고른다", () => {
  const memos = [memo(1, "재고부족  대기"), memo(3, "재고부족 대기", "완료"), memo(2, "재고부족\n대기"), memo(4, "다른 메모")]
  assert.equal(holdMemo(memos, " 재고부족 대기 ")?.no, 2)
  assert.equal(holdMemo(memos, "없는 사유"), undefined)
  assert.equal(holdMemo(memos, "  "), undefined)
})

test("주문이 발송된 상태인 보류 메모만 완료 대상이다", () => {
  const log = (id: string, uniq: string, status = "등록") => ({ id: "erp-" + id, uniq, status }) as LogMemo
  const logs = new Map([log("1", "11"), log("2", "22"), log("3", "33", "완료"), log("4", "44")].map(l => [l.id, l]))
  const statuses = new Map([["11", "배송중"], ["22", "출고보류"], ["33", "출고완료"], ["44", "출고완료"]])
  const holds = [{ memo: "1", target: "11" }, { memo: "2", target: "22" }, { memo: "3", target: "33" }, { memo: "4", target: "99" }, { memo: "5", target: "11" }]
  assert.deepEqual(shippedHolds(holds, logs, statuses).map(h => h.memo), ["1"])
})
