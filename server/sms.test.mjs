import test from "node:test"
import assert from "node:assert/strict"
import {mkdtempSync,writeFileSync,readFileSync,readdirSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {smsGateway,createStore,beeperMonitor} from "./memos.mjs"

test("관리자만 Beeper 키를 검증 후 교체하고 응답과 임시 파일에 키를 남기지 않는다",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"plto-key-"))
  const file=join(dir,"beeper.token")
  const monitor=beeperMonitor(file,async(url,opts)=>{
    if(opts.method==="HEAD") return new Response()
    assert.equal(url,"http://127.0.0.1:23373/v1/accounts")
    if(opts.headers.Authorization==="Bearer invalid") return new Response(null,{status:401})
    return Response.json([{network:"Google Messages",accountID:"test"}])
  })
  const store=createStore(":memory:",{},undefined,"1",undefined,undefined,monitor)
  t.after(()=>store.close())
  const call=(op,data={},member=false)=>store.handle(member?"1:2":"1:1","",{op,profile:{login:member?"staff":"admin",name:"담당자"},...data},!member)
  call("list");call("list",{},true)
  call("admin.grant",{target:"1:1",login:"admin"})
  const save=apiKey=>call("admin.beeperSave",{apiKey})
  assert.throws(()=>call("admin.beeperSave",{apiKey:"mock-key"},true),{status:403})
  const result=await save("mock-key")
  assert.equal(result.deployment.beeper.configured,true)
  assert.equal(JSON.stringify(result).includes("mock-key"),false)
  await assert.rejects(save("invalid"),/토큰/)
  assert.equal(readFileSync(file,"utf8"),"mock-key")
  await save("new-key")
  assert.equal(readFileSync(file,"utf8"),"new-key")
  assert.deepEqual(readdirSync(dir),["beeper.token"])
})

test("Beeper 점검은 외부에 토큰을 보내지 않고 장애 후 복구와 버전을 반영한다",async()=>{
  const file=join(mkdtempSync(join(tmpdir(),"plto-monitor-")),"token")
  let status=200,network="Google Messages"
  const monitor=beeperMonitor(file,async(url,options)=>{
    if(url.startsWith("https://")) {
      assert.equal(options.method,"HEAD")
      assert.equal(options.headers,undefined)
      return new Response(null,{status:302,headers:{location:"https://beeper-desktop.download.beeper.com/builds/Beeper%20x64%204.3.110.exe"}})
    }
    assert.equal(url,"http://127.0.0.1:23373/v1/accounts")
    assert.equal(options.method,"GET")
    return Response.json([{network,accountID:"test"}],{status,headers:{"X-Beeper-Desktop-Version":"4.3.90"}})
  })
  await monitor.poll()
  assert.equal(monitor.status().api,"미설정")
  writeFileSync(file,"fake")
  await monitor.poll()
  assert.equal(monitor.status().update,true)
  const seen=monitor.status().seen
  assert.ok(seen)
  status=401
  await monitor.poll()
  assert.equal(monitor.status().alert,undefined)
  await monitor.poll()
  assert.match(monitor.status().alert,/토큰/)
  assert.equal(monitor.status().seen,seen)
  status=200
  network="other"
  await monitor.poll()
  assert.equal(monitor.status().messages,"연결 확인 필요")
  network="Google Messages"
  await monitor.poll()
  assert.equal(monitor.status().alert,undefined)
  assert.equal(monitor.status().messages,"연결됨")
})

test("담당 회선이 없으면 서버의 Beeper에 접근할 수 없다",async t=>{
  const store=createStore(":memory:",{},undefined,"1")
  t.after(()=>store.close())
  const call=op=>store.handle("1:2","",{op,profile:{login:"staff",name:"직원"}})
  call("list")
  await assert.rejects(call("sms.accounts"),/담당자/)
  await assert.rejects(call("sms.send"),/담당자/)
})

test("서버에서만 토큰을 읽고 Google Messages 1:1 상대와 중복 여부를 확인한다",async()=>{
  const file=join(mkdtempSync(join(tmpdir(),"plto-sms-")),"beeper.token")
  const accountID="internal",phoneNumber="+821000000000"
  const chat={id:"!id:test",type:"single",accountID,participants:{items:[{phoneNumber,id:"recipient"}]}}
  let count=0,sendStatus
  const sms=smsGateway(file,async(url,opts)=>{
    assert.equal(opts.headers.Authorization,"Bearer fake-token")
    assert.equal(opts.redirect,"error")
    assert.ok(url.startsWith("http://127.0.0.1:23373/v1/"))
    if(url.endsWith("/accounts")) return Response.json([{accountID,network:"Google Messages",user:{phoneNumber}},{accountID:"other",network:"WhatsApp"}])
    if(url.endsWith("/start")) {
      assert.deepEqual(JSON.parse(opts.body),{accountID,user:{phoneNumber},allowInvite:false})
      return Response.json(chat)
    }
    if(url.endsWith("/messages/1")) {
      assert.equal(opts.method,"GET")
      return Response.json({chatID:chat.id,accountID,isSender:true,sendStatus,text:"private"})
    }
    assert.ok(url.endsWith("chats/!id%3Atest/messages"))
    count++
    if(count===3) return new Response(null,{status:429})
    if(count>1) throw Error("timeout")
    return Response.json({pendingMessageID:"1",chatID:chat.id})
  })
  const list=()=>sms({op:"sms.accounts"},"1:2",()=>true)
  await assert.rejects(list(),/토큰/)
  writeFileSync(file,"fake-token")
  const items=await list()
  assert.equal(items.length,1)
  assert.deepEqual(Object.keys(items[0]),["id","label"])
  assert.notEqual(items[0].id,accountID)
  const req={op:"sms.send",phone:"010-0000-0000",sender:items[0].id,text:"가상 문자"}
  let actor=0
  const send=(args={},allowed=()=>true)=>sms({...req,...args},"1:"+(++actor),allowed)
  await assert.rejects(send({phone:"05050000000"}),/010/)
  await assert.rejects(send({sender:"other"}),/발신/)
  chat.type="group"
  await assert.rejects(send(),/대화/)
  chat.type="single"
  chat.participants.items[0].phoneNumber="01011111111"
  await assert.rejects(send(),/대화/)
  chat.participants.items[0].phoneNumber=phoneNumber
  let checks=0
  await assert.rejects(send({},()=>++checks===1),/변경/)
  assert.equal(count,0)
  const first=send()
  const owner="1:"+actor
  await assert.rejects(send(),/이미/)
  const {receipt,requested}=await first
  assert.equal(requested,true)
  const query=(extra={},user=owner)=>sms({op:"sms.status",phone:req.phone,receipt,...extra},user,()=>true)
  await assert.rejects(query({},"1:99"),/조회 기록/)
  await assert.rejects(query({phone:"01011111111"}),/조회 기록/)
  assert.equal((await query()).state,"unreported")
  sendStatus={status:"PENDING"}
  assert.equal((await query()).state,"pending")
  sendStatus={status:"SUCCESS",deliveredToUsers:["self"]}
  assert.equal((await query()).state,"sent")
  sendStatus.deliveredToUsers.push("recipient")
  assert.equal((await query({receipt:undefined})).state,"delivered")
  for(const [status,state] of [["FAIL_RETRIABLE","retryable"],["FAIL_PERMANENT","failed"]]) {
    sendStatus={status,message:"전송 오류",internalError:"private"}
    const result=await query()
    assert.deepEqual(result,{at:result.at,state,reason:"전송 오류"})
  }
  assert.equal(count,1)
  await assert.rejects(send(),/이미/)
  await assert.rejects(send({text:"test"}),/불확실/)
  assert.equal((await query({receipt:undefined},"1:"+actor)).state,"unknown")
  await assert.rejects(send({text:"test"}),/이미/)
  assert.equal(count,2)
  await assert.rejects(send({text:"retry"}),/HTTP 429/)
  assert.equal((await query({receipt:undefined},"1:"+actor)).state,"failed")
})
