import { test } from "node:test"
import assert from "node:assert/strict"
import { reflectedCount, shipmentType, waitForReceipt } from "./shipment"

test("출고관리와 통합 출고는 출고 전 송장 작업으로 구분한다", () => {
  assert.equal(shipmentType("main.order_shipment_unstoring_list"), "unstoring")
  assert.equal(shipmentType("main.order_shipment_integrated_list"), "unstoring")
  assert.equal(shipmentType("main.order_shipment_delivery_list"), "delivery")
})

test("엑셀 작업 응답이 오지 않아도 대기를 끝내고 늦은 응답에 재접수하지 않는다",async()=>{
  let calls=0
  let finish!:()=>void
  const response=new Promise<void>(resolve=>{finish=resolve})
  const accepted=await waitForReceipt(()=>{calls++;return response},5)
  assert.equal(accepted,false)
  finish()
  await response
  assert.equal(calls,1)
})

test("플토 접수 성공과 응답 유실·오류를 구분한다",async()=>{
  assert.equal(await waitForReceipt(async()=>undefined),true)
  assert.equal(await waitForReceipt(async()=>"error"),false)
  assert.equal(await waitForReceipt(async()=>{throw Error()}),false)
  assert.equal(await waitForReceipt(()=>{throw Error()}),false)
})

test("같은 CJ 송장이라도 각 묶음의 모든 조회 행이 일치해야 반영 건수에 포함한다",()=>{
  const expected=new Map([["a","012345678912"],["b","012345678912"]])
  const a={bundle:"a",entity:{carr_no:4,invoice_no:"0123-4567-8912"}}
  const b={...a,bundle:"b"}
  assert.equal(reflectedCount(expected,"CJ대한통운",[]),0)
  assert.equal(reflectedCount(expected,"CJ대한통운",[a,a]),1)
  assert.equal(reflectedCount(expected,"CJ대한통운",[a,b]),2)
  for (const change of [{invoice_no:""},{invoice_no:"012345678911"},{carr_no:7}])
    assert.equal(reflectedCount(expected,"CJ대한통운",[a,b,{...b,entity:{...b.entity,...change}}]),1)
})
