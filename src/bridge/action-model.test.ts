import { test } from "node:test"
import assert from "node:assert/strict"
import { buildActionModel, toolbarSource } from "./action-model"
import type { ErpGrid } from "./erp-grid"
import type { MenuEntry } from "@/lib/menu"
import type { ToolGroup } from "./erp-toolbar"

function setup() {
  const calls: string[] = []
  const button = (label: string, disabled = false): ToolGroup => ({
    label, disabled, items: null, el: { click() { calls.push(label) } } as HTMLElement,
  })
  return { button, calls }
}

const items = (entries: MenuEntry[]): Extract<MenuEntry, { kind: "item" }>[] =>
  entries.flatMap(e => e.kind === "item" ? [e] : e.kind === "sub" ? items(e.children) : [])

test("작업 순서와 원본 건수·비활성을 유지하며 선택 필수와 전체 처리 가능 항목을 구별한다", () => {
  const { button, calls } = setup()
  const header = [{ ...button("출고지시"), items: undefined, badge: "3" }]
  const tools = { left: [button("주문복사"), button("출고완료", true), button("출고 지시")], right: [button("SMS 발송")], bundle: null }
  const before = buildActionModel(header, tools, "주문", 0)
  assert.deepEqual(items(before.selection.entries).map(i => [i.text, i.enabled]), [
    ["출고지시", true], ["출고완료", false], ["주문복사", false], ["SMS 발송", true],
  ])
  assert.deepEqual(before.stage.map(b => b.badge), ["3"])
  assert.equal(before.stage[0].tooltip?.includes("전체"), true)
  assert.equal(items(before.selection.entries)[2].tooltip?.includes("행을 선택"), true)
  const selected = buildActionModel(header, tools, "주문", 2)
  assert.equal(items(selected.selection.entries)[0].badge, "3")
  assert.equal(items(selected.selection.entries)[1].enabled, false)
  const copy = items(selected.selection.entries)[2]
  assert.equal(copy.enabled, true)
  assert.equal("el" in copy, false)
  copy.run(new Event("select"))
  assert.deepEqual(calls, ["주문복사"])
})

test("상품전송 바로가기는 메뉴가 닫힌 뒤 같은 요소를 한 번만 누른다", () => {
  const { button, calls } = setup()
  const tools = { left: [button("상품전송")], right: [], bundle: null }
  assert.equal(buildActionModel([], tools, "상품", 0).selection.shortcut?.disabled, true)
  const { selection } = buildActionModel([], tools, "상품", 1)
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window")
  const later: (() => void)[] = []
  try {
    Object.defineProperty(globalThis, "window", { value: { setTimeout: (job: () => void) => later.push(job) }, configurable: true })
    selection.shortcut?.run()
    assert.deepEqual(calls, [])
    assert.equal(later.length, 1)
    later[0]()
    assert.deepEqual(calls, ["상품전송"])
    items(selection.entries)[0].run(new Event("select"))
    assert.deepEqual(calls, ["상품전송", "상품전송"])
  } finally {
    if (previous) Object.defineProperty(globalThis, "window", previous)
    else Reflect.deleteProperty(globalThis, "window")
  }
})

test("표 설정과 미등록 하위 작업도 해당 원본을 한 번씩만 누른다", () => {
  const { button, calls } = setup()
  const group = { ...button("기타"), items: [{ kind: "sub" as const, label: "원래 메뉴",
    items: [{ kind: "item" as const, ...button("처음 보는 항목") }] }] }
  const { remaining, columnSetting, sortTools } = buildActionModel([], {
    left: [group], right: [button("노출항목설정"), button("데이터 정렬")], bundle: null,
  }, "주문", 1)
  if (!("items" in remaining[0])) throw new Error("원본 하위 메뉴가 사라졌습니다.")
  items(remaining[0].items)[0].run(new Event("select"))
  columnSetting?.[0].run()
  sortTools?.[0].run()
  assert.deepEqual(calls, ["처음 보는 항목", "노출항목설정", "데이터 정렬"])
})

test("접힌 상세를 다시 여는 도구는 온라인·SKU 상품에서 메모와 로그 대상을 알린다", () => {
  for (const [view, label] of [
    ["main.online_product_list", "상품 메모·로그 다시 열기"],
    ["main.prod_product_list", "상품 메모·로그 다시 열기"],
    ["main.order_list", "주문 상세 열기"],
  ]) {
    const grid = { gridEl: { closest: () => ({ getAttribute: () => view }) } } as unknown as ErpGrid
    assert.equal(toolbarSource(grid, false).empty(0).openLabel, label)
  }
})
