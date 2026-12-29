import { test } from "node:test"
import assert from "node:assert/strict"
import { createImageUpload } from "./image-upload"
import { fitWidth, imageTag, onlyImages, soleImage } from "./detail-image"

const file = (name: string, type = "image/png") => new File(["x"], name, { type })
const wait = (ms: number) => new Promise(done => setTimeout(done, ms))

test("먼저 끝난 순서와 관계없이 고른 순서대로 한 번에 넣는다", async () => {
  const inserted: string[] = []
  const delay: Record<string, number> = { a: 20, b: 1, c: 5, d: 1 }
  const upload = createImageUpload(async f => { await wait(delay[f.name]); return f.name }, html => { inserted.push(html) })
  await upload.add(["a", "b", "c", "d"].map(n => file(n)))
  assert.deepEqual(inserted, ["abcd"])
  assert.deepEqual([upload.view().busy, upload.view().done, upload.view().added], [false, 4, 4])
})

test("일부가 실패하면 나머지는 넣고 실패한 파일만 다시 올린다", async () => {
  const inserted: string[] = []
  let broken = true
  const upload = createImageUpload(async f => { if (f.name === "b" && broken) throw Error("거부"); return f.name }, html => { inserted.push(html) })
  await upload.add([file("a"), file("b"), file("c")])
  assert.deepEqual(inserted, ["ac"])
  assert.deepEqual(upload.view().failed.map(f => [f.file.name, f.message]), [["b", "거부"]])
  broken = false
  await upload.retry()
  assert.deepEqual(inserted, ["ac", "b"])
  assert.deepEqual([upload.view().failed.length, upload.view().added], [0, 1])
})

test("올리는 중에 더 넣은 파일도 빠뜨리지 않는다", async () => {
  const inserted: string[] = []
  const upload = createImageUpload(async f => { await wait(5); return f.name }, html => { inserted.push(html) })
  const first = upload.add([file("a")])
  await upload.add([file("b"), file("c")])
  assert.equal(upload.view().total, 3)
  await first
  assert.deepEqual(inserted, ["a", "bc"])
  assert.deepEqual([upload.view().busy, upload.view().done, upload.view().added], [false, 3, 3])
})

test("편집기가 닫히면 넣지 못한 이미지를 모두 실패로 알린다", async () => {
  const upload = createImageUpload(async f => f.name, () => { throw Error("닫힘") })
  await upload.add([file("a"), file("b")])
  assert.equal(upload.view().added, 0)
  assert.deepEqual(upload.view().failed.map(f => f.message), ["닫힘", "닫힘"])
})

test("큰 이미지만 폭에 맞춰 줄이고 작은 이미지는 키우지 않는다", () => {
  assert.deepEqual(fitWidth(1720, 1001, 860), { width: 860, height: 501 })
  assert.deepEqual(fitWidth(500, 300, 860), { width: 500, height: 300 })
  assert.deepEqual(fitWidth(5000, 1, 860), { width: 860, height: 1 })
})

test("이미지 파일만 있을 때 가로채고 글자가 함께 오면 원래 붙여넣기에 맡긴다", () => {
  assert.equal(onlyImages([file("a")], "", ""), true)
  assert.equal(onlyImages([file("a")], "<table></table>", ""), false)
  assert.equal(onlyImages([file("a")], "", "글자"), false)
  assert.equal(onlyImages([file("a"), file("b", "application/pdf")], "", ""), false)
  assert.equal(onlyImages([], "", ""), false)
})

test("주소를 속성 안에서 이스케이프한다", () => {
  assert(/src="https:\/\/i\.example\.com\/a\.jpg\?x=1&amp;y=&quot;" width="860"/.test(imageTag('https://i.example.com/a.jpg?x=1&y="', 860)))
})

test("드로어에서 끌어 온 이미지 한 장만 알아본다", () => {
  const tag = imageTag("https://i.example.com/a.jpg?x=1&y=2", 0)
  assert(!/width="|width:0/.test(tag))
  assert.equal(soleImage(tag), "https://i.example.com/a.jpg?x=1&y=2")
  assert.equal(soleImage(`<html><body>\r\n<!--StartFragment-->${tag}<!--EndFragment-->\r\n</body></html>`), "https://i.example.com/a.jpg?x=1&y=2")
  for (const html of ["", "<p>글</p>", tag + tag, `<p>글</p>${tag}`, `${tag}뒷글`, "<img alt=''>"]) assert.equal(soleImage(html), null)
})
