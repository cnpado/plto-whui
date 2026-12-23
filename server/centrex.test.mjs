import test from "node:test"
import assert from "node:assert/strict"
import {mkdtempSync, readFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {DatabaseSync} from "node:sqlite"
import {createStore,phoneLines} from "./memos.mjs"

function mock() {
  const workers=[]
  return {
    workers,
    async seal(login,password) {
      assert.ok(login && password)
      return "opaque-"+workers.length
    },
    launch(secret,event,exit) {
      const worker={event,exit,secret,stopped:false}
      workers.push(worker)
      return Object.assign(()=>{worker.stopped=true},{dial:phone=>{worker.target=phone}})
    }
  }
}
const first={slot:"A",name:"온라인팀 1",login:"phone-a",password:"fixture-only",revision:0,enabled:true,accounts:["1:2"]}
test("발신은 배정된 대기 회선으로 한 번만 요청하고 모듈의 응답을 기다린다",async t=>{
  const db=new DatabaseSync(":memory:")
  const runtime=mock(),lines=phoneLines(db,runtime)
  t.after(()=>{lines.close();db.close()})
  const user="1:2"
  await lines.save(first,()=>({[user]:{login:"staff"}}))
  const worker=runtime.workers[0]
  const req={...lines.outlets(user)[0],phone:"01000000000"}
  assert.deepEqual(lines.outlets("1:3"),[])
  await assert.rejects(lines.dial(user,req))
  worker.event("online")
  await assert.rejects(lines.dial("1:3",req))
  for(const phone of ["001123456789","06012345678","01000000000\n","112"]) await assert.rejects(lines.dial(user,{...req,phone}))
  worker.event("ring")
  await assert.rejects(lines.dial(user,req))
  assert.equal(worker.target,undefined)
  worker.event("end")
  const result=lines.dial(user,req)
  await assert.rejects(lines.dial(user,req))
  assert.equal(worker.target,req.phone)
  worker.event("dial-requested")
  assert.deepEqual(await result,{requested:true})
  await assert.rejects(lines.dial(user,req))
})
const second={...first,slot:"B",name:"온라인팀 2",login:"phone-b",password:"another-test-password"}

test("관리자만 두 회선에 서로 다른 계정을 등록하고 배정 변경 시 연결을 유지한다",async t=>{
  const runtime=mock()
  const db=join(mkdtempSync(join(tmpdir(),"plto-phone-")),"test.sqlite")
  let store=createStore(db,{},undefined,"1",runtime)
  t.after(()=>store.close())
  const call=(op,data={},member=false)=>store.handle(member?"1:2":"1:1","",{op,profile:{login:member?"staff":"admin",name:"담당자"},...data},!member)
  call("list");call("list",{},true)
  call("admin.grant",{target:"1:1",login:"admin"})
  assert.throws(()=>call("admin.phones",{},true),{status:403})
  assert.throws(()=>call("admin.phoneSave",first,true),{status:403})
  const save=data=>call("admin.phoneSave",data)
  const status=()=>call("admin.phones").lines
  await assert.rejects(save({...first,accounts:["1:99"]}))
  await save(first)
  await assert.rejects(save({...second,login:first.login}))
  await save(second)
  const [a,b]=runtime.workers
  a.event("online"); b.event("online")
  a.event("ring:01000001234");b.event("ring");b.event("call")
  assert.deepEqual(status().map(l=>l.last.kind),["ring","call"])
  const incoming=()=>call("phone.incoming",{},true)
  assert.deepEqual(call("phone.incoming"),[])
  const lineA=()=>incoming().find(c=>c.slot==="A")
  const ring=lineA()
  assert.equal(ring.kind,"ring")
  assert.equal(ring.phone,"01000001234")
  assert.ok(!JSON.stringify(status()).includes(ring.phone))
  assert.deepEqual(call("phone.history"),[])
  assert.throws(()=>call("phone.answer",{id:ring.id},true))
  a.event("call")
  assert.equal(lineA().id,ring.id)
  a.event("end")
  assert.equal(lineA().kind,"end")
  assert.deepEqual(status()[0].history.map(e=>e.kind),["end","call","ring"])
  a.event("ring")
  assert.notEqual(lineA().id,ring.id)
  await assert.rejects(save(first))
  await save({...status()[0],accounts:["1:1","1:2"]})
  a.event("ring:01000001234")
  a.event("call")
  const shared=call("phone.incoming").find(c=>c.slot==="A")
  call("phone.answer",{id:shared.id},true)
  assert.throws(()=>call("phone.answer",{id:shared.id}))
  assert.ok(!call("phone.incoming").some(c=>c.id===shared.id))
  a.event("end")
  const ended=call("phone.history",{},true).find(c=>c.id===shared.id)
  assert.equal(ended.mine,true)
  assert.equal(ended.kind,"end")
  assert.ok(!readFileSync(db).toString().includes(ended.phone))
  assert.equal(runtime.workers.length,2)
  a.event("auth")
  assert.ok(a.stopped && !b.stopped)
  assert.deepEqual(status().map(l=>l.state),["auth","online"])
  assert.doesNotMatch(JSON.stringify(status()),/phone-a|fixture-only|opaque-/)
  assert.doesNotMatch(readFileSync(db).toString(),/phone-a|fixture-only/)
  store.close()
  assert.equal(b.stopped,true)
  store=createStore(db,{},undefined,"1",runtime)
  assert.equal(runtime.workers.length,3)
  assert.equal(status()[0].state,"auth")
  await assert.rejects(save(status()[0]))
  await save({...first,revision:status()[0].revision,password:"changed"})
  assert.equal(runtime.workers.length,4)
  assert.equal(runtime.workers[2].stopped,false)
  await save({...status()[0],enabled:false})
  assert.equal(runtime.workers[3].stopped,true)
})

test("회선별 네트워크 복구, 이전 연결의 지연 이벤트와 인증 오류 재시도 차단",async t=>{
  const db=new DatabaseSync(":memory:")
  const runtime=mock()
  const lines=phoneLines(db,runtime,5)
  t.after(()=>{lines.close();db.close()})
  await lines.save(first,()=>({"1:2":{login:"staff"}}))
  const [worker]=runtime.workers
  worker.event("network");worker.exit()
  await new Promise(resolve=>setTimeout(resolve,30))
  assert.equal(runtime.workers.length,2)
  runtime.workers[1].event("online")
  worker.event("auth")
  assert.equal(lines.status().lines[0].state,"online")
  runtime.workers[1].event("locked")
  await new Promise(resolve=>setTimeout(resolve,20))
  assert.equal(runtime.workers.length,2)
})

test("모듈이 없는 서버는 설정을 거부하고 메모 서비스는 유지한다",async t=>{
  const db=new DatabaseSync(":memory:")
  const lines=phoneLines(db)
  t.after(()=>{lines.close();db.close()})
  assert.equal(lines.status().ready,false)
  await assert.rejects(lines.save(first,()=>({})),/모듈/)
})
