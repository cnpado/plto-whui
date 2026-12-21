import { test } from "node:test"
import assert from "node:assert/strict"
import { shipmentType } from "./shipment"

test("출고관리와 통합 출고는 출고 전 송장 작업으로 구분한다", () => {
  assert.equal(shipmentType("main.order_shipment_unstoring_list"), "unstoring")
  assert.equal(shipmentType("main.order_shipment_integrated_list"), "unstoring")
  assert.equal(shipmentType("main.order_shipment_delivery_list"), "delivery")
})
