import { test } from "node:test"
import assert from "node:assert/strict"
import { canMark, markOf, pinnedMemo, targetImportant, type MemoFlags } from "./memo-flags"
import type { Note } from "@/bridge/team-memos"

const id = "d5c24c9d-e3de-4b60-a44d-b9a6a6be8432"
const note: Note = { id, version:1, created:1, updated:1, name:"", phone:"", auto:false, compare:false, messages:[],
  important:{by:"A",at:1}, link:{uniq:"9",number:"N",by:"A",at:1} }
const s: MemoFlags = { ready:true, names:{}, notes:[note], flag:async()=>{}, note:async()=>{},
  flags:[{memo:"7",code:"uniq",target:"5",by:"A",at:1}] }

test("플레이오토 메모는 번호로, 접수된 공동 메모는 표식으로 중요 표시를 찾는다",()=>{
  assert.equal(markOf(s,{no:7,content:"확인"})?.by,"A")
  assert.equal(markOf(s,{no:8,content:"확인"}),undefined)
  assert.equal(markOf(s,{no:8,content:"[공동메모 "+id+"]<br>A · 확인"})?.by,"A")
  assert.equal(pinnedMemo(s,{no:7,content:"확인",status:"등록"}),true)
  assert.equal(pinnedMemo(s,{no:7,content:"확인",status:"완료"}),false)
  assert.equal(canMark(s,{no:7,content:"확인",status:"완료"}),false)
  assert.equal(canMark({...s,ready:false},{no:7,content:"확인",status:"등록"}),false)
})

test("표에서는 모두 완료된 주문·상품을 강조하지 않는다",()=>{
  assert.equal(targetImportant(s,"uniq","5",false),true)
  assert.equal(targetImportant(s,"uniq","5",true),false)
  assert.equal(targetImportant(s,"uniq","9",false),true)
  assert.equal(targetImportant(s,"ol_shop_no","5",false),false)
})
