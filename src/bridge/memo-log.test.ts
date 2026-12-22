import { test } from "node:test"
import assert from "node:assert/strict"
import { consultationReceipt, archived, memoHighlights, memoTab, logMemo, memoThread, memoTimeline, pinned, readVersion } from "./memo-log"
import { pendingMentions } from "./mentions"
import type { Note } from "./team-memos"

const id = "d5c24c9d-e3de-4b60-a44d-b9a6a6be8432"
const receipt = logMemo({memo_no:1, memo_type:"ord", uniq:"123", ord_shop_ord_no:"001",
  wdate:"2026-12-16 11:00:00", content:"[공동메모 "+id+"]\n첫 상담"})
const note: Note = { id, version:2, created:1, updated:2, name:"", phone:"", auto:false, compare:false,
  messages:[], link:{uniq:"123",number:"001",at:2,by:"담당자"} }

test("전화상담은 접수 대기 중에도 별도 탭에 남고 완료 후에만 주문 접수 안내를 만든다",()=>{
  const phone:Note={...note,source:"phone",link:undefined,auto:true}
  const pending={...phone,pending:note.link}
  const linked={...phone,link:note.link}
  assert.equal(memoTab({note:phone}),"전화상담")
  assert.equal(memoTab({note:pending,log:receipt}),"전화상담")
  assert.equal(consultationReceipt(pending),undefined)
  assert.equal(consultationReceipt(note),undefined)
  assert.equal(consultationReceipt(linked)?.number,"001")
  assert.equal(memoTab({note:linked}),"주문")
  assert.equal(memoTimeline([linked],[receipt]).length,1)
  assert.deepEqual(memoHighlights(memoTimeline([pending],[])),{generalCount:0,waiting:0})
})

test("일반과 연결 대기는 멘션 없이 강조하고 완료·연결 후 해제한다",()=>{
  const free = {...note,id:"free",link:undefined,messages:[{seq:1,at:1,by:"A",text:"전화",to:[],seen:[]}]}
  const waiting = {...free,id:"auto",compare:true,auto:true}
  const notes = [free,waiting,note]
  const product = logMemo({memo_no:5,memo_type:"prod"})
  assert.deepEqual(memoHighlights(memoTimeline(notes,[product,receipt])),{generalCount:1,waiting:1})
  assert.deepEqual(pendingMentions({me:"B",names:{},logins:{},staff:[],notes}),[])
  const done = {...free,completed:{by:"B",at:2}}
  assert.equal(memoHighlights(memoTimeline([done,{...waiting,pending:note.link}],[])).waiting,1)
  assert.deepEqual(memoHighlights(memoTimeline([done,{...waiting,link:note.link}],[product])),{generalCount:0,waiting:0})
})

test("주문 접수 표식과 관리번호가 모두 맞을 때만 메모를 합치고 원래 대화를 유지한다",()=>{
  const another = {...receipt,id:"erp-2",uniq:"124"}
  const merged = memoTimeline([note],[receipt,another])
  assert.equal(merged.length,2)
  assert.equal(merged[0].note,note)
  assert.equal(merged[0].log?.text,"첫 상담")
  assert.equal(merged[1].log,another)
})

test("주문 없는 상품 메모와 미접수 상담도 한국 시간 기준 최신순으로 표시한다",()=>{
  const product = logMemo({memo_no:3,memo_type:"ol_shop",uniq:0,ol_shop_shop_sale_name:"키보드",wdate:"2026-12-16 10:00:00"})
  const free = {...note,id:"free",link:undefined,updated:Date.parse("2026-12-16T01:30:00Z")}
  assert.equal(product.uniq,"")
  assert.equal(product.kind,"상품")
  assert.equal(receipt.kind,"주문")
  assert.equal(product.title,"키보드")
  assert.deepEqual(memoTimeline([free],[product,receipt]).map(item=>item.id),["erp-1","free","erp-3"])
})

test("내 확인 요청은 읽어도 상단에 남고 확인 후 최신순으로 돌아간다",()=>{
  const message = {at:2,seq:1,by:"A",to:["B"],seen:[] as string[],text:"확인 부탁"}
  const ask = {...note,link:undefined,messages:[message]}
  const list = () => memoTimeline([ask],[receipt],"B")
  assert.equal(list()[0].id,id)
  const version = readVersion(list()[0])
  message.seen.push("B")
  assert.equal(list()[1].id,id)
  assert.equal(readVersion(list()[1]),version)
  ask.messages.push({...message,seq:2})
  assert.equal(readVersion(list()[1]) === version,false)
})

test("자동 연결 대기만 주문 상단에 두고 완료된 일반 메모의 미확인 멘션은 접지 않는다",()=>{
  const free = {...note,id:"free",link:undefined,compare:true}
  const waiting = {...free,id:"auto",auto:true,updated:1}
  const done = {...free,id:"done",completed:{by:"A",at:3},updated:3}
  const ask = {...done,id:"ask",messages:[{at:1,seq:1,by:"A",to:["B"],seen:[],text:"@B"}]}
  const list = memoTimeline([free,waiting,done,ask,note],[receipt],"B")
  assert.deepEqual(list.filter(e=>memoTab(e)==="주문").map(e=>e.id),["auto",id])
  assert.deepEqual(list.filter(e=>memoTab(e)==="일반" && !archived(e,"B")).map(e=>e.id),["ask","free"])
  assert.equal(archived(list[0],"A"),true)
  assert.equal(memoTab({note:{...free,pending:note.link}}),"주문")
  assert.equal(memoTab({log:logMemo({memo_type:"prod"})}),"상품")
})

test("중요 메모는 완료하기 전까지만 고정하고 플레이오토 메모는 표시된 번호만 고정한다",()=>{
  const important = {by:"A",at:1}
  const free = {...note,link:undefined,important}
  assert.equal(pinned({note:free}),true)
  assert.equal(pinned({note:{...free,pending:note.link}}),true)
  assert.equal(pinned({note:{...free,completed:{by:"B",at:2}}}),false)
  assert.equal(pinned({note:{...free,link:note.link},log:receipt}),true)
  assert.equal(pinned({note:{...free,link:note.link},log:{...receipt,status:"완료"}}),false)
  assert.equal(pinned({note:{...free,important:undefined}}),false)
  const order = logMemo({memo_no:7, memo_type:"ord", uniq:"55", memo_status:"등록", ord_wdate:"2026-12-01 10:00:00", wdate:"2026-12-16 11:00:00", content:"확인"})
  assert.deepEqual([order.status,order.target,order.ordered],["등록",{code:"uniq",value:"55"},"2026-12-01"])
  assert.equal(pinned({log:order},memo=>memo==="7"),true)
  assert.equal(pinned({log:order},memo=>memo==="8"),false)
  assert.equal(pinned({log:{...order,status:"완료"}},()=>true),false)
  assert.equal(pinned({}),false)
})

test("같은 주문의 메모를 오래된 순으로 모은다",()=>{
  const memo = (no:number,uniq:string,wdate:string) => logMemo({memo_no:no, memo_type:"ord", uniq, memo_status:"등록", wdate, content:"메모 "+no})
  const first = memo(1,"55","2026-12-01 10:00:00"), second = memo(2,"55","2026-12-02 10:00:00"), other = memo(3,"66","2026-12-03 10:00:00")
  assert.deepEqual(memoThread([second,other,first],second).map(l=>l.id),["erp-1","erp-2"])
  assert.deepEqual(memoThread([other],first).map(l=>l.id),["erp-1"])
})
