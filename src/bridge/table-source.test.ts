import assert from "node:assert/strict"
import { test } from "node:test"
import { GRIDS, LISTS } from "@/content/table-connections"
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
