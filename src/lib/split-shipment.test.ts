import { test } from "node:test"
import assert from "node:assert/strict"
import { assessRounds } from "./logen"
import { shipmentPlan, memoTargets, verified, splitNote } from "./split-shipment"

const bundle="1234567890123456"
const g={id:bundle,name:"테스트",address:"서울 강남구 예시로 5",phone:"01012345678",product:"상품",locked:false}
const rows=["3","1","2"].map(sequence=>({...g,sequence,tracking:"1234567890"+sequence,problem:""}))
const ids=rows.map(()=>bundle)
const orders=[{bundle,id:"100",entity:{}}]

test("로젠 한 주문의 세 박스가 다른 순서로 들어와도 대표 한 개만 접수하고 나머지는 주문 메모에 넣는다",()=>{
  const round={number:"1",file:"a.xlsx",time:"12:30:00",rows}
  const order={name:"a.xlsx",groups:[g],created:Date.parse("2026-12-18T12:00:00+09:00")}
  const {chosen}=assessRounds(order,[round],order.created+3600000)
  assert.deepEqual(chosen?.ids,ids)
  const plan=shipmentPlan("로젠택배",rows,ids,{})
  assert.deepEqual(plan.pairs,[[bundle,"12345678901"]])
  const [job]=memoTargets(plan.splits,orders)
  assert.equal(job.uniq,"100")
  assert.equal(splitNote(job),"[로젠택배 분할 포장] 대표 송장 12345678901 / 추가 송장 12345678902, 12345678903")
  assert(!verified(job,orders))
  const row={...orders[0],entity:{carr_no:7,invoice_no:"123-4567-8901"}}
  assert(verified(job,[row]))
  assert(!verified(job,[{...row,id:"101"}]))
  assert(!verified(job,[{...row,entity:{carr_no:4,invoice_no:job.primary}}]))
  assert(!verified(job,[{...row,entity:{carr_no:7,invoice_no:"12345678902"}}]))
  assert.throws(()=>memoTargets(plan.splits,[row]))
  assert.throws(()=>memoTargets(plan.splits,[...orders,{...orders[0],id:"101"}]))
})
test("대표 변경과 연결 해제를 반영하고 중복 번호와 CJ 다중 연결은 거부한다",()=>{
  const preferred={[bundle]:rows[0].tracking}
  const plan=shipmentPlan("로젠택배",rows,ids,preferred)
  assert.deepEqual(plan.pairs,[[bundle,rows[0].tracking]])
  assert.deepEqual(plan.splits[0].extras,["12345678901","12345678902"])
  assert.deepEqual(shipmentPlan("로젠택배",rows,["",bundle,""],preferred).splits,[])
  assert.throws(()=>shipmentPlan("로젠택배",[rows[0],rows[0]],ids.slice(0,2),{}))
  assert.throws(()=>shipmentPlan("CJ대한통운",rows.map(r=>({...r,tracking:r.tracking+"0"})),ids,{}))
})
