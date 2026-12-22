import { test } from "node:test"
import assert from "node:assert/strict"
import { loadErpLogs } from "./erp-grid"

for (const [code, location] of [["uniq", "order_shipment"], ["prod_no", "prod_product"], ["ol_shop_no", "online_product"]] as const) {
  test(location + " 선택한 행만 최신순으로 표시", async () => {
    const service = {
      getLog(name: string, params: unknown, done: Function) {
        assert.equal(name, location)
        assert.deepEqual(params, { location, number: 12, sol_no: 7 })
        done("success", [{ log_code: "12", wdate: "2026-01-01" }, { log_code: 13 }, { log_code: 12, wdate: "2026-01-02" }])
      },
    }
    assert.deepEqual((await loadErpLogs(service, code, 12, 7)).map(log => log.wdate), ["2026-01-02", "2026-01-01"])
  })
}

test("빈 로그와 조회 오류 구분", async () => {
  const service = (status: string) => ({ getLog(_: string, params: unknown, done: Function) { done(status, []) } })
  assert.deepEqual(await loadErpLogs(service("success"), "uniq", 1, undefined), [])
  await assert.rejects(loadErpLogs(service("error"), "uniq", 1, undefined))
  await assert.rejects(loadErpLogs(service("success"), "prod_no", undefined, undefined))
})
