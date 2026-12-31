import assert from "node:assert/strict"
import { test } from "node:test"
import { GRIDS, LISTS } from "./table-connections"
import { embeddedList, embeddedSupport } from "./embedded-table"
import type { ErpGrid } from "./erp-grid"
import { buttonsWidth, drawable } from "./table-source"
import type { TNode } from "./template"

test("버튼, 배지, 이미지만 든 셀은 공용 표로 옮긴다", () => {
  for (const html of [
    "글자", "",
    `<button class="btn" ng-click="grid.appScope.showDetail('1')" ng-disabled="false">상세</button>`,
    `<a ng-click="grid.appScope.open(1)">3</a>`,
    `<span uib-tooltip="몰(계정)"><img src="/logo.png" style="width: 50px;"> 별칭</span>`,
    `<img src='/a.png' width='25'><span ng-bind="row.entity.prod_name"></span>`,
    `1<i class="picon-link2" ng-click="grid.appScope.view('1')"></i>`,
  ]) assert.equal(drawable(html), true, html)
})

test("옮기면 기능이나 뜻을 잃는 셀은 원본 표를 쓴다", () => {
  for (const html of [
    `<input ng-model="row.entity.cnt">`, `<select></select>`, `<pa-ui-switch ng-model="row.entity.use_yn"></pa-ui-switch>`,
    `<div ng-if="row.entity.a">가</div>`, `<span style="background-color: #f00;"></span>`, `<a href=#><span id=1>SKU</span></a>`,
  ]) assert.equal(drawable(html), false, html)
})

test("버튼 수와 글자에 맞춰 칸 폭을 잡는다", () => {
  const button = (v: string): TNode => ({ t: "el", tag: "button", classes: [], attrs: {}, children: [{ t: "text", v }] })
  assert.equal(buttonsWidth([{ t: "text", v: "글자" }]), 0)
  assert.equal(buttonsWidth([{ t: "el", tag: "div", classes: [], attrs: {}, children: [button("상세"), button("삭제")] }]), 96)
})

test("연결 목록에 같은 원본을 두 번 적지 않는다", () => {
  assert.equal(new Set(GRIDS.map(g => g.id)).size, GRIDS.length)
  assert.equal(new Set(LISTS.map(l => l.match + l.heads.join())).size, LISTS.length)
  assert.equal(LISTS.every(l => l.heads.length > 0), true)
})

test("원본 표는 열이 준비된 뒤 같은 ID의 구별 열과 원본 입력 조건을 확인한다", () => {
  const link = { id: "test", label: "예시", column: "title" }
  const support = (keys: string[], template = "") =>
    embeddedSupport({ columnKeys: () => keys, embeddedTemplates: () => [template] } as unknown as ErpGrid, link)
  assert.equal(support(["selectionRowHeaderCol"]), "waiting")
  assert.equal(support(["another"]), "native")
  assert.equal(support(["title"], "<input>"), "native")
  assert.equal(support(["title"]), "connected")
})

test("원본 목록의 표시와 버튼을 열 순서대로 넘기고 원래 대상을 한 번만 누른다", () => {
  let calls = 0
  const { rows, columns } = embeddedList({
    columns: [{ title: "수량", width: "20%" }, { title: "동작" }],
    rows: [{ marked: true, cells: [[{ kind: "text", text: "1000", tone: null }],
      [{ kind: "button", text: "열기", pressed: true, disabled: false, click: () => { calls++ } }]] }],
  }, { label: "예시", match: "", heads: ["수량"], kinds: { 수량: "number" } })
  assert.equal(columns[0].width, "20%")
  assert.equal(columns[0].align, "right")
  assert.equal(rows[0].selected, true)
  assert.deepEqual(rows[0].cells[0], { kind: "number", value: "1000" })
  const cell = rows[0].cells[1]
  if (cell.kind !== "actions") throw new Error("실행 버튼이 없습니다.")
  assert.equal(cell.actions[0].pressed, true)
  cell.actions[0].onClick()
  assert.equal(calls, 1)
})
