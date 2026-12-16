import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { createStore, start } from "./memos.mjs"

const user = id => ({ id, hash: createHash("sha256").update(id).digest("hex") })
const users = { "1:1": user("alice"), "1:2": user("bob") }
const draft = { op: "create", name: "고객", phone: "010-0000-1234", text: "@bob 확인 부탁", compare: true, auto: true }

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
