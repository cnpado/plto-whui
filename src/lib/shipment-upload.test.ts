import { test } from "node:test"
import assert from "node:assert/strict"
import { bundles, labels } from "./shipment"
import { deliveryRows } from "./shipment-xlsx"
import { blockedIssue, uploadBlockers, withoutBundles } from "./shipment-upload"

test("송장이 있거나 상태가 맞지 않거나 조회되지 않는 묶음을 접수 전에 찾는다", () => {
  const order = (bundle:string, ord_status:string, invoice_no = "") => ({bundle,entity:{ord_status,invoice_no}})
  const orders = [order("a","출고대기"),order("b","출고대기","1"),order("c","출고보류"),order("d","신규주문"),order("e","출고대기"),order("e","취소완료")]
  assert.deepEqual(uploadBlockers(["a","b","c","d","e","f"],orders,"unstoring").map(b=>b.bundle),["b","c","d","e","f"])
  assert.deepEqual(uploadBlockers(["a"],[order("a","배송중")],"delivery"),[])
  assert.deepEqual(blockedIssue([{bundle:"a",reason:""}],1).choices.map(c=>c.skip),[["check:off"]])
})

test("합포장에서 뺀 묶음은 업로드 행에서 제외한다", () => {
  const order = {묶음번호:"1000000000000001",택배사:"CJ대한통운",수령자명:"가상",수령자휴대폰번호:"01000000000",
    주소:"서울 예시로 10 101호","상품명+옵션":"수첩",주문수량:"1",운송장번호:""}
  const groups = bundles([order,{...order,묶음번호:"1000000000000002"}])
  const [row] = labels([{상태:"출력확정",운송장번호:"000000000001",받는분:"가상",받는분전화번호:"01000000000",
    받는분주소:order.주소,상품명:"수첩",내품수량:"2"}],groups)
  row.approved = groups.map(g=>g.id)
  const skip = new Set(["bundle:"+groups[0].id])
  const plan = withoutBundles(groups,[row],[groups[0].id],skip)
  assert.deepEqual(deliveryRows([[plan.ids[0],row.tracking]],"CJ대한통운",{groups,rows:plan.rows}).map(r=>r[2]),[groups[1].id])
  assert.equal(withoutBundles(groups,[row],[groups[0].id],new Set(groups.map(g=>"bundle:"+g.id))).rows.length,0)
})
