import { test } from "node:test"
import assert from "node:assert/strict"
import { strFromU8, unzipSync } from "fflate"
import { address, bundles, candidateScore, cleanProduct, labels, logenRounds, match, reviewOrders } from "./shipment"
import { shipmentPlan } from "./split-shipment"
import { uploadBytes } from "./shipment-xlsx"
import { orderFile } from "../bridge/shipment"

const order = {
  묶음번호:"1234567890123456", 택배사:"CJ대한통운", 수령자명:"홍길동", 수령자휴대폰번호:"010-1234-4567",
  주소:"서울특별시 강남구 예시로 1-2 (예시동, 아파트) 101동 1203호", "상품명+옵션":"[판매자스타배송] 상품", 운송장번호:"",
}
const result = {
  상태:"출력확정", 운송장번호:"0123-4567-8912", 받는분:"홍길동", 받는분전화번호:"01012344567",
  받는분주소:"서울 강남구 예시로 1-2 예시동 아파트 101동1203호", 상품명:"상품",
}
const groups = bundles([order])
const rows = labels([result])

test("상품명 첫 배송 표기만 제거", () => {
  assert.equal(cleanProduct("[판매자스타배송]로지텍"),"로지텍")
  assert.equal(cleanProduct("[판매자스타배송] [추가구매] 상품"),"[추가구매] 상품")
  assert.equal(cleanProduct("상품[판매자스타배송]"),"상품[판매자스타배송]")
})

test("묶음 내 여러 주문은 한 번만 연결하고 기존 송장은 건너뛴다", () => {
  assert.deepEqual(match(bundles([order,order]),rows),[order.묶음번호])
  assert.deepEqual(match(bundles([order,{...order,운송장번호:"1"}]),rows),[""])
  assert.throws(()=>bundles([order,{...order,주소:"다른 주소"}]))
  assert.throws(()=>bundles([{...order,묶음번호:"1.234e+15"}]))
})

test("빈칸, 괄호, 시도 표기는 허용하고 번지, 동호수, 이름, 전화번호 불일치는 보류", () => {
  assert.deepEqual(match(groups,rows),[order.묶음번호])
  for (const change of [{받는분전화번호:""},{받는분전화번호:"01012340000"},{받는분:"다른 분"},
    {받는분주소:result.받는분주소.replace("1-2","12")},{받는분주소:result.받는분주소.replace("1203","1204")},
    {상태:"취소"},{운송장번호:"123"}]) {
    assert.deepEqual(match(groups,labels([{...result,...change}])),[""])
  }
  assert(address("서울 길 10 11") !== address("서울 길 1011"))
})

test("주문과 송장 어느 쪽이든 복수 후보면 자동 연결하지 않는다", () => {
  const second = {...order,묶음번호:"2234567890123456"}
  assert.deepEqual(match(bundles([order,second]),rows),[""])
  assert.deepEqual(match(groups,labels([result,{...result,운송장번호:"123412341234"}])),["",""])
  assert.throws(()=>labels([result,result]))
})

test("업로드는 문자열 번호를 유지하고 중복과 형식 오류를 거부한다", () => {
  const id = order.묶음번호, no = rows[0].tracking
  const xml = strFromU8(unzipSync(uploadBytes([[id,no]]))["xl/worksheets/sheet1.xml"])
  assert(xml.includes("012345678912") && xml.includes(id) && !xml.includes(order.수령자명))
  assert.throws(()=>uploadBytes([[id,no],[id,"123456789012"]]))
  assert.throws(()=>uploadBytes([[id,no],["2234567890123456",no]]))
  assert.throws(()=>uploadBytes([[id,"<invalid>"]]))
})

const first = {...order, "상품명+옵션":"상품  ", 주문수량:"6"}
const second = {...first, 묶음번호:"2234567890123456"}
const combined = {...result, 수량:"1", 내품수량:"12"}

test("CJ 합포장은 한 송장으로 검토한 뒤 같은 번호를 묶음별로 한 번씩 접수한다",()=>{
  const groups = bundles([first,second])
  for (const data of [[combined],[combined,{...combined}]]) {
    const rows = labels(data,groups)
    const ids = match(groups,rows)
    assert.deepEqual(ids,[first.묶음번호])
    const review = reviewOrders(groups,rows,ids)
    assert.deepEqual(review.pending,[])
    assert.equal(review.selectedCount,2)
    assert.deepEqual(review.packs.get(rows[0].tracking),groups)
    const removed = reviewOrders(groups,rows,[""])
    assert.equal(removed.selectedCount,0)
    assert.deepEqual(removed.pending,groups)
    assert.deepEqual(removed.candidates,[])
    const {pairs,splits} = shipmentPlan("CJ대한통운",rows,ids,{})
    assert.deepEqual(splits,[])
    const file = uploadBytes(pairs,"CJ대한통운",{groups,rows})
    const xml = strFromU8(unzipSync(file)["xl/worksheets/sheet1.xml"])
    assert.deepEqual(Array.from(xml.matchAll(/<v>([^<]+)<\/v>/g),m=>m[1]).slice(3),
      groups.flatMap(g=>[rows[0].tracking,"CJ대한통운",g.id]))
    for (const pair of [[second.묶음번호,rows[0].tracking],[first.묶음번호,"123456789012"]] as [string,string][])
      assert.throws(()=>uploadBytes([pair],"CJ대한통운",{groups,rows}))
  }
})

test("CJ 합포장은 같은 묶음의 여러 행을 합산하며 일부 주문만 골라 맞추지 않는다",()=>{
  const half = {...first,주문수량:"3"}
  const rows = labels([combined])
  assert.deepEqual(match(bundles([half,half,second]),rows),[first.묶음번호])
  assert.deepEqual(match(bundles([half,{...half,"상품명+옵션":"다른 상품"},second]),rows),[""])
  assert.deepEqual(match(bundles([first,second,{...first,묶음번호:"3234567890123456"}]),rows),[""])
})

test("CJ 합포장은 수량·상품·출력·기존 송장과 중복 행을 확인한다",()=>{
  const groups = bundles([first,second])
  for (const change of [{내품수량:"11"},{내품수량:""},{내품수량:"1.2e1"},{수량:"2"},
    {상품명:"다른 옵션"},{상태:"취소"},{운송장번호:"123"},{받는분:"홍**"}])
    assert.deepEqual(match(groups,labels([{...combined,...change}])),[""])
  for (const change of [{주문수량:""},{주문수량:"0"},{운송장번호:"기존 송장"},{"상품명+옵션":"다른 옵션"},{추가구매옵션:"별도 옵션"}])
    assert.deepEqual(match(bundles([first,{...second,...change}]),labels([combined])),[""])
  assert.deepEqual(match(groups,labels([combined,{...combined,운송장번호:"123456789012"}])),["",""])
  assert.throws(()=>labels([combined,{...combined,내품수량:"11"}],groups))
  assert.throws(()=>labels([combined,combined],bundles([first])))
})

test("주문 엑셀의 알려진 파일 경로만 가공한다", () => {
  const base = "https://s3-ap-northeast-2.amazonaws.com/gmp01/__temp__/"
  const file = "CJ대한통운 양식_20261218111455261.xlsx"
  assert.equal(orderFile(base+encodeURIComponent(file))?.carrier,"CJ대한통운")
  assert.equal(orderFile(base+file.replace("CJ대한통운","로젠택배"))?.carrier,"로젠택배")
  assert.equal(orderFile(base+file.replace("CJ대한통운 양식","직송"))?.carrier,undefined)
  assert.equal(orderFile("https://example.org/"+file),undefined)
  assert.equal(orderFile(base+"other.csv"),undefined)
})

const logen = { "No.":"1", 차수:"1", 순번:"1", 파일명:"첫파일.xlsx", 출력시간:"11:14:35",
  운송장번호:"12345678901", 수하인이름:order.수령자명, 수하인주소:order.주소, 수하인상세주소:"",
  수하인휴대폰:"", 수하인전화:order.수령자휴대폰번호, 물품명:"상품", 주문번호:"쇼핑몰" }
const logenGroups = bundles([{...order,택배사:"로젠택배",온라인상품명:"[판매자스타배송] 상품"}],"로젠택배")

test("로젠 하루치 파일에서 차수와 원본 파일별로 분리하고 합계는 제외한다",()=>{
  const rounds = logenRounds([logen,{...logen,차수:"2",운송장번호:"123456789012"},
    {...logen,파일명:"별도.xlsx",운송장번호:"23456789012"},{"No.":"합계"}])
  assert.deepEqual(rounds.map(r=>[r.number,r.rows.length]),[["2",1],["1",1],["1",1]])
  assert.equal(rounds[0].rows[0].tracking,"123456789012")
  assert.deepEqual(match(logenGroups,rounds[1].rows),[order.묶음번호])
  assert.equal(logenGroups[0].product,"상품")
})

test("로젠은 마스킹된 정보로 후보만 정렬하고 중복 송장과 오류 건을 제외한다",()=>{
  for (const change of [{수하인이름:"홍**"},{수하인주소:"서울 강남구 예시로 1 ****"},{수하인전화:"010-1234-****"}]) {
    const rows = logenRounds([{...logen,...change}])[0].rows
    assert.deepEqual(match(logenGroups,rows),[""])
    assert(candidateScore(logenGroups[0],rows[0]) > 0)
  }
  const rounds = logenRounds([logen,{...logen,차수:"2"},{...logen,운송장번호:"000"}])
  assert(rounds.every(r=>r.rows.every(v=>!!v.problem)))
  assert.throws(()=>logenRounds([{...logen,차수:""}]))
})

test("로젠 접수용 엑셀에 로젠택배와 선택한 송장만 쓴다",()=>{
  const xml = strFromU8(unzipSync(uploadBytes([[order.묶음번호,logen.운송장번호]],"로젠택배"))["xl/worksheets/sheet1.xml"])
  assert(xml.includes("로젠택배") && xml.includes(logen.운송장번호) && !xml.includes("CJ대한통운"))
  assert.throws(()=>uploadBytes([[order.묶음번호,logen.운송장번호]],"CJ대한통운"))
})

test("CJ에서 주소의 가운데점이 공백이 되어도 숫자 경계와 묶음의 유일성을 확인한다", () => {
  const dotted = {...order, 주소:order.주소.replace("동, 아파트", "동·아파트")}
  assert.deepEqual(match(bundles([dotted]), rows), [order.묶음번호])
  assert.deepEqual(match(bundles([dotted, {...order, 묶음번호:"2234567890123456"}]), rows), [""])
  assert.equal(address("서울 길 10·11"), address("서울 길 10 11"))
  assert(address("서울 길 10·11") !== address("서울 길 1011"))
})
