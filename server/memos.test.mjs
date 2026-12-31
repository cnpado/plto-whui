import test from "node:test"
import assert from "node:assert/strict"
import { createHash, generateKeyPairSync, sign } from "node:crypto"
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { signedRelease, supervise } from "./manager.mjs"
import { DatabaseSync } from "node:sqlite"
import { createStore, recheckBook, start } from "./memos.mjs"

const user = id => ({ id, hash: createHash("sha256").update(id).digest("hex") })
const users = { "1:1": user("alice"), "1:2": user("bob") }

test("비공개 메모는 작성자만 읽고 변경하며 멘션과 주문 접수를 차단한다",t=>{
  const store=createStore(":memory:",users)
  t.after(()=>store.close())
  const alice=(op,data={})=>store.handle("1:1","alice",{op,...data})
  const bob=(op,data={})=>store.handle("1:2","bob",{op,...data})
  const payload={text:"개인 기록",name:"",phone:"01000000000",compare:true,important:true}
  assert.equal(alice("list").privateNotes,true)
  const n=alice("createPrivate",payload)
  const key={id:n.id,version:n.version}
  assert.equal(n.compare,false)
  assert.ok(n.important)
  assert.equal(alice("list").notes.length,1)
  assert.equal(bob("list").notes.length,0)
  for(const op of ["reply","seen","settings","deleteMessage","complete","claim"])
    assert.throws(()=>bob(op,{...key,text:"답글"}),/찾을 수 없/)
  assert.throws(()=>alice("claim",{...key,uniq:"123",number:"123"}),/비공개/)
  assert.throws(()=>alice("reply",{...key,text:"@bob 확인"}),/멘션/)
  assert.throws(()=>alice("createPrivate",{...payload,auto:true}),/비공개/)
  assert.equal(alice("reply",{...key,text:"추가 기록"}).messages.length,2)
  alice("create",payload)
  assert.equal(bob("list").notes.length,1)
})

test("전화 상담 출처는 저장과 답글, 주문 접수 완료 후에도 유지된다",t=>{
  const store=createStore(":memory:",users)
  t.after(()=>store.close())
  const call=(op,data={})=>store.handle("1:1","alice",{op,...data})
  const payload={text:"상담",name:"고객",phone:"01000000000"}
  assert.equal(call("create",{...payload,source:"phone"}).source,"phone")
  const n=call("create",payload)
  assert.equal(n.source,undefined)
  const reply=call("reply",{id:n.id,version:n.version,text:"후속 상담",source:"phone"})
  assert.equal(reply.source,"phone")
  const pending=call("claim",{id:n.id,version:reply.version,uniq:"12",number:"A1"})
  assert.equal(pending.link,undefined)
  const done=call("finish",{id:n.id,version:pending.version,uniq:"12"})
  assert.equal(done.link.number,"A1")
  assert.equal(call("list").notes.find(x=>x.id===n.id).source,"phone")
})

test("서버 PC에서만 관리자 지정, 사내 계정 자동 연결과 재시작 후 즉시 해제", t => {
  const db = join(mkdtempSync(join(tmpdir(),"memo-role-")),"db.sqlite")
  let store = createStore(db,{},undefined,"1")
  t.after(()=>store.close())
  const target = "1:2"
  const call = (account,login,op,local=false,data={}) =>
    store.handle(account,"",{op,profile:{login,name:login},...data},local)
  const local = (op,data={}) => call("1:1","alice",op,true,data)
  const remote = (op,data={}) => call(target,"bob",op,false,data)
  const grant = {target,login:"bob"}
  assert.equal(local("list").assignRoles,true)
  assert.equal(remote("list").assignRoles,false)
  assert.equal(local("admin.status").rolesOnly,true)
  assert.throws(()=>local("admin.backup"),{status:403})
  assert.throws(()=>remote("admin.grant",{...grant,local:true}),{status:403})
  assert.throws(()=>local("admin.grant",{...grant,login:"alice"}))
  assert.throws(()=>local("admin.grant",{...grant,target:"2:2"}))
  local("admin.grant",grant)
  assert.equal(remote("list").admin,true)
  assert.throws(()=>remote("admin.revoke",grant),{status:403})
  assert.throws(()=>remote("admin.disable",{target}))
  assert.throws(()=>call(target,"other","admin.status"),{status:403})
  assert.equal(call("1:3","bob","list").admin,false)
  remote("admin.disable",{target:"1:3"})
  assert.throws(()=>local("admin.grant",{...grant,target:"1:3"}))
  store.close()
  store = createStore(db,{},undefined,"1")
  assert.ok(remote("admin.backup").backup)
  local("admin.revoke",grant)
  assert.throws(()=>remote("admin.status"),{status:403})
  assert.equal(remote("list").admin,false)
  assert.equal(local("admin.grant",{target:"1:1",login:"alice"}).rolesOnly,undefined)
  assert.equal(local("admin.revoke",{target:"1:1"}).rolesOnly,true)
})

test("기존 관리자 키를 계정으로 전환하면 해제 후에도 키로 관리할 수 없다", t => {
  const target = "1:1"
  const store = createStore(":memory:",{[target]:{...user("alice"),admin:true}})
  t.after(()=>store.close())
  const call = op => store.handle(target,"",{op,target,login:"alice",profile:{login:"alice",name:"직원"}},true)
  assert.equal(call("list").admin,false)
  call("admin.grant")
  assert.equal(call("list").admin,true)
  call("admin.revoke")
  assert.throws(()=>store.handle(target,"alice",{op:"admin.status"}),{status:403})
})

test("구버전과 신버전이 함께 접속해도 내 이름을 제외한 세 명이 유지된다", t => {
  const legacy = "1042:2511"
  const store = createStore(":memory:",{[legacy]:{...user("owner"),admin:true}})
  t.after(()=>store.close())
  const list = (login,name,account=legacy) => store.handle(account,"",{op:"list",profile:{login,name}})
  const key = "1042:9"+"334062".padStart(16,"0")
  list("334061","관리자")
  list("334062","직원가",key)
  list("334063","직원나")
  const last = list("334064","직원다")
  assert.equal(last.staff.length,4)
  assert.equal(last.admin,false)
  assert.deepEqual(last.staff.filter(id=>id!==last.me).map(id=>last.names[id]).sort(),["관리자","직원가","직원나"])
  assert.equal(list("334062","직원가").me,list("334062","직원가",key).me)
  const owner = list("334061","관리자")
  assert.equal(owner.admin,false) // 기존 키를 계정 권한으로 자동 전환하지 않는다.
  const note = store.handle(legacy,"",{op:"create",name:"",phone:"",profile:{login:"334064",name:"직원다"},text:"@관리자 확인"})
  assert.equal(note.messages[0].by,last.me)
  assert.deepEqual(note.messages[0].to,[owner.me])
  store.handle(legacy,"owner",{op:"admin.disable",target:key})
  assert.throws(()=>list("334062","직원가"))
  assert.throws(()=>list("invalid","직원"))
})
const draft = { op: "create", name: "고객", phone: "010-0000-1234", text: "@bob 확인 부탁", compare: true, auto: true }

test("직원 자동 등록, 관리자 인증·이름 변경·중지·백업, 재시작 후에도 유지", t => {
  const folder = mkdtempSync(join(tmpdir(),"memo-test-"))
  const config = {...users, "1:1":{...users["1:1"],admin:true}}
  const db = join(folder,"test.sqlite")
  let store = createStore(db,config)
  t.after(()=>store.close())
  const admin = (op,args={}) => store.handle("1:1","alice",{op:"admin."+op,...args})
  const target = "1:3"
  const profile = { login:"carol", name:"직원" }
  const employee = (op="list",data={}) => store.handle(target,"",{op,profile,...data})
  assert.throws(()=>store.handle("1:1","",{op:"admin.status",profile}))
  assert.throws(()=>store.handle("1:1","bob",{op:"admin.status"}))
  assert.throws(()=>store.handle("2:3","",{op:"list",profile}))
  assert.equal(employee().admin,false)
  assert.throws(()=>employee("admin.backup"))
  assert.throws(()=>admin("disable",{target:"1:1"}))
  const by = employee().me
  assert.equal(employee().names[by],"직원")
  const saved = store.handle("1:1","alice",{...draft,text:"@직원 확인"})
  assert.deepEqual(saved.messages[0].to,[by])
  admin("rename",{target,id:"담당자"})
  assert.equal(employee().names[by],"담당자")
  admin("disable",{target})
  assert.throws(()=>employee())
  admin("backup")
  store.dailyBackup()
  assert.equal(readdirSync(join(folder,"backups")).length,1)
  store.close()
  store = createStore(db,config)
  assert.throws(()=>employee())
  admin("enable",{target})
  assert.equal(employee().me,by)
  assert.equal(employee().names[by],"담당자")
  assert.equal(employee("seen",{id:saved.id,through:1}).messages[0].seen[0],by)
  assert.ok(!JSON.stringify(admin("status")).includes(users["1:1"].hash))
})

test("서명된 상위 버전만 허용하고 변조된 코드와 버전을 거절",()=>{
  const {publicKey,privateKey} = generateKeyPairSync("ed25519")
  const version="1.2.3", code="export const ok = true"
  const signature = sign(null,Buffer.from(version+"\n"+code),privateKey).toString("base64")
  const raw = JSON.stringify({code,version,signature})
  assert.equal(signedRelease(raw,publicKey,"1.2.2").version,version)
  assert.equal(signedRelease(raw,publicKey,"1.3.0"),null)
  assert.throws(()=>signedRelease(raw.replace("true","false"),publicKey,"1.0.0"))
  assert.throws(()=>signedRelease(raw.replace("1.2.3","2.0.0"),publicKey,"1.0.0"))
})

test("서명된 업데이트를 적용하고 다음 버전이 시작에 실패하면 이전 버전으로 재시작",async t=>{
  const dir = mkdtempSync(join(tmpdir(),"memo-update-"))
  const path = join(dir,"memos.json")
  const { publicKey, privateKey } = generateKeyPairSync("ed25519")
  const updatePublicKey = join(dir,"public.pem")
  writeFileSync(updatePublicKey,publicKey.export({type:"spki",format:"pem"}))
  writeFileSync(path,JSON.stringify({users,port:0,database:join(dir,"db.sqlite"),updatePublicKey,autoUpdate:true}))
  let version = "1.0.0", code = readFileSync(new URL("./memos.mjs",import.meta.url),"utf8")
  const manager = await supervise(path,async()=>{
    const signature = sign(null,Buffer.from(version+"\n"+code),privateKey).toString("base64")
    return Response.json({version,code,signature})
  })
  t.after(()=>manager.close())
  await manager.ready
  assert.equal(manager.status.state,"적용 완료")
  version = "1.0.1"
  code = "process.exit(1)"
  await manager.check()
  assert.equal(manager.status.state,"적용 실패 · 기존 버전 유지")
  assert.equal(readFileSync(join(dir,"versions","active"),"utf8"),"1.0.0")
  assert.equal(readdirSync(join(dir,"backups")).length,2)
})

test("직원 인증, 공개 대화, 멘션 확인과 동시 접수 방지", t => {
  const store = createStore(":memory:", users)
  t.after(store.close)
  const a = req => store.handle("1:1","alice",req)
  const b = req => store.handle("1:2","bob",req)
  assert.throws(() => store.handle("1:2","alice",{op:"list"}))
  assert.throws(() => a({...draft,text:"@unknown 요청"}))
  const { id, version } = a(draft)
  assert.deepEqual(b({op:"list"}).notes[0].messages[0].to, ["bob"])
  const reply = a({op:"reply",id,version,text:"다시 @bob 확인"})
  const seen = b({op:"seen",id,through:1})
  assert.deepEqual(seen.messages.map(m=>m.seen), [["bob"],[]])
  const claim = { op:"claim", id, version:reply.version, number:"A-1", uniq:"101", auto:true }
  const claimed = b(claim)
  assert.throws(() => a(claim))
  assert.throws(() => a({...claim,version:claimed.version}))
  assert.throws(() => b({op:"finish", id, version:claimed.version, uniq:"102"}))
  assert.equal(a({op:"finish", id, version:claimed.version, uniq:"101"}).link.by,"bob")
  assert.equal(b({op:"list"}).notes.length,1)
})

test("주문에 접수한 메모는 작성자나 접수한 직원만 사내 기록에서 지운다", t => {
  const store = createStore(":memory:",{...users,"1:3":user("carol")})
  t.after(()=>store.close())
  const a = req => store.handle("1:1","alice",req)
  const b = req => store.handle("1:2","bob",req)
  const c = req => store.handle("1:3","carol",req)
  assert.equal(a({op:"list"}).receiptDeletion,true)
  const linked = () => {
    const {id} = a({op:"create",text:"상담",name:"고객",phone:"01000000000",source:"phone"})
    const remove = {op:"discard",id,uniq:"12"}
    assert.throws(()=>a(remove),/접수된/)
    b({op:"claim",id,version:1,uniq:"12",number:"A1"})
    assert.throws(()=>a(remove),/접수된/)
    b({op:"finish",id,version:2,uniq:"12"})
    return remove
  }
  const first = linked()
  assert.throws(()=>c(first),/작성하거나/)
  assert.throws(()=>a({...first,uniq:"13"}),/접수된/)
  assert.equal(a(first).deleted,true)
  assert.throws(()=>a(first),/찾을 수 없/)
  assert.equal(b(linked()).deleted,true)
  assert.equal(a({op:"list"}).notes.length,0)
})

test("같은 연락처의 여러 메모는 직접 접수만 허용", t => {
  const store = createStore(":memory:",users)
  t.after(store.close)
  const a = req => store.handle("1:1","alice",req)
  const {id,version} = a(draft)
  a(draft)
  const claim = {op:"claim",id,version,number:"A",uniq:"1"}
  assert.throws(() => a({...claim,auto:true}))
  assert.equal(a(claim).pending.uniq,"1")
})

test("서버는 회사 혼용과 평문 사내망 바인딩을 거절하고 출처를 검사한다", async t => {
  assert.throws(() => createStore(":memory:", {...users, "2:3":user("eve")}))
  assert.throws(() => start({host:"0.0.0.0",users,database:":memory:"}))
  const server = start({port:0, users, database:":memory:"})
  await new Promise(resolve => server.once("listening",resolve))
  t.after(() => server.close())
  const call = origin => fetch("http://127.0.0.1:"+server.address().port+"/memos", {
    method:"POST",headers:{origin,authorization:"Bearer alice"},body:JSON.stringify({account:"1:1",op:"list"})})
  assert.equal((await call("https://example.org")).status,403)
  assert.equal((await (await call("https://app.playauto.io")).json()).me,"alice")
  const list = async headers => (await fetch("http://127.0.0.1:"+server.address().port+"/memos", {
    method:"POST",headers:{origin:"https://app.playauto.io",...headers},
    body:JSON.stringify({account:"1:1",profile:{login:"alice",name:"직원"},op:"list",local:true})
  })).json()
  assert.equal((await list({})).assignRoles,true)
  assert.equal((await list({"x-forwarded-for":"127.0.0.1"})).assignRoles,false)
})

test("작성자만 원글과 답글을 변경하며 삭제 후 메시지 번호를 재사용하지 않는다", t => {
  const store = createStore(":memory:",users)
  t.after(()=>store.close())
  const a = req=>store.handle("1:1","alice",req)
  const b = req=>store.handle("1:2","bob",req)
  assert.equal(a({op:"list"}).messageActions,true)
  const {id,version} = a(draft)
  const edit = {op:"editMessage",id,version,seq:1,text:"변경"}
  assert.throws(()=>b(edit))
  assert.throws(()=>b({...edit,op:"deleteMessage"}))
  assert.deepEqual(a(edit).messages[0].to,[])
  assert.throws(()=>a(edit))
  const reply = b({op:"reply",id,version:2,text:"답글"})
  const remove = {op:"deleteMessage",id,seq:1,version:reply.version}
  assert.deepEqual(a(remove).messages.map(m=>m.text),["답글"])
  assert.deepEqual(b({...edit,seq:2,version:4,text:"@alice 확인"}).messages[0].to,["alice"])
  a({op:"reply",id,version:5,text:"추가"})
  a({...remove,seq:3,version:6})
  assert.equal(a({op:"reply",id,version:7,text:"추가"}).messages.at(-1).seq,4)
  a({...remove,seq:4,version:8})
  assert.equal(b({...remove,seq:2,version:9}).deleted,true)
  assert.equal(a({op:"list"}).notes.length,0)
  const other = a(draft)
  a({op:"claim",id:other.id,version:1,uniq:"111",number:"abc"})
  assert.throws(()=>a({...edit,id:other.id,version:2}))
  a({op:"finish",id:other.id,version:2,uniq:"111"})
  assert.throws(()=>a({...remove,id:other.id,version:3}))
})

test("동료가 일반 메모를 완료하고 다시 열어도 작성자 권한은 유지되고 완료한 직원의 멘션은 확인된다",t=>{
  const store=createStore(":memory:",users)
  t.after(()=>store.close())
  const a=req=>store.handle("1:1","alice",req)
  const b=req=>store.handle("1:2","bob",req)
  const {id}=a({...draft,auto:false})
  const done=b({op:"complete",id,version:1})
  assert.equal(done.completed.by,"bob")
  assert.ok(done.completed.at)
  assert.deepEqual(done.messages[0].seen,["bob"])
  assert.throws(()=>b({op:"deleteMessage",id,version:2,seq:1}))
  assert.throws(()=>a({op:"reopen",id,version:1}))
  assert.throws(()=>a({op:"claim",id,version:2,uniq:"1",number:"1"}))
  const auto=a(draft)
  assert.throws(()=>b({op:"complete",id:auto.id,version:1}))
  a({op:"claim",id:auto.id,version:1,uniq:"1",number:"1",auto:true})
  assert.equal(a({op:"reopen",id,version:2}).completed,undefined)
})

test("중요 메모는 작성하거나 나중에 표시하고 완료 전까지만 바꿀 수 있다",t=>{
  const store=createStore(":memory:",users)
  t.after(()=>store.close())
  const a=req=>store.handle("1:1","alice",req)
  const b=req=>store.handle("1:2","bob",req)
  assert.equal(a({op:"list"}).importantActions,true)
  const marked=a({...draft,auto:false,important:true})
  assert.equal(marked.important.by,"alice")
  const plain=a({...draft,auto:false})
  assert.equal(plain.important,undefined)
  assert.throws(()=>b({op:"important",id:plain.id,version:1,important:false}))
  assert.throws(()=>b({op:"important",id:plain.id,version:1,important:"yes"}))
  assert.equal(b({op:"important",id:plain.id,version:1,important:true}).important.by,"bob")
  assert.equal(a({op:"important",id:plain.id,version:2,important:false}).important,undefined)
  const done=b({op:"complete",id:marked.id,version:1})
  assert.equal(done.important,undefined)
  assert.throws(()=>a({op:"important",id:marked.id,version:2,important:true}))
  assert.equal(a({op:"reopen",id:marked.id,version:2}).important,undefined)
})

test("공지는 직원마다 확인하고 할 일과 함께 쓰지 않는다",t=>{
  const store=createStore(":memory:",users)
  t.after(()=>store.close())
  const a=req=>store.handle("1:1","alice",req)
  const b=req=>store.handle("1:2","bob",req)
  assert.equal(a({op:"list"}).notices,true)
  const plain={...draft,auto:false}
  const n=a({...plain,notice:true,important:true})
  // 올린 사람은 확인한 것으로 본다.
  assert.deepEqual([n.notice.by,n.notice.seen,n.important],["alice",["alice"],undefined])
  assert.deepEqual(b({op:"seen",id:n.id,through:1}).notice.seen,["alice","bob"])
  assert.equal(b({op:"seen",id:n.id,through:1}).notice.seen.length,2)
  assert.throws(()=>b({op:"notice",id:n.id,version:1,notice:true}))
  assert.throws(()=>b({op:"notice",id:n.id,version:1,notice:"yes"}))
  assert.throws(()=>b({op:"claim",id:n.id,version:1,uniq:"123",number:"1"}),/공지/)
  assert.throws(()=>b({...plain,op:"settings",auto:true,id:n.id,version:1}),/공지/)
  const todo=b({op:"important",id:n.id,version:1,important:true})
  assert.deepEqual([todo.important.by,todo.notice],["bob",undefined])
  // 다시 올리면 모두 새로 확인한다.
  const again=b({op:"notice",id:n.id,version:2,notice:true})
  assert.deepEqual([again.notice.seen,again.important],[["bob"],undefined])
  assert.equal(a({op:"notice",id:n.id,version:3,notice:false}).notice,undefined)
  const closed=a({...plain,notice:true})
  assert.equal(b({op:"complete",id:closed.id,version:1}).notice,undefined)
  assert.throws(()=>a({op:"notice",id:closed.id,version:2,notice:true}))
  for(const bad of [{op:"createPrivate"},{auto:true},{source:"phone"}]) assert.throws(()=>a({...plain,notice:true,...bad}),/공지/)
})

test("답글과 완료는 내 태그를 확인한 것으로 처리하고 다른 직원의 태그는 남긴다",t=>{
  const store=createStore(":memory:",users)
  t.after(()=>store.close())
  const a=req=>store.handle("1:1","alice",req)
  const b=req=>store.handle("1:2","bob",req)
  const plain={...draft,auto:false}
  const n=a({...plain,text:"@bob 확인"})
  assert.deepEqual(b({op:"list"}).notes[0].messages[0].seen,[])
  const reply=b({op:"reply",id:n.id,version:1,text:"@alice 했습니다"})
  assert.deepEqual(reply.messages.map(m=>m.seen),[["bob"],[]])
  assert.deepEqual(b({op:"complete",id:n.id,version:2}).messages[1].seen,[])
  const m=a({...plain,text:"@bob 처리"})
  assert.deepEqual(b({op:"complete",id:m.id,version:1}).messages[0].seen,["bob"])
})

test("플레이오토 메모 중요 표시는 메모 번호로 공유하고 중복 요청을 거절한다",t=>{
  const store=createStore(":memory:",users)
  t.after(()=>store.close())
  const a=req=>store.handle("1:1","alice",req)
  const b=req=>store.handle("1:2","bob",req)
  const flag={op:"flag",memo:"27150548",code:"uniq",target:"1205676835031281603"}
  assert.equal(a({op:"list"}).erpFlags,true)
  assert.deepEqual(a({op:"list"}).flags,[])
  const [saved]=a({...flag,important:true}).flags
  assert.deepEqual([saved.memo,saved.code,saved.target,saved.by],["27150548","uniq","1205676835031281603","alice"])
  assert.equal(b({op:"list"}).flags.length,1)
  assert.throws(()=>b({...flag,important:true}))
  assert.throws(()=>b({...flag,code:"order",important:false}))
  assert.throws(()=>b({...flag,memo:"x1",important:false}))
  assert.throws(()=>b({...flag,important:"no"}))
  assert.deepEqual(b({...flag,important:false}).flags,[])
  assert.throws(()=>a({...flag,important:false}))
  assert.equal(a({op:"list"}).holdFlags,true)
  assert.throws(()=>a({...flag,important:true,reason:"other"}))
  const [hold]=a({...flag,important:true,reason:"hold"}).flags
  assert.equal(hold.reason,"hold")
  assert.equal(a({...flag,important:false}).flags.length,0)
})

test("원래 화면 전환 기록은 별칭으로 저장되고 관리자 상태에 30일치가 실린다", t => {
  const owner = "1:1"
  const store = createStore(":memory:",{[owner]:{...user("owner"),admin:true},"1:2":user("bob")})
  t.after(()=>store.close())
  const ok = store.handle("1:2","bob",{op:"event",event:{kind:"table",screen:"main.order_list",title:"신규 주문",reason:"missing",note:"합포장 수정",actions:["화면: 신규 주문","표"],screenMs:4200}})
  assert.deepEqual(ok,{ok:true})
  store.handle("1:2","bob",{op:"event",event:{kind:"return",from:"table",screen:"main.order_list",title:"신규 주문",actions:[],backMs:9000}})
  assert.throws(()=>store.handle("1:2","bob",{op:"event",event:{kind:"table",screen:"bad screen!",title:"",actions:[]}}))
  assert.throws(()=>store.handle("1:2","bob",{op:"event",event:{kind:"table",screen:"main.x",title:"",actions:["a","b","c","d","e","f"]}}))
  assert.throws(()=>store.handle("1:2","wrong",{op:"event",event:{kind:"table",screen:"main.x",title:"",actions:[]}}))
  const status = store.handle(owner,"owner",{op:"admin.status"})
  assert.equal(status.fallbacks.length,2)
  const [back, first] = status.fallbacks
  assert.equal(first.reason,"missing")
  assert.equal(first.note,"합포장 수정")
  assert.equal(back.backMs,9000)
  assert.match(first.who,/^[a-f0-9]{8}$/)
  assert.notEqual(first.who,"1:2")
  assert.equal(JSON.stringify(status.fallbacks).includes("bob"),false)
})

test("주문재확인은 먼저 맡은 한 명만 담당하고 30분 뒤 풀리며 처리 기록이 남는다", () => {
  const db = new DatabaseSync(":memory:")
  const clock = { now: Date.parse("2026-12-29T15:00:00+09:00") }
  const book = recheckBook(db, () => clock.now)
  const staff = ["alice", "bob"]
  const call = (by, op, data = {}) => book({ op: "recheck." + op, id: "101", ...data }, by, staff).rechecks[0]
  assert.equal(call("alice", "take").owner.by, "alice")
  clock.now += 10 * 60000
  assert.deepEqual(call("bob", "take").owner, { by: "alice", from: undefined, minutes: 10 })
  assert.throws(() => call("bob", "done", { from: "주문재확인", to: "반품완료" }), /담당이 풀렸/)
  clock.now += 20 * 60000
  assert.equal(book.list()[0].owner, undefined)
  assert.equal(book.list()[0].released, true)
  assert.throws(() => call("alice", "later", { reason: "구매자에게 확인 중" }), /담당이 풀렸/)
  assert.equal(call("bob", "take").owner.by, "bob")
  assert.throws(() => call("bob", "later", { reason: "아무 말" }))
  assert.equal(book.list()[0].owner.by, "bob")
  assert.equal(call("bob", "later", { reason: "구매자에게 확인 중" }).later.reason, "구매자에게 확인 중")
  clock.now = Date.parse("2026-12-29T23:59:00+09:00")
  assert.ok(book.list()[0].later)
  clock.now = Date.parse("2026-12-30T00:00:00+09:00")
  assert.equal(book.list()[0].later, undefined)
  call("alice", "take")
  assert.throws(() => call("alice", "hand", { to: "nobody" }), /넘길 직원/)
  const handed = call("alice", "hand", { to: "bob" })
  assert.deepEqual([handed.owner.by, handed.owner.from], ["bob", "alice"])
  const done = call("bob", "done", { from: "주문재확인", to: "반품완료" })
  assert.equal(done.owner, undefined)
  assert.equal(done.done, 0)
  assert.deepEqual(done.log.map(l => l.kind), ["later", "hand", "done"])
  // 되돌아온 주문을 다시 맡으면 처리 표시만 지우고 기록은 남긴다.
  const again = call("alice", "take")
  assert.equal(again.done, undefined)
  assert.equal(again.log.length, 3)
  assert.equal(call("alice", "repeat", { to: "반품완료" }).later.reason, "되돌아오는 반복 건")
  clock.now += 5 * 86400000
  assert.ok(book.list()[0].later)
  clock.now += 2 * 86400000
  assert.equal(book.list()[0].later, undefined)
  assert.throws(() => book({ op: "recheck.take", id: "abc" }, "alice", staff))
  db.close()
})

test("주문재확인 요청은 등록된 직원만 쓰고 목록 응답에 담당자를 싣는다", t => {
  const store = createStore(":memory:", users)
  t.after(() => store.close())
  assert.deepEqual(store.handle("1:1", "alice", { op: "list" }).rechecks, [])
  store.handle("1:1", "alice", { op: "recheck.take", id: "7" })
  assert.equal(store.handle("1:2", "bob", { op: "list" }).rechecks[0].owner.by, "alice")
  assert.throws(() => store.handle("1:2", "wrong", { op: "recheck.take", id: "7" }))
})
