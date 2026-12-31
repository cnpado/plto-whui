import { test } from "node:test"
import assert from "node:assert/strict"
import type { ErpGrid, ErpMemo, ErpRow, MemoChange, MemoCode } from "./erp-grid"
import { activitySource } from "./grid-activity"

const row: ErpRow = { uid: "r", isSelected: false, entity: {
  uniq: 18, prod_no: 18, ol_shop_no: 18, sol_no: 3, shop_sale_name: "시험 상품", shop_ord_no: "A",
} }
const memo = { no: 7, writer: "3", content: "메모 원문", created: "2026-12-20", status: "등록", author: "작성자", modified: "" }

test("번호가 같은 주문·상품·SKU의 메모와 로그, 등록·변경은 같은 연결에서 각 대상을 보존한다", async () => {
  const calls: unknown[] = []
  let disabled = false
  const grid = {
    snapshot: () => ({ loading: false, rows: [row] }),
    templateButton: () => ({ disabled }),
    memoActions: () => ({ delete: false, edit: !disabled, toggle: !disabled }),
    async loadLogs(...args: unknown[]) {
      calls.push(["log", ...args])
      return [{ content: "본문", note: "사유", cd_type: "실패", wm_name: "시험" }]
    },
    async loadMemos(...args: unknown[]) {
      calls.push(["list", ...args])
      return [{ ...memo, no: 9, status: "완료" }, memo]
    },
    async addMemo(...args: unknown[]) { calls.push(["add", ...args]) },
    async changeMemo(code: MemoCode, number: unknown, original: ErpMemo, change: MemoChange, active: () => boolean) {
      calls.push(["edit", code, number, original === memo, change.type, active()])
    },
  } as unknown as ErpGrid
  const ids = new Set()
  for (const code of ["uniq", "ol_shop_no", "prod_no"] as const) {
    disabled = false
    const source = activitySource(grid, row, code)
    ids.add(source.id)
    assert.equal(source.prepare(), undefined)
    const list = await source.load()
    assert.deepEqual(list.map(m => [m.id, m.done]), [[7, false], [9, true]])
    assert.equal(list[0].text, "메모 원문")
    assert.equal(list[0].allow.edit, true)
    await source.add("새 메모")
    await list[0].change({ type: "edit", text: "변경" }, () => true)
    const [log] = await source.loadLogs()
    assert.equal(log.failed, true)
    assert.equal(log.text, "본문\n사유")
    assert.deepEqual(calls.splice(0), [
      ["list", 18, code], ["add", 18, "새 메모", code], ["edit", code, 18, true, "edit", true], ["log", code, 18, 3],
    ])
    disabled = true
    assert.equal(list[0].allow.edit, false)
    assert.equal(!!source.prepare(), code !== "uniq")
    assert.deepEqual(calls, [])
  }
  assert.equal(ids.size, 3)
})
