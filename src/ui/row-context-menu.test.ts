import { test } from "node:test"
import assert from "node:assert/strict"
import type { MenuEntry } from "@/lib/menu"
import { foldSections, rowMenuShortcut, withoutDuplicates } from "./RowContextMenu"
import { buildActionModel } from "@/bridge/action-model"

test("우클릭 Q는 상품전송, E는 상세 보기, V는 상품 페이지 열기이며 조합키와 입력 중에는 동작하지 않는다", () => {
  const q = { key: "ㅂ", code: "KeyQ", altKey: false, metaKey: false, ctrlKey: false, shiftKey: false, isComposing: false }
  assert.equal(rowMenuShortcut(q), "send")
  assert.equal(rowMenuShortcut({ ...q, code: "", key: "q" }), "send")
  assert.equal(rowMenuShortcut({ ...q, code: "KeyE", key: "ㄷ" }), "detail")
  assert.equal(rowMenuShortcut({ ...q, code: "KeyV", key: "ㅍ" }), "shop")
  assert.equal(rowMenuShortcut({ ...q, code: "KeyV", ctrlKey: true }), undefined)
  assert.equal(rowMenuShortcut({ ...q, ctrlKey: true }), undefined)
  assert.equal(rowMenuShortcut({ ...q, isComposing: true }), undefined)
})

test("상품전송 바로가기는 상품 화면의 원래 전송 요소와 비활성 상태를 사용한다", () => {
  const button = { label: "상품 전송", disabled: true, el: {} as HTMLElement }
  const toolbar = { left: [], right: [], bundle: null }
  const action = buildActionModel([button], toolbar, "상품", 1).selection.shortcut
  assert.equal(action?.label, button.label)
  assert.equal(action?.disabled, true)
  assert.equal(buildActionModel([button], toolbar, "주문", 1).selection.shortcut, undefined)
  assert.equal(buildActionModel([], toolbar, "상품", 1).selection.shortcut, undefined)
})

const item = (text: string): MenuEntry => ({ kind: "item", text, enabled: true, run: () => {} })

test("긴 메뉴는 제목 묶음을 하위 메뉴로 접는다", () => {
  const entries: MenuEntry[] = [
    { kind: "label", text: "주문관리" }, ...Array.from({ length: 9 }, (_, i) => item(`주문${i}`)),
    { kind: "label", text: "고객관리" }, item("SMS 발송"), item("알림톡 발송"),
    { kind: "separator" },
    { kind: "sub", text: "상태 수동변경", children: [item("출고대기")] },
  ]
  const folded = foldSections(entries)
  assert.deepEqual(folded.map((e) => e.kind === "separator" ? "-" : `${e.kind}:${e.text}`),
    ["sub:주문관리", "sub:고객관리", "-", "sub:상태 수동변경"])
  assert.equal((folded[0] as { children: MenuEntry[] }).children.length, 9)
})

test("짧은 메뉴는 그대로 둔다", () => {
  const entries: MenuEntry[] = [{ kind: "label", text: "주문관리" }, item("주문복사"), item("주문삭제")]
  assert.equal(foldSections(entries), entries)
})

test("처리 묶음과 겹치는 ERP 항목을 빼고 빈 제목을 정리한다", () => {
  const entries: MenuEntry[] = [
    { kind: "label", text: "주문관리" },
    item("주문복사"),
    { kind: "separator" },
    { kind: "label", text: "고객관리" },
    item("SMS 발송"),
    { kind: "separator" },
    { kind: "sub", text: "상태 수동변경", children: [item("출고대기")] },
  ]
  const out = withoutDuplicates(entries, new Set(["주문복사", "SMS발송"]))
  assert.deepEqual(out.map((e) => e.kind + ":" + ("text" in e ? e.text : "")), ["sub:상태 수동변경"])
})
