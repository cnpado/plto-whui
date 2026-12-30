import assert from "node:assert/strict"
import { test } from "node:test"
import { refreshList, type Snapshot } from "./refresh"

test("최초 실패와 이전 결과가 빈 목록인 갱신 실패를 구분하고 다시 조회한다", async () => {
  const seen: Snapshot<number[]>[] = []
  const list = refreshList<number[]>(snapshot => seen.push(snapshot))
  const failed = async () => { throw new Error() }
  await list.read(failed, "실패")
  assert.deepEqual(seen.at(-1), { data: null, error: "실패", reading: false })
  for (const data of [[], [1, 2]]) {
    await list.read(async () => data, "실패")
    assert.deepEqual(seen.at(-1), { data, error: "", reading: false })
    await list.read(failed, "실패")
    assert.deepEqual(seen.at(-1), { data, error: "실패", reading: false })
  }
})

test("자동 조회는 겹치지 않고 저장 이전에 시작한 조회와 취소한 조회는 늦게 끝나도 버린다", async () => {
  const seen: Snapshot<string>[] = []
  const list = refreshList<string>(snapshot => seen.push(snapshot))
  let finish!: (value: string) => void
  let queries = 0
  const slow = () => new Promise<string>(resolve => { queries++; finish = resolve })
  const first = list.read(slow, "실패")
  await list.read(async () => { queries++; return "자동" }, "실패", true)
  assert.equal(queries, 1)
  await list.read(async () => "저장 후", "실패")
  finish("이전")
  await first
  const old = list.read(slow, "실패")
  list.cancel()
  finish("취소")
  await old
  assert.deepEqual(seen.at(-1), { data: "저장 후", error: "", reading: false })
})
