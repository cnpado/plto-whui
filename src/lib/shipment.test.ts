import { test } from "node:test"
import assert from "node:assert/strict"
import { strFromU8, unzipSync } from "fflate"
import { address, bundles, candidateScore, cjPacks, cleanProduct, labels, logenRounds, match, newCjLabels, reviewOrders } from "./shipment"
import { shipmentPlan } from "./split-shipment"
import { cjReprint, deliveryRows, uploadBytes, type CjTemplate } from "./shipment-xlsx"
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

test("CJ가 여러 묶음을 한 장으로 출력하면 승인 전에는 자동 연결과 접수를 모두 막는다",()=>{
  const groups = bundles([first,second])
  for (const data of [[combined],[combined,{...combined}]]) {
    const rows = labels(data,groups)
    const ids = match(groups,rows)
    assert.deepEqual(ids,[""])
    assert.equal(reviewOrders(groups,rows,ids).undecided,1)
    const pair:[string,string]=[first.묶음번호,rows[0].tracking]
    assert.throws(()=>uploadBytes([pair],"CJ대한통운",{groups,rows}))
    assert.throws(()=>uploadBytes([["3234567890123456","123456789012"]],"CJ대한통운",{groups,rows}))
    for(const approved of [[first.묶음번호,first.묶음번호],[first.묶음번호,"3234567890123456"]])
      assert.throws(()=>uploadBytes([pair],"CJ대한통운",{groups,rows:[{...rows[0],approved}]}))
    rows[0].approved=groups.map(g=>g.id)
    ids[0]=first.묶음번호
    const review = reviewOrders(groups,rows,ids)
    assert.equal(review.undecided,0)
    assert.equal(review.reprint.length,0)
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

test("플토와 CJ가 같은 수량으로 각각 나뉘면 일대일 연결하고, 배송 요청이 다르면 보류한다",()=>{
  const requests=[{...first,배송메세지:"문 앞"},{...second,배송메세지:"문 앞"}]
  const rows=labels([{...combined,내품수량:"6"},{...combined,내품수량:"6",운송장번호:"123456789012"}])
  const groups=bundles(requests)
  assert.deepEqual(match(groups,rows),groups.map(g=>g.id))
  assert.equal(cjPacks(groups,rows).size,0)
  assert.deepEqual(match(bundles([requests[0],{...requests[1],배송메세지:"경비실"}]),rows),["",""])
  assert.deepEqual(match(groups,labels([combined,{...combined,운송장번호:"123456789012"}])),["",""])
  assert.deepEqual(match(groups,labels([{...combined,내품수량:"6"},{...combined,내품수량:"6",상태:"취소",운송장번호:"123456789012"}])),["",""])
})

test("CJ 한 묶음만 승인하면 공란 없이 먼저 접수하고 남은 원본 행만 추가 출력한다",()=>{
  const other={...first,묶음번호:"3234567890123456",수령자명:"다른고객"}
  const source=[{...first,주문수량:"3",배송메세지:"A&B <문 앞>"},{...first,주문수량:"3"},second,other]
  const template:CjTemplate={columns:[["A","수령자명"],["B","주문수량"],["C","배송메세지"],["L","묶음번호"]],rows:source}
  const groups=bundles(source)
  const rows=labels([combined,{...result,받는분:other.수령자명,운송장번호:"123456789012"}])
  rows[0].approved=[second.묶음번호]
  const ids=[second.묶음번호,other.묶음번호]
  const review=reviewOrders(groups,rows,ids)
  assert.equal(review.selectedCount,2)
  assert.deepEqual(review.reprint.map(g=>g.id),[first.묶음번호])
  const {pairs}=shipmentPlan("CJ대한통운",rows,ids,{})
  assert.deepEqual(deliveryRows(pairs,"CJ대한통운",{groups,rows}),ids.map((id,i)=>[rows[i].tracking,"CJ대한통운",id]))
  const upload=strFromU8(unzipSync(uploadBytes(pairs,"CJ대한통운",{groups,rows}))["xl/worksheets/sheet1.xml"])
  assert(!upload.includes(first.묶음번호) && !upload.includes("<v></v>"))
  const next=cjReprint(template,review.reprint)
  const xml=strFromU8(unzipSync(next.bytes)["xl/worksheets/sheet1.xml"])
  assert.equal(next.count,2)
  assert.equal(next.groups.length,1)
  assert(xml.includes("A&amp;B &lt;문 앞&gt;") && xml.includes('r="L3"') && xml.includes(first.묶음번호))
  assert(!xml.includes(second.묶음번호) && !xml.includes(other.수령자명))
  const used=new Set(rows.map(r=>r.tracking))
  assert.throws(()=>newCjLabels(next.groups,rows,used))
  const fresh=labels([{...combined,운송장번호:"333333333333",내품수량:"6"}])
  for (const change of [{itemCount:12},{name:"다른고객"},{product:"다른 상품"},{problem:"취소"}])
    assert.throws(()=>newCjLabels(next.groups,[{...fresh[0],...change}],used))
  const remaining=newCjLabels(next.groups,[...rows,...fresh],used)
  assert.deepEqual(remaining,fresh)
  const final=shipmentPlan("CJ대한통운",remaining,match(next.groups,remaining),{})
  assert.deepEqual(final.pairs,[[first.묶음번호,"333333333333"]])
})

test("CJ 세 묶음 중 두 묶음을 승인하면 선택한 두 묶음에만 같은 송장을 쓴다",()=>{
  const groups=bundles([first,second,{...first,묶음번호:"3234567890123456"}])
  const rows=labels([{...combined,내품수량:"18"}])
  const approved=[groups[2].id,groups[0].id]
  rows[0].approved=approved
  const review=reviewOrders(groups,rows,[approved[0]])
  assert.deepEqual(review.reprint,[groups[1]])
  const data=deliveryRows([[approved[0],rows[0].tracking]],"CJ대한통운",{groups,rows})
  assert.deepEqual(data.map(r=>r[2]),approved)
})

test("CJ 합포장은 같은 묶음의 여러 행을 합산하며 일부 주문만 골라 맞추지 않는다",()=>{
  const half = {...first,주문수량:"3"}
  const rows = labels([combined])
  assert.equal(cjPacks(bundles([half,half,second]),rows).size,1)
  assert.equal(cjPacks(bundles([half,{...half,"상품명+옵션":"다른 상품"},second]),rows).size,0)
  assert.equal(cjPacks(bundles([first,second,{...first,묶음번호:"3234567890123456"}]),rows).size,0)
})

test("CJ 합포장은 수량·상품·출력·기존 송장과 중복 행을 확인한다",()=>{
  const groups = bundles([first,second])
  for (const change of [{내품수량:"11"},{내품수량:""},{내품수량:"1.2e1"},{수량:"2"},
    {상품명:"다른 옵션"},{상태:"취소"},{운송장번호:"123"},{받는분:"홍**"}])
    assert.equal(cjPacks(groups,labels([{...combined,...change}])).size,0)
  for (const change of [{주문수량:""},{주문수량:"0"},{운송장번호:"기존 송장"},{"상품명+옵션":"다른 옵션"},{추가구매옵션:"별도 옵션"}])
    assert.equal(cjPacks(bundles([first,{...second,...change}]),labels([combined])).size,0)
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
