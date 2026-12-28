import assert from "node:assert/strict"
import { test } from "node:test"
import { serviceStatus } from "./service-status"

test("문의·작업·SKU 상태도 시멘틱 컬러를 따른다", () => {
  const cases: [string, string, string][] = [
    ["inq_status", "신규문의", "warning"], ["inq_status", "답변작성완료", "warning"], ["inq_status", "답변전송완료", "success"],
    ["inq_status", "답변전송실패", "danger"], ["inq_status", "확인완료", "muted"],
    ["state_name", "대기", "warning"], ["state_name", " 진행중 ", "info"], ["state_name", "완료", "success"],
    ["state_name", "부분실패", "warning"], ["state_name", "실패", "danger"], ["state_name", "오류", "danger"],
    ["stock_status", "정상", "success"], ["stock_status", "재고 부족", "warning"], ["stock_status", "품절", "danger"],
    ["set_status", "사용불가", "muted"], ["stock_status", "판매불가", "danger"],
  ]
  for (const [column, label, tone] of cases) assert.equal(serviceStatus(column, label)?.tone, tone, label)
})

test("다른 열의 같은 글자와 모르는 상태에는 색을 두지 않는다", () => {
  assert.equal(serviceStatus("job_name", "완료"), null)
  assert.equal(serviceStatus("inq_status", "완료"), null)
  assert.equal(serviceStatus("state_name", "constructor"), null)
  assert.equal(serviceStatus("constructor", "name"), null)
})
