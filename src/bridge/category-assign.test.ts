/* 상품을 분류에 넣는 시험. 분류와 상품은 모두 지어낸 것이고 저장 요청은 보내지 않는다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { applyCategory, mastersFor } from "./category-assign"
import type { ErpGrid, ErpRow } from "./erp-grid"

function fixture(change: (scope: any) => void = () => {}) {
  const calls: string[] = []
  const original = () => []
  const methods: any = { selectedData: original }
  let top: any
  let resolve!: () => void, reject!: () => void
  const result = new Promise<void>((yes, no) => { resolve = yes; reject = no })
  result.catch(() => {})
  const scope: any = {
    mode: "setting", selectedLength: 0, olCateDatas: [null, null, null, null],
    olCateSearchList: [{ value: 1 }, { value: "1_2" }, { value: "1_2_3" }],
    olCateSearchSelect() {
      // 플토처럼 숫자로 넣으면 아무것도 바꾸지 않는다.
      if (typeof scope.olCateSearchValue !== "string") return
      scope.olCateDatas = scope.olCateSearchValue.split("_").map((n: string) => ({ ol_cate_no: Number(n) }))
    },
    apply() { calls.push("apply:" + scope.olCateDatas.map((c: any) => c.ol_cate_no).join(">")); resolve() },
  }
  const seen: string[] = []
  const quiet = (on: boolean) => { seen.push(on ? "hide" : "show") }
  const button = { click() {
    seen.push("open")
    scope.selectedLength = methods.selectedData("all").length
    change(scope)
    top = { key: { result, dismiss: () => { calls.push("dismiss"); reject() } }, value: { modalScope: scope } }
  } }
  const services = { get: (name: string) => name === "$uibModalStack" ? { getTop: () => top } : { $apply: (fn: () => void) => fn() } }
  return { seen, quiet, calls, methods, original, button, services, scope, resolve, reject }
}
const masters = [{ ol_shop_no: 1 }, { ol_shop_no: 2 }]

test("고른 폴더와 마스터상품으로 플토 창의 적용을 누른다", async () => {
  const f = fixture()
  assert.equal(await applyCategory(f.services, { ...f, masters, path: [1, 2, 3] }, f.quiet), true)
  assert.deepEqual(f.calls, ["apply:1>2>3"])
  assert.equal(f.methods.selectedData, f.original)
  // 열기 전에 숨기고 닫힌 뒤에 푼다.
  assert.deepEqual(f.seen, ["hide", "open", "show"])
})

test("맨 위 폴더도 글자로 넣어 고른다", async () => {
  const f = fixture()
  await applyCategory(f.services, { ...f, masters, path: [1] }, f.quiet)
  assert.deepEqual(f.calls, ["apply:1"])
})

test("상품 수나 폴더가 다르거나 없는 분류면 저장하지 않고 닫는다", async () => {
  for (const [path, change] of [
    [[1, 2], (s: any) => { s.selectedLength = 5 }],
    [[1, 2], (s: any) => { s.olCateSearchSelect = () => { s.olCateDatas = [{ ol_cate_no: 1 }] } }],
    [[1, 2], (s: any) => { s.mode = "release" }],
    [[9], () => {}],
  ] as [number[], (s: any) => void][]) {
    const f = fixture(change)
    await assert.rejects(applyCategory(f.services, { ...f, masters, path }, f.quiet))
    assert.deepEqual(f.calls, ["dismiss"])
    assert.equal(f.seen.at(-1), "show")
    assert.equal(f.methods.selectedData, f.original)
  }
})

test("플토가 저장하지 않고 창을 닫으면 false", async () => {
  const f = fixture()
  f.scope.apply = f.reject
  assert.equal(await applyCategory(f.services, { ...f, masters, path: [1] }, f.quiet), false)
})

test("넣을 대상은 고른 행 전부 또는 끈 행 하나이고, 하위 상품은 마스터상품 하나로 센다", () => {
  const row = (id: number, shop: string, isSelected = false) => ({ uid: shop + id, isSelected, entity: { sale_no: id, shop_cd: shop } }) as unknown as ErpRow
  const rows = [row(1, "Z000", true), row(1, "A", true), row(2, "Z000"), row(2, "B", true), row(3, "C"), row(4, "Z000")]
  const grid = { snapshot: () => ({ rows }) } as unknown as ErpGrid
  const ids = (r: ErpRow) => mastersFor(grid, r).map((e) => e.sale_no + e.shop_cd)
  assert.deepEqual(ids(rows[0]), ["1Z000", "2Z000"])
  assert.deepEqual(ids(rows[5]), ["4Z000"])
  assert.deepEqual(ids(rows[4]), [])
})
