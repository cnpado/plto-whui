/* 상품의 머리말/꼬리말 템플릿 조회·고르기·저장 시험. 템플릿과 상품은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { templateSource } from "./detail-template"

const row = (no: number, name = `템플릿 ${no}`, extra = {}) => ({
  addcontent_no: no, addcontent_name: name, addcontent_type: "기타", addcontent_target: "상세설명",
  header_content: `<p>머리 ${no}</p>`, footer_content: "", apply_cnt: no, aply_yn: 1, ...extra,
})
function fixture(rows = [row(2), row(1)]) {
  const watchers: { get: () => unknown; run: () => void; last: unknown }[] = []
  const digest = () => watchers.forEach((w) => { const v = w.get(); if (v !== w.last) { w.last = v; w.run() } })
  const scope: any = {
    data: { ol_shop_no: 7, addcontent_no: 1, addcontent_name: "[기타]템플릿 1", shop_sale_name_addcontent_no: 9 },
    $watch: (get: () => unknown, run: () => void) => watchers.push({ get, run, last: get() }),
    $apply: (fn: () => void) => { fn(); digest() },
  }
  const sent: { op: string; data: any }[] = []
  const lists: any[] = []
  const state = { rows, old: { ol_shop_no: "7", addcontent_no: 1, addcontent_name: "[기타]템플릿 1" } as any, fail: null as any, add: true, listFails: false }
  const save = (op: string) => async (data: any) => {
    sent.push({ op, data })
    if (state.fail) throw state.fail
    if (op === "add" && state.add) state.rows = [row(50, data.name, { header_content: data.headerContent }), ...state.rows]
    return { status: 200 }
  }
  const services: Record<string, any> = {
    settings: { pa20ApiUrl: "https://api.test" },
    commonSVC: { sendUrl: async (method: string, url: string, data: any) => {
      lists.push({ method, url, data })
      if (state.listFails) throw { status: 500 }
      return { data: { rows: state.rows.slice(data.start, data.start + data.length), recordsTotal: state.rows.length } }
    } },
    onlineProductModel: { getOld: () => state.old, addcontentDetail: async ({ no }: any) => ({ data: state.rows.find((r) => r.addcontent_no === no) ?? {} }),
      addcontentAdd: save("add"), addcontentEdit: save("edit") },
  }
  const source = templateSource(scope, { get: (name: string) => services[name] })
  return { scope, digest, state, sent, lists, source }
}
const settle = () => new Promise((r) => setTimeout(r, 5))
async function opened(rows?: any[]) {
  const f = fixture(rows)
  f.source.subscribe(() => {})
  await settle()
  return f
}

test("처음 볼 때만 상세설명 템플릿을 끝까지 불러온다", async () => {
  const f = fixture([...Array.from({ length: 250 }, (_, i) => row(i + 1)), row(900, "상품명용", { addcontent_target: "상품명" })])
  assert.equal(f.lists.length, 0)
  f.source.subscribe(() => {})
  f.source.subscribe(() => {})
  await settle()
  assert.equal(f.lists.length, 2)
  assert.equal(f.lists[0].method, "POST")
  assert.equal(f.lists[0].data.addcontentTarget, "상세설명")
  assert.equal(f.source.view().status, "ready")
  assert.equal(f.source.view().list.length, 250)
  assert.deepEqual(f.source.view().list[0], { no: 1, name: "템플릿 1", type: "기타", header: "<p>머리 1</p>", footer: "", applied: 1 })
})

test("불러오지 못하면 알리고 다시 불러온다", async () => {
  const f = fixture()
  f.state.listFails = true
  f.source.subscribe(() => {})
  await settle()
  assert.equal(f.source.view().status, "error")
  f.state.listFails = false
  f.source.reload()
  await settle()
  assert.equal(f.source.view().status, "ready")
})

test("고르기는 상세설명 템플릿 값만 바꾸고 저장된 값은 그대로 둔다", async () => {
  const f = await opened()
  assert.deepEqual([f.source.view().chosen, f.source.view().saved], [1, 1])
  f.source.choose(2)
  assert.deepEqual([f.scope.data.addcontent_no, f.scope.data.addcontent_name], [2, "[기타]템플릿 2"])
  assert.deepEqual([f.source.view().chosen, f.source.view().saved], [2, 1])
  f.source.choose(null)
  assert.deepEqual([f.scope.data.addcontent_no, f.scope.data.addcontent_name], [null, ""])
  assert.equal(f.scope.data.shop_sale_name_addcontent_no, 9)
  f.source.choose(1)
  assert.deepEqual([f.source.view().chosen, f.source.view().saved], [1, 1])
  assert.equal(f.sent.length, 0)
})

test("플토가 값을 바꾸면 따라가고, 앞서 연 상품의 저장 값은 쓰지 않는다", async () => {
  const f = await opened()
  let calls = 0
  f.source.subscribe(() => { calls++ })
  f.scope.data.addcontent_no = null
  f.digest()
  assert.equal(calls, 1)
  assert.equal(f.source.view().chosen, null)
  f.state.old = { ol_shop_no: 8, addcontent_no: 2 }
  f.digest()
  assert.equal(f.source.view().saved, null)
})

test("고친 템플릿은 쓰는 상품에 적용하고 쇼핑몰로 전송하지 않는다", async () => {
  const f = await opened()
  const base = await f.source.read(1)
  assert.equal(await f.source.save(1, { ...base, footer: "<p>꼬리</p>" }, base), 1)
  assert.deepEqual(f.sent, [{ op: "edit", data: { target: "상세설명", type: "기타", name: "템플릿 1", headerContent: "<p>머리 1</p>", footerContent: "<p>꼬리</p>", editYn: false, no: 1, applyYn: 1, applyTargetType: 1 } }])
  assert.equal(f.source.view().list.find((t) => t.no === 1)!.footer, "<p>꼬리</p>")
  f.state.rows = [row(2), row(1)]
  await f.source.save(1, { ...base, name: "새 이름" }, base)
  assert.equal(f.sent[1].data.applyTargetType, undefined)
})

test("편집하는 동안 다른 곳에서 고친 템플릿은 덮어쓰지 않는다", async () => {
  const f = await opened()
  const base = await f.source.read(1)
  f.state.rows = [row(1, "템플릿 1", { header_content: "<p>다른 직원</p>" })]
  await assert.rejects(f.source.save(1, { ...base, name: "x" }, base), /다른 곳에서/)
  f.state.rows = []
  await assert.rejects(f.source.save(1, base, base), /다시 확인하지 못했습니다/)
  assert.equal(f.sent.length, 0)
})

test("새 템플릿은 저장한 뒤 목록에서 번호를 찾는다", async () => {
  const f = await opened()
  // 다른 직원이 먼저 만든 같은 이름의 템플릿은 새 번호로 보지 않는다.
  f.state.rows = [row(60, "겨울"), ...f.state.rows]
  const draft = { name: "겨울", type: "기타", header: "<p>눈</p>", footer: "" }
  assert.equal(await f.source.save(null, draft, null), 50)
  assert.equal(f.sent[0].op, "add")
  assert.equal("no" in f.sent[0].data, false)
  f.source.choose(50)
  assert.equal(f.scope.data.addcontent_name, "[기타]겨울")
  f.state.add = false
  await assert.rejects(f.source.save(null, { ...draft, name: "봄" }, null), /번호를 확인하지 못했습니다/)
})

test("저장이 거절되거나 응답이 없으면 할 일을 알린다", async () => {
  const f = await opened()
  const base = await f.source.read(1)
  const next = { ...base, footer: "x" }
  f.state.fail = { status: 500, data: { error: "addWorkFailed" } }
  await assert.rejects(f.source.save(1, next, base), /쓰고 있는 상품에는 적용하지 못했습니다/)
  f.state.fail = { status: 400, data: {} }
  await assert.rejects(f.source.save(1, next, base), /저장하지 못했습니다/)
  f.state.fail = { status: -1 }
  await assert.rejects(f.source.save(1, next, base), /확인하지 못했습니다/)
})
