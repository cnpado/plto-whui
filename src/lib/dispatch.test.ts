import assert from "node:assert/strict"
import { test } from "node:test"
import { dispatchScope, rememberDispatch, validDispatchPicks, classify, readSettings, splitValues, type Template } from "./dispatch"

const row = { id:"1", product:"[행사] 로지텍 MX", corp:"KH", bundle:"1", order:"", recipient:"", invoice:"", quantity:"1", status:"신규주문" }
const cj: Template = { id:"cj", name:"CJ", corps:["kh"], phrases:splitValues("펄사, 로지텍\n드리미, 펄사"), mode:"include", bundle:false }
const other: Template = { ...cj, id:"other", phrases:[], mode:"rest" }

test("같은 항목 포함과 제외를 조합하고 쇼핑몰·빈 송장 조건을 함께 적용한다", () => {
  const t:Template = {...cj,conditions:[
    {field:"product",op:"include",values:["로지텍","펄사"]},
    {field:"product",op:"exclude",values:["추가구매","리퍼"]},
    {field:"shop_name",op:"equal",values:["스토어"]},
    {field:"invoice_no",op:"empty",values:[]},
  ]}
  const item = {...row,entity:{shop_name:"스토어"}}
  assert.equal(classify([item,{...item,product:"펄사 리퍼"},{...item,entity:{shop_name:"다른 스토어"}},
    {...item,entity:{shop_name:"스토어",invoice_no:"123"}}],[t]).counts.get(t.id),1)
})

test("법인과 상품명 문구 중 하나를 조합하고 실제 중복 결과만 표시한다", () => {
  assert.equal(cj.phrases.length, 3)
  const rules = [cj, { ...cj, id:"mx", phrases:["mx"] }, other]
  const {items} = classify([row,{...row,id:"2",product:"펄사"},{...row,id:"3",corp:"IP"}],rules)
  assert.deepEqual(items.map(i => i.matches.map(t => t.id)), [["cj","mx"],["cj"],[]])
  assert(items.every(i => i.mixed))
  assert.equal(classify([{...row,product:"드리미"}],rules).items[0].matches.length,1)
})
test("나머지와 제외는 빈 상품명을 건너뛰고 법인 단독 조건은 허용한다", () => {
  const rows = [row, {...row,id:"2",product:"기타"}, {...row,id:"3",product:""}]
  for (const rule of [other, {...cj,id:"other",mode:"exclude" as const}]) {
    const { items } = classify(rows,[rule,cj])
    assert.deepEqual(items.map(i => i.matches.map(t => t.id)), [["cj"],["other"],[]])
  }
  assert.equal(classify(rows,[{...cj, phrases:[]}]).counts.get("cj"),3)
})

test("합포장은 조건에 맞는 주문이 하나라도 있으면 묶음 전체를 같은 탭에 넣고, 따로 정하지 않은 탭도 그렇게 한다", () => {
  const tab: Template = {...cj,bundle:undefined}
  const rows = [row,{...row,id:"2",product:"사은품"},{...row,id:"3",product:"사은품",bundle:"2"},{...row,id:"4",product:"사은품",bundle:""},{...row,id:"5",bundle:""}]
  const {items,counts} = classify(rows,[tab])
  assert.deepEqual(items.map(i => i.matches.length),[1,1,0,0,1])
  assert.deepEqual(items.map(i => i.joined.size),[0,1,0,0,0])
  assert.equal(counts.get("cj"),3)
  assert(items.every(i => !i.mixed))
  assert.deepEqual(classify(rows,[{...tab,bundle:false}]).items.map(i => i.mixed),[true,true,false,false,false])
})

test("한 묶음의 상품이 서로 다른 탭에 맞으면 묶음 확인이 아니라 중복이다", () => {
  const rows = [row,{...row,id:"2",product:"프린터"}]
  const {items} = classify(rows,[{...cj,bundle:true},{...cj,id:"printer",phrases:["프린터"],bundle:true}])
  assert.deepEqual(items.map(i => i.matches.map(t => t.id)),[["cj","printer"],["cj","printer"]])
  assert(items.every(i => !i.mixed))
})

test("나머지 탭은 합포장이어도 다른 탭에 들어간 주문을 데려오지 않는다", () => {
  const rows = [row,{...row,id:"2",product:"기타"},{...row,id:"3",product:""}]
  const rest: Template = {...other,bundle:true}
  assert.deepEqual(classify(rows,[cj,rest]).items.map(i => i.matches.map(t => t.id)),[["cj"],["other"],["other"]])
  assert.deepEqual(classify(rows,[{...cj,bundle:true},rest]).items.map(i => i.matches.map(t => t.id)),[["cj"],["cj"],["cj"]])
})

test("그룹을 쓰던 설정은 마지막으로 보던 그룹의 탭을 이어받고, 새 설정이 있으면 그대로 쓴다", () => {
  const old = JSON.stringify({groups:[{id:"a",name:"A",templates:[other]},{id:"b",name:"B",templates:[cj]}],group:"b",tab:"cj"})
  assert.deepEqual(readSettings(null,old),{templates:[cj],tab:"cj"})
  assert.deepEqual(readSettings(JSON.stringify({templates:[],tab:""}),old),{templates:[],tab:""})
  assert.deepEqual(readSettings("깨진 값",null),{templates:[],tab:""})
  assert.deepEqual(readSettings(null,JSON.stringify({groups:[],group:"",tab:""})),{templates:[],tab:""})
})

test("출고 탭과 상태를 오갈 때 조건 밖의 주문은 기억하되 처리에는 넣지 않는다", () => {
  const rows = [{ id: "1" }, { id: "2" }, { id: "3" }]
  let picks = rememberDispatch(new Map(), "A", rows, ["1", "2", "4"])
  assert.deepEqual(dispatchScope(picks, "A", rows.slice(1)), { selected: ["2"], excluded: 1 })
  assert.deepEqual(dispatchScope(picks, "B", rows), { selected: [], excluded: 0 })
  picks = rememberDispatch(picks, "B", rows, ["2"])
  picks = rememberDispatch(picks, "A", rows.slice(1), ["3"])
  assert.deepEqual(dispatchScope(picks, "A", rows), { selected: ["1", "3"], excluded: 0 })
  assert.deepEqual(dispatchScope(picks, "B", rows), { selected: ["2"], excluded: 0 })
  picks = rememberDispatch(picks, "A", rows, [])
  assert.equal(picks.has("A"), false)
})

test("사라지거나 묶음·상태가 바뀐 주문은 겹치는 탭에서도 다시 선택해야 한다", () => {
  const before = ["1", "2", "3", "4"].map(id => ({ ...row, id, entity: { ord_status: "신규주문" } }))
  const picks = new Map([["A", new Set(["1", "2", "3", "4"])], ["B", new Set(["2", "3"])]])
  const after = [before[0], { ...before[1], bundle: "다름" }, { ...before[2], entity: { ord_status: "출고대기" } }]
  const kept = validDispatchPicks(picks, before, after)
  assert.deepEqual([...kept.get("A")!], ["1"])
  assert.equal(kept.has("B"), false)
})

test("묶음번호가 0이면 포함 조건을 만족한 주문만 출고 탭에 넣는다", () => {
  const rows = [{...row, bundle:"0"}, {...row, id:"2", product:"다른 상품", bundle:"0"}]
  const {items, counts} = classify(rows, [{...cj, bundle:true}])
  assert.equal(counts.get(cj.id), 1)
  assert.equal(items[1].joined.size, 0)
  assert(!items.some(item => item.mixed))
})
