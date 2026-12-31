/* 분류 고치기 시험. 플토 요청은 가짜로 받고 이름은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { sendChange, toCategories, type CategoryChange, type CategoryIo } from "./category-edit"

const raw = () => [
  { ol_cate_no: 1, pa_ol_cate_no: null, ol_cate_name: "소모품", order_seq: 1 },
  { ol_cate_no: 2, pa_ol_cate_no: 1, ol_cate_name: "용지", order_seq: 0 },
  { ol_cate_no: 3, pa_ol_cate_no: 2, ol_cate_name: "A4", order_seq: 0 },
  { ol_cate_no: 4, pa_ol_cate_no: null, ol_cate_name: "입력장치", order_seq: 0 },
]
async function sent(change: CategoryChange, reply: (name: string, params: { ol_cate_no?: number }) => unknown = (name) => name === "olCateAdd" ? { ol_cate_no: 9 } : "success") {
  const calls: [string, any][] = []
  const io: CategoryIo = { list: async () => raw(), call: async (name, params) => { calls.push([name, params]); return reply(name, params) } }
  let error = ""
  await sendChange(io, change).catch((e: Error) => { error = e.message })
  return { calls, error }
}

test("같은 상위 안에서는 플토가 정한 순서로 읽는다", () => {
  assert.deepEqual(toCategories(raw()).filter((c) => c.parent == null).map((c) => c.id), [4, 1])
})

test("새 분류는 상위와 단계, 맨 뒤 순서를 함께 보낸다", async () => {
  assert.deepEqual((await sent({ type: "add", parent: null, name: "행사" })).calls, [["olCateAdd", { pa: undefined, depth: 0, name: "행사", seq: 2 }]])
  assert.deepEqual((await sent({ type: "add", parent: 2, name: "A3" })).calls, [["olCateAdd", { pa: raw()[1], depth: 2, name: "A3", seq: 1 }]])
  const failed = await sent({ type: "add", parent: null, name: "행사" }, () => null)
  assert.equal(failed.error.includes("바꾸지 못했습니다"), true)
})

test("이름이 겹치거나 그사이 지워졌으면 보내지 않는다", async () => {
  for (const change of [
    { type: "add", parent: null, name: "소모품" }, { type: "add", parent: 99, name: "새 분류" },
    { type: "rename", id: 1, name: "입력장치" }, { type: "rename", id: 99, name: "새 이름" },
    { type: "sort", order: [1] }, { type: "sort", order: [1, 2] }, { type: "remove", id: 1, ids: [1, 2] },
  ] as CategoryChange[]) {
    const { calls, error } = await sent(change)
    assert.deepEqual(calls, [], JSON.stringify(change))
    assert.equal(!!error, true)
  }
})

test("이름과 순서는 플토 창과 같은 모양으로 보낸다", async () => {
  assert.deepEqual((await sent({ type: "rename", id: 2, name: "종이" })).calls, [["olCateNameEdit", { ...raw()[1], editName: "종이" }]])
  const [[name, params]] = (await sent({ type: "sort", order: [1, 4] })).calls as [[string, any]]
  assert.equal(name, "olCateSort")
  assert.deepEqual(params.olCateList.map((c: any) => [c.ol_cate_no, c.order_seq]), [[1, 0], [4, 1]])
})

test("하위부터 지우고 하나라도 실패하면 멈춘다", async () => {
  const ids = (calls: [string, any][]) => calls.map(([, p]) => p.ol_cate_no)
  assert.deepEqual(ids((await sent({ type: "remove", id: 1, ids: [1, 2, 3] })).calls), [3, 2, 1])
  const stopped = await sent({ type: "remove", id: 1, ids: [1, 2, 3] }, (_, p) => p.ol_cate_no === 2 ? "fail" : "success")
  assert.deepEqual(ids(stopped.calls), [3, 2])
  assert.equal(!!stopped.error, true)
})
