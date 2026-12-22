import {test} from "node:test"
import assert from "node:assert/strict"
import {exactOrders,recentHistory,recentNotes,canDismiss} from "./consultation"
import type {Note} from "./team-memos"
test("담당 회사의 주문자·수령자 번호 전체 일치만 조회하고 주문별로 중복 제거",()=>{
  const row={sol_no:1,uniq:10,shop_ord_no:"AB",order_tel:"010-0000-0001"}
  const rows=[row,row,{...row,uniq:11,to_htel:row.order_tel,order_tel:""},{...row,sol_no:2,uniq:12}]
  assert.equal(exactOrders(rows,"1:1","01000000001").length,2)
  assert.equal(exactOrders(rows,"1:1","0001").length,0)
  assert.equal(exactOrders(rows,"1:1","A",true).length,0)
  assert.equal(exactOrders(rows,"1:1","AB",true).length,2)
})
test("동일 번호의 미연결 상담만 표시하고 작성 중인 내용과 검색은 유지",()=>{
  const notes=[{phone:"1"},{phone:"1",link:{}},{phone:"1",pending:{}},{phone:"2"},{phone:"1",completed:{}}] as Note[]
  assert.deepEqual(recentNotes(notes,"1"),[notes[0]])
  assert.deepEqual(recentNotes(notes,""),[])
  assert.deepEqual(recentHistory(notes,"1"),[notes[1],notes[2],notes[4]])
  assert.deepEqual(recentHistory(notes,""),[])
  assert.deepEqual([canDismiss("",false,false,""),canDismiss("작성",false,false,""),canDismiss("",true,false,""),
    canDismiss("",false,true,""),canDismiss("",false,false,"실패")],[true,false,false,false,false])
})
