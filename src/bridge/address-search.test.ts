import assert from "node:assert/strict"
import { test } from "node:test"
import { findAddresses, readAddressPage } from "./address-search"

const row = { zipNo: "00001", roadAddr: "가상시 예시로 1", jibunAddr: "가상시 예시동 1" }

test("주소 응답의 빈 결과와 잘못된 응답을 구분한다", () => {
  assert.deepEqual(readAddressPage({ results: { totalCount: 0, data: [], lastPage: 0 } }), { rows: [], total: 0, pages: 1 })
  assert.deepEqual(readAddressPage({ results: { totalCount: "12", data: [row, { zipNo: "" }], lastPage: 2 } }), { rows: [row], total: 12, pages: 2 })
  assert.throws(() => readAddressPage({}))
  assert.throws(() => readAddressPage({ results: { totalCount: 3 } }))
})

test("조회는 원본과 같은 주소 API로 보내고 통신 실패를 결과 없음과 구분한다", async () => {
  const calls: unknown[][] = []
  let state = "success"
  const services = { get: (name: string) => ({
    $rootScope: { $apply: (fn: () => void) => fn() },
    settings: { pa20ApiUrl: "https://example.invalid" },
    commonSVC: { sendUrl: (method: string, url: string, params: unknown, next: (state: string, data: unknown) => void) => {
      calls.push([method, url, params])
      next(state, { results: { totalCount: 1, data: [row], lastPage: 1 } })
    } },
  })[name] }
  assert.deepEqual((await findAddresses(services, "예시로 1", 2)).rows, [row])
  assert.deepEqual(calls, [["GET", "https://example.invalid/app/common/address", { keyword: "예시로 1", currentPage: 2, countPerPage: 10 }]])
  state = "error"
  await assert.rejects(findAddresses(services, "예시로 1", 1), /실패/)
})
