import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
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
    assert.throws(() => images(sign, "1:1"), /이미지 저장소 설정/)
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
