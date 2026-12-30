import { test } from "node:test"
import assert from "node:assert/strict"
import { actionsFor, changedStages, dispatchLimits, stageCounts, isDispatchOrder, prepare, validateAction, targets, verifyOrders, verifySend } from "./dispatch-job"

const row = { uniq:"10", bundle_no:"1234567890123456", shop_cd:"A077", ship_avail_yn:1, depot_no:1,
  ord_status:"신규주문", invoice_no:"123456789012", carr_no:4 }

test("출고 진행 중인 상태만 조회하고 전송 이후 주문과 클레임을 제외한다", () => {
  const orders = ["신규주문","주문보류","출고대기","출고보류","운송장출력","출고완료","배송중","배송완료","판매완료","구매결정","취소완료"]
  assert.deepEqual(orders.filter(ord_status=>isDispatchOrder({entity:{ord_status}})),orders.slice(0,6))
})
test("빈 대상이나 변경된 묶음, 일부 선택은 거절한다", () => {
  assert.throws(()=>targets([]))
  const job = targets([row])
  verifyOrders(job,[row])
  assert.throws(()=>verifyOrders(job,[row,{...row,uniq:"11"}]))
  assert.throws(()=>verifyOrders(job,[{...row,bundle_no:"2234567890123456"}]))
  assert.deepEqual(actionsFor([row,{...row,uniq:"11",ord_status:"출고대기"}]),[])
})
test("보류와 해제는 선택한 상태에 맞게 제공하고 다음 작업은 자동 선택하지 않는다",()=>{
  const actions = (...states:string[])=>actionsFor(states.map(ord_status=>({ord_status})))
  assert.deepEqual(actions(),[])
  assert.deepEqual(actions("신규주문"),["주문보류","출고지시"])
  assert.deepEqual(actions("주문보류"),["주문보류 해제"])
  assert.deepEqual(actions("출고대기"),["출고보류","엑셀 다운로드","송장 등록"])
  assert.deepEqual(actions("운송장출력"),["출고보류","출고완료"])
  assert.deepEqual(actions("출고대기","운송장출력"),["출고보류"])
  assert.deepEqual(actions("출고보류"),["출고보류 해제"])
  assert.deepEqual(actions("출고완료"),["운송장 전송"])
  const blocked = {...row,ship_avail_yn:0}
  validateAction([blocked],[blocked],"주문보류")
  assert.throws(()=>validateAction([blocked],[blocked],"출고지시"))
  assert.throws(()=>validateAction([row],[{...row,ord_status:"주문보류"}],"주문보류 해제"))
})
test("출고지시·전송 전 주문 조건과 전송 가능 번호를 확인한다", () => {
  prepare([row],"신규주문")
  assert.throws(()=>prepare([{...row,dispatch_suspicious:true}],"신규주문"))
  assert.throws(()=>prepare([{...row,ship_avail_yn:0}],"신규주문"))
  const ready = {...row,ord_status:"출고완료"}
  prepare([ready],"출고완료")
  assert.throws(()=>prepare([{...ready,invoice_send_time:"already"}],"출고완료"))
  verifySend(["10"],{sendable:["10"]})
  assert.throws(()=>verifySend(["10"],{sendable:["11"]}))
  assert.throws(()=>verifySend(["10"],{sendable:[],unsendable:["10"]}))
})

test("실행 직전 재조회에서 주문 상태·택배사·송장이 달라지면 작업을 중단한다",()=>{
  validateAction([row],[row],"주문보류")
  for(const change of [{ord_status:"주문보류"},{carr_no:7},{invoice_no:"999999999999"}]) {
    assert.throws(()=>validateAction([row],[{...row,...change}],"주문보류"),/다시 조회/)
  }
  assert.throws(()=>verifySend(["10","11"],{sendable:["10","10"]}))
  assert.throws(()=>verifySend(["10","11"],{sendable:["10","12"]}))
})

test("선택한 출고 주문 수를 머리말 순서로 집계하고 다른 상태는 처리 대상으로 넣지 않는다", () => {
  const rows = ["출고대기", "신규주문", "출고대기", "배송완료"].map(ord_status => ({ord_status}))
  assert.deepEqual(stageCounts(rows).filter(s => s.count), [
    { stage:"신규주문", count:1 }, { stage:"출고대기", count:2 },
  ])
  assert.equal(stageCounts([]).length, 6)
  assert(stageCounts([]).every(s => !s.count))
})

test("분류가 다른 묶음은 보류만 허용하고 전송을 시도한 주문은 다시 보내지 않는다", () => {
  const limits = dispatchLimits([row, { ...row, uniq:11, dispatch_mixed:true }], new Set(["11","12"]))
  assert.equal(limits.mixed, 1)
  assert.equal(limits.pending, 1)
  assert(!limits.blocks("주문보류"))
  assert(!limits.blocks("출고보류 해제"))
  assert(limits.blocks("출고지시"))
  assert(limits.blocks("송장 등록"))
  const submitted = dispatchLimits([row], new Set(["10"]))
  assert(submitted.blocks("운송장 전송"))
  assert(!submitted.blocks("출고완료"))
  assert(!dispatchLimits([row], new Set(["11"])).blocks("운송장 전송"))
})

test("상태 갱신 뒤 정렬이 바뀌어도 선택한 주문의 상태가 달라진 건만 센다", () => {
  const before = [row, { ...row, uniq:"11", ord_status:"출고대기" }]
  assert.equal(changedStages(before, [{entity:before[1]}, {entity:row}]), 0)
  assert.equal(changedStages(before, [{entity:{...before[1], ord_status:"출고보류"}}, {entity:row}]), 1)
})
