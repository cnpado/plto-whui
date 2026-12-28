import { test } from "node:test"
import assert from "node:assert/strict"
import { retryDelay, screenChanges } from "./screen-changes"
import { captureTable } from "./table-preview"

test("연결된 원본 표 안쪽 변화는 건너뛰고 새 탭·표 교체·작업 창은 즉시 처리한다", () => {
  class NodeStub {
    constructor(public selector = "", public parent = "") {}
    closest(s: string) { return this.parent && s.includes(this.parent) ? this : null }
    matches(s: string) { return !!this.selector && s.includes(this.selector) }
    querySelector() { return null }
  }
  const change = (parent: string, added = "", attributeName = "") => ({
    target: new NodeStub("", parent), addedNodes: added ? [new NodeStub(added)] : [], removedNodes: [], attributeName,
  }) as unknown as MutationRecord
  const previous = globalThis.Element
  Object.assign(globalThis, { Element: NodeStub })
  try {
    const rows = change('[data-whui-grid="hidden"] > .ui-grid', ".ui-grid-row")
    assert.equal(screenChanges([rows]), null)
    assert.deepEqual(screenChanges([rows, change("", ".ui-grid")]), { attach: true, syncTables: false })
    assert.deepEqual(screenChanges([change("", ".ui-grid-header-cell")]), { attach: true, syncTables: false })
    assert.deepEqual(screenChanges([change("", "", "ui-view")]), { attach: true, syncTables: false })
    assert.deepEqual(screenChanges([change("", "left-content"), change("", ".modal")]), { attach: true, syncTables: true })
    assert.deepEqual(screenChanges([change(".modal", "tr")]), { attach: false, syncTables: true })
    assert.deepEqual(screenChanges([change("", "", "class")]), { attach: false, syncTables: false })
    const tab = { ...change("", "", "class"), target: new NodeStub('[ui-view^="main."]') } as unknown as MutationRecord
    assert.deepEqual(screenChanges([tab]), { attach: true, syncTables: false })
  } finally {
    if (previous) globalThis.Element = previous
    else Reflect.deleteProperty(globalThis, "Element")
  }
})

test("플토 도움말이 뜨고 사라지는 변화는 화면 검사를 일으키지 않는다", () => {
  class NodeStub {
    constructor(public selector = "", public parent = "") {}
    closest(s: string) { return this.parent && s.includes(this.parent) ? this : null }
    matches(s: string) { return !!this.selector && s.includes(this.selector) }
    querySelector() { return null }
  }
  const record = (parent: string, addedNodes: NodeStub[] = [], removedNodes: NodeStub[] = []) =>
    ({ target: new NodeStub("", parent), addedNodes, removedNodes, attributeName: null }) as unknown as MutationRecord
  const previous = globalThis.Element
  Object.assign(globalThis, { Element: NodeStub })
  try {
    const hint = new NodeStub(".tooltip")
    assert.equal(screenChanges([record("", [hint]), record(".tooltip"), record("", [], [hint])]), null)
    assert.deepEqual(screenChanges([record("", [hint, new NodeStub(".modal")])]), { attach: false, syncTables: true })
    assert.deepEqual(screenChanges([record("", [], [new NodeStub(".modal")])]), { attach: false, syncTables: false })
  } finally {
    if (previous) globalThis.Element = previous
    else Reflect.deleteProperty(globalThis, "Element")
  }
})

test("DOM이 변하지 않을 때 준비 확인은 첫 30ms부터 시작해 최대 600ms 간격으로 늦춘다", () => {
  assert.deepEqual([0,1,2,3,4,5,1000].map(retryDelay), [30,60,120,240,480,600,600])
})

test("화면 전환 미리보기는 가로로 밀어도 빈 칸 뒤의 열을 머리칸 번호에 맞춰 읽는다", () => {
  const headers = [0,-300,-200,-100,100].map((left, i) => ({
    textContent: String(i), getBoundingClientRect: () => ({ left, right: left + 100 }),
  }))
  const row = {
    hasAttribute: () => true, querySelector: () => ({}), getBoundingClientRect: () => ({ top: 40, bottom: 80 }),
    cells: ["1", null, "5"].map(index => ({ getAttribute: () => index, textContent: "값" + index })),
  }
  const grid = {
    dataset: { loading: "false" }, querySelector: () => null,
    getBoundingClientRect: () => ({ left: 0, width: 200, top: 0, bottom: 100 }),
    querySelectorAll: (sel: string) => sel === "thead th" ? headers : [row],
  } as unknown as HTMLElement
  assert.deepEqual(captureTable(grid)?.rows, [["값1", "값5"]])
  row.cells.pop()
  assert.equal(captureTable(grid), null)
})
