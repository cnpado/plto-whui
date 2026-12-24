import assert from "node:assert/strict"
import { test } from "node:test"
import { addressSource, findAddresses, readAddressPage } from "./address-search"

const row = { zipNo: "00001", roadAddr: "가상시 예시로 1", jibunAddr: "가상시 예시동 1" }

test("주소 응답의 빈 결과와 잘못된 응답을 구분한다", () => {
  assert.deepEqual(readAddressPage({ results: { totalCount: 0, data: [], lastPage: 0 } }), { rows: [], total: 0, pages: 1 })
  assert.deepEqual(readAddressPage({ results: { totalCount: "12", data: [row, { zipNo: "" }], lastPage: 2 } }), { rows: [row], total: 12, pages: 2 })
  assert.throws(() => readAddressPage({}))
  assert.throws(() => readAddressPage({ results: { totalCount: 3 } }))
})

test("조회는 원본과 같은 주소 API로 보내고 선택과 닫기는 원본 창에 맡긴다", async () => {
  const globals = globalThis as unknown as Record<string, unknown>
  const previous = globals.window
  const calls: unknown[][] = []
  let state = "success"
  const scope = {
    $root: {}, $apply: (fn: () => void) => fn(),
    selectItem: (r: unknown) => calls.push(["pick", r]), close: () => calls.push(["close"]),
  }
  let current: unknown = scope
  globals.window = { angular: { element: () => ({ scope: () => current }) } }
  const services = { get: (name: string) => name === "$rootScope" ? scope : name === "settings" ? { pa20ApiUrl: "https://example.invalid" } : {
    sendUrl: (method: string, url: string, params: unknown, next: (state: string, data: unknown) => void) => {
      calls.push([method, url, params])
      next(state, { results: { totalCount: 1, data: [row], lastPage: 1 } })
    },
  } }
  try {
    const source = addressSource({} as Element, services)!
    assert.deepEqual((await source.search("예시로 1", 2)).rows, [row])
    source.pick(row)
    source.close()
    assert.deepEqual(calls, [
      ["GET", "https://example.invalid/app/common/address", { keyword: "예시로 1", currentPage: 2, countPerPage: 10 }],
      ["pick", row], ["close"],
    ])
    // 새 화면에서는 원본 창이 없어도 조회할 수 있다.
    current = undefined
    assert.equal((await findAddresses(services, "예시로 1", 1)).total, 1)
    state = "error"
    await assert.rejects(findAddresses(services, "예시로 1", 1), /실패/)
    current = {}
    assert.equal(addressSource({} as Element, services), null)
  } finally {
    globals.window = previous
  }
})
