import { test } from "node:test"
import assert from "node:assert/strict"
import type { ErpMenuEntry } from "@/bridge/erp-grid"
import { foldSections } from "./RowContextMenu"

const item = (text: string): ErpMenuEntry => ({ kind: "item", text, enabled: true, run: () => {} })

test("긴 메뉴는 제목 묶음을 하위 메뉴로 접는다", () => {
  const entries: ErpMenuEntry[] = [
    { kind: "label", text: "주문관리" }, ...Array.from({ length: 9 }, (_, i) => item(`주문${i}`)),
    { kind: "label", text: "고객관리" }, item("SMS 발송"), item("알림톡 발송"),
    { kind: "separator" },
    { kind: "sub", text: "상태 수동변경", children: [item("출고대기")] },
  ]
  const folded = foldSections(entries)
  assert.deepEqual(folded.map((e) => e.kind === "separator" ? "-" : `${e.kind}:${e.text}`),
    ["sub:주문관리", "sub:고객관리", "-", "sub:상태 수동변경"])
  assert.equal((folded[0] as { children: ErpMenuEntry[] }).children.length, 9)
})

test("짧은 메뉴는 그대로 둔다", () => {
  const entries: ErpMenuEntry[] = [{ kind: "label", text: "주문관리" }, item("주문복사"), item("주문삭제")]
  assert.equal(foldSections(entries), entries)
})
