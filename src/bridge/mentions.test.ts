import { test } from "node:test"
import assert from "node:assert/strict"
import { newMentions, pendingMentions } from "./mentions"
import type { Feed } from "./team-memos"

test("공동 메모에서 나를 호출한 미확인 메시지만 알린다",()=>{
  const message = {seq:1,by:"staff",to:["me"],seen:[],text:"@me 확인",at:1}
  const feed:Feed = {me:"me",staff:["me","staff"],names:{},logins:{},notes:[{
    id:"note",version:1,created:1,updated:1,auto:false,compare:false,name:"",phone:"",
    messages:[message,{...message,seq:2,to:[]},{...message,seq:3,to:["other"]},
      {...message,seq:4,seen:["me"]},{...message,seq:5,by:"me"}],
  }]}
  assert.deepEqual(pendingMentions(feed),["note:1"])
  feed.notes[0].messages[0].seen.push("me")
  assert.deepEqual(pendingMentions(feed),[])
})

test("다른 탭에서 알린 멘션은 건너뛰고 같은 메모의 새 멘션은 다시 알린다",()=>{
  assert.deepEqual(newMentions(["n:1","n:2","n:2"],["n:1"]),["n:2"])
  assert.deepEqual(newMentions(["n:1"],["n:1","n:2"]),[])
})
