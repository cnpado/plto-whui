import test from "node:test"
import assert from "node:assert/strict"
import { createHash, generateKeyPairSync, sign } from "node:crypto"
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { signedRelease, supervise } from "./manager.mjs"
import { createStore, start } from "./memos.mjs"

const user = id => ({ id, hash: createHash("sha256").update(id).digest("hex") })
const users = { "1:1": user("alice"), "1:2": user("bob") }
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
})
