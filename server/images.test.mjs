import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { createStore, imageGateway } from "./memos.mjs"

const config = { accountId:"a".repeat(32), bucket:"demo", publicBaseUrl:"https://img.example.com/", accessKeyId:"demo-id", secretAccessKey:"demo-secret" }
const sha256 = createHash("sha256").update("demo").digest("hex")
const sign = { op:"image.sign", sha256, size:1234, type:"image/jpeg" }
const setup = (value, now) => {
  const file = join(mkdtempSync(join(tmpdir(), "whui-image-")), "r2.json")
  if (value) writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value))
  return imageGateway(file, now)
}

test("설정이 없거나 잘못되면 준비되지 않은 것으로 알리고 서명하지 않는다", () => {
  for (const value of [undefined, "{", { ...config, publicBaseUrl:"http://img.example.com" }, { ...config, bucket:"../x" }, { ...config, secretAccessKey:"" }]) {
    const images = setup(value)
    assert.equal(images({ op:"image.config" }, "1:1").ready, false)
    assert.throws(() => images(sign, "1:1"), /이미지 저장소를 연결/)
  }
  assert.deepEqual(setup(config)({ op:"image.config" }, "1:1"), { ready:true, width:860 })
})

test("파일 하나에만 쓰는 업로드 요청을 돌려주고 비밀 키는 내보내지 않는다", () => {
  const result = setup(config, () => Date.UTC(2026, 0, 2, 3, 4, 5))(sign, "1:1")
  assert.equal(result.url, "https://img.example.com/whui/" + sha256.slice(0, 32) + ".jpg")
  assert.equal(result.upload, "https://" + config.accountId + ".r2.cloudflarestorage.com/demo/whui/" + sha256.slice(0, 32) + ".jpg")
  assert.equal(result.headers["x-amz-content-sha256"], sha256)
  assert.match(result.headers.authorization, /SignedHeaders=cache-control;content-length;content-type;host;x-amz-content-sha256;x-amz-date, Signature=[a-f0-9]{64}$/)
  assert.ok(!JSON.stringify(result).includes(config.secretAccessKey))
})

test("형식, 크기, 해시와 하루 업로드 수를 제한한다", () => {
  let now = Date.UTC(2026, 0, 2)
  const images = setup(config, () => now)
  for (const bad of [{ type:"image/svg+xml" }, { type:"text/html" }, { size:0 }, { size:10_000_001 }, { size:"9" }, { sha256:"../a" }])
    assert.throws(() => images({ ...sign, ...bad }, "1:1"), { status:400 })
  for (let i = 0; i < 300; i++) images(sign, "1:1")
  assert.throws(() => images(sign, "1:1"), /300장/)
  assert.ok(images(sign, "1:2").url)
  now += 86400000
  assert.ok(images(sign, "1:1").url)
})

test("등록된 직원만 업로드 주소를 받는다", t => {
  const users = { "1:1":{ id:"alice", hash:createHash("sha256").update("alice").digest("hex") } }
  const store = createStore(":memory:", users, undefined, undefined, undefined, undefined, undefined, setup(config))
  t.after(() => store.close())
  assert.ok(store.handle("1:1", "alice", sign).url)
  assert.throws(() => store.handle("1:1", "wrong", sign), { status:403 })
  assert.throws(() => store.handle("1:9", "", { ...sign, profile:{ login:"x" } }), { status:403 })
})

// R2와 공개 주소를 흉내 낸다. 실제로 연결하지 않는다.
function fakeR2({ put = 200, open = true, cors = true, allow } = {}) {
  let stored
  const calls = []
  const transport = async (url, { method = "GET", headers = {}, body } = {}) => {
    calls.push([method, String(url), headers])
    if (method === "PUT") { stored = body; return new Response("", { status:put }) }
    if (method === "OPTIONS") return new Response(null, { status:cors ? 204 : 403, headers:cors ? {
      "access-control-allow-origin":"https://app.playauto.io", "access-control-allow-methods":"PUT",
      "access-control-allow-headers":allow ?? headers["access-control-request-headers"] } : {} })
    return open ? new Response(stored) : new Response("", { status:404 })
  }
  return { transport, calls }
}
function store(r2) {
  const file = join(mkdtempSync(join(tmpdir(), "whui-image-")), "r2.json")
  return { file, images:imageGateway(file, Date.now, r2.transport) }
}

test("올리기, 공개 주소, CORS를 확인한 뒤 저장하고 비밀 키는 보여 주지 않는다", async () => {
  const r2 = fakeR2()
  const { file, images } = store(r2)
  assert.deepEqual(images.status(), { configured:false })
  let authorized = 0
  await images.save({ ...config, bucket:" demo ", detailWidth:900 }, () => { authorized++ })
  assert.equal(authorized, 1)
  assert.deepEqual(r2.calls.map(c => c[0]), ["PUT", "GET", "OPTIONS"])
  assert.deepEqual(images.status(), { configured:true, accountId:config.accountId, bucket:"demo",
    publicBaseUrl:"https://img.example.com", detailWidth:900, key:"o-id" })
  assert.deepEqual(images({ op:"image.config" }, "1:1"), { ready:true, width:900 })
  assert.deepEqual(readdirSync(dirname(file)), ["r2.json"])
})

test("확인에 실패하면 이유를 알리고 기존 설정을 그대로 둔다", async () => {
  for (const [options, reason] of [[{ put:403 }, /키를 거부/], [{ put:404 }, /버킷을 찾을 수/], [{ put:500 }, /HTTP 500/],
    [{ open:false }, /공개 주소/], [{ cors:false }, /CORS/], [{ allow:"content-type" }, /CORS/]]) {
    const { file, images } = store(fakeR2(options))
    writeFileSync(file, JSON.stringify(config))
    const before = readFileSync(file, "utf8")
    await assert.rejects(images.save({ ...config, bucket:"other" }, () => {}), reason)
    assert.equal(readFileSync(file, "utf8"), before)
    assert.deepEqual(readdirSync(dirname(file)), ["r2.json"])
  }
  const { file, images } = store(fakeR2())
  await assert.rejects(images.save(config, () => { throw Object.assign(new Error("관리 권한이 변경"), { status:400 }) }), /관리 권한/)
  assert.deepEqual(readdirSync(dirname(file)), [])
})

test("키를 비우면 저장된 키를 쓰되 다른 계정에는 쓰지 않는다", async () => {
  const { file, images } = store(fakeR2())
  await images.save(config, () => {})
  const blank = { ...config, accessKeyId:"", secretAccessKey:"" }
  await images.save({ ...blank, detailWidth:1000 }, () => {})
  const saved = JSON.parse(readFileSync(file, "utf8"))
  assert.deepEqual([saved.secretAccessKey, saved.detailWidth], [config.secretAccessKey, 1000])
  await assert.rejects(images.save({ ...blank, accountId:"b".repeat(32) }, () => {}), /Access Key ID/)
  await assert.rejects(images.save({ ...blank, accessKeyId:"new-id" }, () => {}), /Secret Access Key/)
})

test("관리자만 저장소를 바꾸고 상태를 본다", async t => {
  const { images } = store(fakeR2())
  const db = createStore(":memory:", {}, undefined, "1", undefined, undefined, undefined, images)
  t.after(() => db.close())
  const call = (account, login, op, data = {}, local = false) => db.handle(account, "", { op, profile:{ login, name:login }, ...data }, local)
  call("1:1", "boss", "list")
  call("1:2", "staff", "list")
  call("1:1", "boss", "admin.grant", { target:"1:1", login:"boss" }, true)
  assert.throws(() => call("1:2", "staff", "admin.imageSave", { store:config }), { status:403 })
  assert.equal(call("1:1", "boss", "admin.status").images.configured, false)
  const result = await call("1:1", "boss", "admin.imageSave", { store:config })
  assert.equal(result.images.bucket, "demo")
  assert.ok(!JSON.stringify(result).includes(config.secretAccessKey))
})

// 저장소 목록은 두 쪽으로 나눠 주고, 시험 이미지와 다른 이름의 파일도 섞는다.
const oldId = "0123456789abcdef0123456789abcdef.jpg", gifId = "f".repeat(32) + ".gif"
const probeId = createHash("sha256").update(Buffer.from("R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==", "base64")).digest("hex").slice(0, 32) + ".gif"
const item = id => "<Contents><Key>whui/" + id + "</Key><LastModified>2026-12-01T00:00:00.000Z</LastModified></Contents>"
function library(t, transport) {
  const file = join(mkdtempSync(join(tmpdir(), "whui-image-")), "r2.json")
  writeFileSync(file, JSON.stringify(config))
  const db = createStore(":memory:", {}, undefined, "1", undefined, undefined, undefined, imageGateway(file, Date.now, transport))
  t.after(() => db.close())
  const call = (op, data = {}, account = "1:1", login = "boss") => db.handle(account, "", { op, profile:{ login, name:login }, ...data })
  call("list")
  return { call, file }
}
const add = { sha256, type:"image/jpeg", name:"배송 안내", purpose:"detail", brand:"예시", product:"예시 상품", code:"P-1", width:860, height:500 }

test("이전에 올린 이미지를 저장소에서 찾아 용도 없이 보관함에 넣는다", async t => {
  const calls = []
  const { call } = library(t, async (url, { headers }) => {
    calls.push(String(url))
    assert.match(headers.authorization, /SignedHeaders=host;x-amz-content-sha256;x-amz-date,/)
    return new Response(calls.length === 1 ? item(oldId) + item(probeId) + "<Contents><Key>whui/etc.txt</Key></Contents><NextContinuationToken>a+b/c=</NextContinuationToken>" : item(gifId))
  })
  const { images } = await call("image.list")
  assert.deepEqual(images.map(i => [i.id, i.purpose, i.by, i.added]), [[oldId, null, "", Date.UTC(2026, 11, 1)], [gifId, null, "", Date.UTC(2026, 11, 1)]])
  assert.equal(images[0].url, "https://img.example.com/whui/" + oldId)
  assert.ok(calls[0].endsWith("/demo?list-type=2&prefix=whui%2F"))
  assert.ok(calls[1].endsWith("/demo?continuation-token=a%2Bb%2Fc%3D&list-type=2&prefix=whui%2F"))
  // 한 시간 안에는 저장소를 다시 훑지 않고, 정리한 내용도 덮어쓰지 않는다.
  call("image.update", { ids:[oldId], patch:{ name:"크기표", purpose:"guide" } })
  assert.equal((await call("image.list")).images[0].name, "크기표")
  assert.equal(calls.length, 2)
  assert.deepEqual(call("image.size", { id:oldId, width:700, height:300 }).images[0].width, 700)
  assert.deepEqual(call("image.size", { id:oldId, width:9, height:9 }).images[0].width, 700)
})

test("저장소 목록을 읽지 못해도 보관한 이미지는 보이고, 연결이 없어도 꺼내 쓴다", async t => {
  const { call, file } = library(t, async () => new Response("", { status:403 }))
  assert.deepEqual(await call("image.list"), { images:[], sets:[] })
  assert.deepEqual(call("image.config"), { ready:true, width:860, library:true })
  call("image.add", add)
  assert.equal((await call("image.list")).images.length, 1)
  writeFileSync(file, "{}")
  assert.deepEqual(call("image.config"), { ready:false, width:undefined, library:true })
  assert.throws(() => call("image.add", add), /이미지 저장소를 연결/)
})

test("올린 이미지에 이름과 대상을 남기고, 다시 올려도 정리한 내용을 지킨다", t => {
  const { call } = library(t, async () => new Response(""))
  const [image] = call("image.add", add).images
  assert.deepEqual([image.id, image.url, image.by, image.used], [sha256.slice(0, 32) + ".jpg", "https://img.example.com/whui/" + sha256.slice(0, 32) + ".jpg", "boss", 0])
  call("image.update", { ids:[image.id], patch:{ name:"교환 안내", purpose:"shipping", brand:"", product:"", hidden:true } })
  const again = call("image.add", add).images[0]
  assert.deepEqual([again.name, again.purpose, again.product, again.code, again.hidden], ["교환 안내", "shipping", "", "", false])
  assert.deepEqual([call("image.use", { ids:[image.id] }).images[0].used, call("image.use", { ids:[image.id] }).images[0].used], [1, 2])
  for (const patch of [{}, { url:"https://evil.example" }, { purpose:"etc" }, { name:" " }, { hidden:"yes" }, { used:9 }])
    assert.throws(() => call("image.update", { ids:[image.id], patch }), { status:400 })
  assert.throws(() => call("image.update", { ids:["없음"], patch:{ name:"a" } }), /찾을 수 없습니다/)
  assert.throws(() => call("image.add", { ...add, sha256:"../a" }), { status:400 })
  assert.throws(() => call("image.drop", {}), { status:400 })
  assert.throws(() => call("image.list", {}, "1:9", "stranger"), { status:403 })
})

test("세트는 고른 순서를 지키고 이름이 겹치지 않는다", t => {
  const { call } = library(t, async () => new Response(""))
  const a = call("image.add", add).images[0].id
  const b = call("image.add", { ...add, sha256:"b".repeat(64) }).images[0].id
  const { sets } = call("image.set", { name:"기본 안내", images:[b, a] })
  assert.deepEqual([sets[0].name, sets[0].images], ["기본 안내", [b, a]])
  assert.throws(() => call("image.set", { name:"기본 안내", images:[a] }), /같은 이름/)
  assert.throws(() => call("image.set", { name:"빈 세트", images:[] }), { status:400 })
  assert.deepEqual(call("image.unset", { id:sets[0].id }), { sets:[] })
  assert.throws(() => call("image.unset", { id:sets[0].id }), /이미 푼/)
})
