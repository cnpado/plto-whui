import { test } from "node:test"
import assert from "node:assert/strict"
import { tabSignal } from "@/lib/activity"
import { canMark, discardable, markOf, noteLevel, pinnedMemo, targetImportant, targetLevel, type MemoFlags } from "./memo-flags"
import type { Note } from "@/bridge/team-memos"

test("메모 탭은 고정 여부로 색을, 미확인 멘션으로 고리 여부를 정한다",()=>{
  for (const open of [false,true]) {
    assert.equal(tabSignal(true,true,open),"pinnedMention")
    assert.equal(tabSignal(true,false,open),"pinned")
    assert.equal(tabSignal(false,true,open),"mention")
  }
  assert.equal(tabSignal(false,false,true),"open")
  assert.equal(tabSignal(false,false,false),undefined)
})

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

test("주문 메모를 지우면 같은 주문에 접수한 내 사내 기록만 함께 지운다",()=>{
  const memo = {content:"[공동메모 "+id+"]<br>A · 확인"}
  const mine = {...s,me:"A",discard:async()=>{}}
  assert.equal(discardable(mine,memo,9)?.id,id)
  assert.equal(discardable(mine,memo,"10"),undefined)
  assert.equal(discardable(mine,{content:"확인"},"9"),undefined)
  assert.equal(discardable({...mine,me:"B"},memo,"9"),undefined)
  assert.equal(discardable({...mine,discard:undefined},memo,"9"),undefined)
})

test("표에서는 모두 완료된 주문·상품을 강조하지 않는다",()=>{
  assert.equal(targetImportant(s,"uniq","5",false),true)
  assert.equal(targetImportant(s,"uniq","5",true),false)
  assert.equal(targetImportant(s,"uniq","9",false),true)
  assert.equal(targetImportant(s,"ol_shop_no","5",false),false)
})

test("메모 표시 단계: 고정 > 태그 > 미완료 > 완료·확인함, 열어 봐도 그대로", () => {
  const note = (extra: Partial<Note>): Note => ({ id: "n", version: 1, phone: "", messages: [], createdAt: 0, ...extra } as unknown as Note)
  const msg = (to: string[], seen: string[]) => ({ by: "B", text: "t", at: 1, seq: 1, to, seen })
  assert.equal(noteLevel(note({ important: { by: "A", at: 1 } }), "me"), "pinned")
  assert.equal(noteLevel(note({ important: { by: "A", at: 1 }, completed: { by: "A", at: 2 } } as Partial<Note>), "me"), "done")
  assert.equal(noteLevel(note({ notice: { by: "A", at: 1, seen: ["A"] } }), "me"), "notice")
  assert.equal(noteLevel(note({ notice: { by: "A", at: 1, seen: ["A", "me"] } }), "me"), "done")
  assert.equal(noteLevel(note({ messages: [msg(["me"], [])] }), "me"), "mention")
  assert.equal(noteLevel(note({ messages: [msg(["me"], ["me"])] }), "me"), "done")
  assert.equal(noteLevel(note({ messages: [msg(["other"], [])] }), "me"), "open")
  const s: MemoFlags = { ready: true, flags: [], names: {}, me: "me",
    notes: [note({ id: "x", link: { uniq: "7" }, messages: [msg(["me"], [])] } as Partial<Note>)] }
  assert.equal(targetLevel(s, "uniq", "7", true, false), "mention")
  assert.equal(targetLevel(s, "uniq", "8", true, false), "open")
  assert.equal(targetLevel(s, "uniq", "8", true, true), "done")
  assert.equal(targetLevel(s, "uniq", "8", false, false), undefined)
})
