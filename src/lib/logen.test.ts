import { test } from "node:test"
import assert from "node:assert/strict"
import { assessRounds, fileTime } from "./logen"
import type { Bundle, Label, Round } from "./shipment"
import { bundles } from "./shipment"

const group: Bundle = {id:"1234567890123456",locked:false,name:"테스트",phone:"010-1234-5678",
  address:"서울특별시 강남구 예시로 15 (예시동 10) 101동",product:"마우스",shop:"쇼핑몰"}
const label: Label = {name:"테스트",phone:"010-1234-****",address:"서울 강남구 예시로 **** (예시동 ****) *******",
  product:"마우스",shop:"쇼핑몰",tracking:"12345678901",problem:""}
const order = {name:"로젠택배 양식_20261218111000001.xlsx",created:NaN, groups:[group]}
const exported = fileTime("출력완료 (2026-12-18 12시31분14초).xlsx",NaN)
const first: Round = {number:"1",file:"첫차.xlsx",time:"11:14:35",rows:[label]}
const second = {...first, number:"2",file:"둘째.xlsx",time:"12:00:00"}

test("상품명이 다른 추가 박스는 단일 주문에만 연결하고 별도 주문은 유지한다",()=>{
  const printer={...group,product:"프린터"}
  const toner={...group,id:"2234567890123456",product:"토너"}
  const extra={...label,sequence:"1",product:"토너"}
  const main={...label,sequence:"2",product:"프린터",tracking:"22345678901"}
  const decide=(groups:Bundle[],rows:Label[])=>assessRounds({...order,groups},[{...first,rows}],exported).list[0]
  const split=decide([printer],[extra,main])
  assert.deepEqual(split.ids,[printer.id,printer.id])
  assert.deepEqual(split.added,[0])
  const separate=decide([printer,toner],[extra,main])
  assert.deepEqual(separate.ids,[toner.id,printer.id])
  assert.deepEqual(separate.added,[])
  const unknown={...extra,product:"추가용지",tracking:"32345678901"}
  assert.deepEqual(decide([printer,toner],[unknown,extra,main]).ids,["",toner.id,printer.id])
  for(const change of [{shop:"다른몰"},{phone:"0100000****"},{address:"서울 강남구 다른길 ****"},{problem:"번호 오류"}]){
    assert.deepEqual(decide([printer],[{...extra,...change},main]).ids,["",printer.id])
  }
  assert.deepEqual(decide([printer],[extra]).ids,[""])
})

test("같은 묶음번호로 행을 복제한 주문 파일도 개별 물품명으로 대조한다",()=>{
  const groups=bundles(["프린터","토너"].map(온라인상품명=>({
    온라인상품명,묶음번호:group.id,수령자명:group.name,주소:group.address,수령자휴대폰번호:group.phone,
    택배사:"로젠택배",운송장번호:"",쇼핑몰:"쇼핑몰",추가구매옵션:"토너"
  })),"로젠택배")
  assert.equal(groups.length,1)
  assert.equal(groups[0].addOn,"토너")
  const rows=["프린터","토너"].map((product,i)=>({...label,product,tracking:String(12345678901+i)}))
  assert.deepEqual(assessRounds({...order,groups},[{...first,rows}],exported).chosen?.ids,[group.id,group.id])
})

test("로젠은 결과 생성 시각 대신 한국 날짜와 송장 출력 시각으로 비교한다",()=>{
  assert.equal(exported,Date.parse("2026-12-18T03:31:14Z"))
  const {chosen} = assessRounds(order,[{...second,rows:[{...label,name:"다른분"}]},first],exported)
  assert.equal(chosen?.round.number,"1")
  assert.equal(chosen?.delay,275000)
  assert.deepEqual(chosen?.ids,[group.id])
  assert.equal(assessRounds({...order,created:exported},[first],exported).chosen,undefined)
  assert.equal(assessRounds(order,[first],NaN).chosen,undefined)
})

test("여러 후보가 근접하거나 내용이 같은 경우에만 차수 선택을 요청한다",()=>{
  const named = {...first,file:order.name}
  assert.equal(assessRounds(order,[named,{...second,time:"11:18:00"}],exported).chosen,undefined)
  assert.equal(assessRounds(order,[first,second],exported).chosen,undefined)
  assert.equal(assessRounds(order,[named,second],exported).chosen?.round.number,"1")
  assert.equal(assessRounds(order,[{...first,time:"10:50:00"},second],exported).chosen?.round.number,"2")
  assert.equal(assessRounds(order,[first,{...second,time:"11:15:00",rows:[{...label,phone:"0102222****"}]}],exported).chosen?.round.number,"1")
})

test("차수를 찾아도 중복 수하인과 충돌하는 상품은 자동 연결하지 않는다",()=>{
  const duplicate = {...group,id:"1234567890123457"}
  const other = {...label,tracking:"12345678902"}
  const result = assessRounds({...order,groups:[group,duplicate]},[{...first,rows:[label,other]}],exported)
  assert.deepEqual(result.chosen?.ids,["",""])
  for (const diff of [{product:"다른상품"},{shop:"다른몰"},{name:"테**"},{phone:"010-0000-****"},
    {address:"서울 강남구 다른길 ****"},{address:"서울 강남구 예시로 **** 102동"},{problem:"번호 오류"}]){
    const decision = assessRounds(order,[{...first,rows:[{...label,...diff}]}],exported)
    assert.deepEqual(decision.list[0].ids,[""])
  }
})

test("로젠 2차에서 같은 별표 이름과 지번에서 변환된 주소를 순서와 무관하게 연결한다",()=>{
  const groups = ["김예시","박*민","이예시","최예시"].map((name,i)=>({
    ...group, name, id:String(1234567890123450+i),
    address:i === 2 ? "서울특별시 강남구 예시동 1234-56 아파트 101동" : group.address,
  }))
  const rows = groups.map((g,i)=>({...label,name:g.name,tracking:String(12345678910+i)})).reverse()
  const batch = {...order,groups,created:Date.parse("2026-12-18T12:39:22+09:00")}
  const result = Date.parse("2026-12-18T12:40:39+09:00")
  const current = {...second,file:batch.name,rows,time:"12:40:10"}
  const check = () => assessRounds(batch,[first,current],result).chosen
  assert.equal(check()?.round.number,"2")
  assert.equal(check()?.delay,48000)
  assert.deepEqual(check()?.ids,groups.map(g=>g.id).reverse())
  rows[1].address = "서울 강남구 예시로 **** (다른동 ****) *******"
  rows[2].address = "서울 강남구 다른길 **** (예시동 ****) *******"
  assert.deepEqual(check()?.ids,[groups[3].id,"","",groups[0].id])
  rows[2].name = "박*수"
  assert.equal(check()?.ids[2],"")
})

test("별표만 같거나 보이는 이름이 한 글자뿐인 주문은 자동 등록하지 않는다",()=>{
  for (const name of ["***","김**","김*"]) {
    const batch = {...order,groups:[{...group,name}]}
    const decision = assessRounds(batch,[{...first,rows:[{...label,name}]}],exported)
    assert.deepEqual(decision.list[0].ids,[""])
  }
})
