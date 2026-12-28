import { test } from "node:test"
import assert from "node:assert/strict"
import { bundles, differences, goodsDifferences, labels, logenRounds, match } from "./shipment"
import { ShipmentIssue } from "./shipment-issue"
import { memoTargets } from "./split-shipment"

const order = {
  묶음번호:"1234567890123456", 택배사:"CJ대한통운", 수령자명:"홍길동", 수령자휴대폰번호:"010-1234-4567",
  주소:"서울 강남구 예시로 1-2", "상품명+옵션":"상품", 운송장번호:"",
}
const other = {...order, 묶음번호:"1234567890123457"}
const result = {
  상태:"출력확정", 운송장번호:"012345678912", 받는분:"홍길동", 받는분전화번호:"01012344567",
  받는분주소:order.주소, 상품명:"상품",
}

function issue(action:()=>unknown) {
  try { action() } catch (e) { assert(e instanceof ShipmentIssue); return e }
  assert.fail("문제를 감지하지 못했습니다.")
}

test("뺀 묶음은 잠가 두어 같은 수령인의 남은 묶음에 송장이 자동 연결되지 않는다", () => {
  for (const bad of [{...other,택배사:"로젠택배"}, other]) {
    const rows = bad === other ? [order, other, {...other,주소:"다른 주소 1"}] : [order, bad]
    const found = issue(()=>bundles(rows))
    const groups = bundles(rows,"CJ대한통운",new Set(found.choices[0].skip))
    assert.deepEqual(groups.map(g=>[g.id,!!g.excluded,g.locked]),[[order.묶음번호,false,false],[other.묶음번호,true,true]])
    assert.deepEqual(match(groups,labels([result])),[""])
  }
  assert.throws(()=>bundles([{...order,택배사:""}]),/묶음번호를 확인/)
})

test("중복 운송장번호를 빼면 그 행은 접수 대상에서 제외한다", () => {
  const rows = [result,{...result,받는분:"다른 분"},{...result,운송장번호:"123456789012"}]
  const found = issue(()=>labels(rows))
  assert.deepEqual(labels(rows,[],new Set(found.choices[0].skip)).map(r=>r.problem),["제외한 송장",""])
})

test("차수나 순번이 없는 로젠 행은 빼고 읽을 수 있다", () => {
  const row = {"No.":"1",차수:"1",순번:"1",파일명:"",출력시간:"10:00:00",운송장번호:"12345678901",수하인이름:"홍길동",
    수하인주소:"",수하인상세주소:"",수하인휴대폰:"",수하인전화:"",물품명:"",주문번호:""}
  const rows = [row,{...row,순번:""}]
  const found = issue(()=>logenRounds(rows))
  assert.equal(logenRounds(rows,new Set(found.choices[0].skip))[0].rows.length,1)
})

test("메모 대상이 불확실하면 대표만 접수하거나 묶음을 빼게 한다", () => {
  const parcel = {bundle:order.묶음번호,primary:"12345678901",extras:["12345678902"]}
  const found = issue(()=>memoTargets([parcel],[]))
  assert.deepEqual(found.choices.map(c=>c.skip[0]),["memo:"+parcel.bundle,"bundle:"+parcel.bundle])
  assert.deepEqual(memoTargets([parcel],[],new Set(found.choices[0].skip)),[])
})

test("연결 화면에 실제로 다른 항목만 알리고 가려진 값은 보이는 부분만 비교한다", () => {
  const [group] = bundles([{...order,주문수량:"1"}])
  const row = (change:object) => labels([{...result,내품수량:"1",...change}])[0]
  assert.deepEqual(differences(group,row({})),[])
  assert.deepEqual(differences(group,row({받는분:"홍**",받는분전화번호:"0101234****"})),[])
  assert.deepEqual(differences(group,row({내품수량:"3",받는분주소:"서울 강남구 예시로 1-3",상품명:"다른 상품"})),["주소","상품","수량"])
  assert.deepEqual(goodsDifferences(group,row({받는분주소:"서울 강남구 예시로 1-3"})),[])
  assert.deepEqual(goodsDifferences(group,row({내품수량:"3"})),["수량"])
})
