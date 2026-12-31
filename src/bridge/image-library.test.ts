import { test } from "node:test"
import assert from "node:assert/strict"
import type { LibraryImage } from "@/lib/image-library"
import { RequestError } from "@/lib/submission"
import { imageName, serverLibrary } from "./image-library"

const image = (id: string, extra: Partial<LibraryImage> = {}): LibraryImage =>
  ({ id, url: "https://i.example.com/" + id, name: id, purpose: "detail", brand: "", product: "", width: 860, height: 500, added: 1, by: "", used: 0, ...extra })
const uploaded = { url: "https://i.example.com/new", width: 860, height: 500, sha256: "a", type: "image/jpeg" }
const upload = async () => uploaded
const refresh = () => {}
const tick = () => new Promise(done => setTimeout(done, 0))

test("처음 열 때 한 번만 불러오고, 불러오는 사이에 올린 이미지를 잃지 않는다", async () => {
  const calls: string[] = []
  let answer = (_: unknown) => {}
  const library = serverLibrary({
    request: async (op) => { calls.push(op); return op === "image.list" ? await new Promise<any>(done => { answer = done }) : { images: [image("new")] } },
    measure: async () => ({ width: 1, height: 1 }), upload, refresh,
  }, () => ({ place: "detail" }))
  library.open()
  library.open()
  await library.add("새.jpg", uploaded)
  answer({ images: [image("old")], sets: [] })
  await tick()
  assert.deepEqual(calls, ["image.list", "image.add"])
  assert.deepEqual([library.view().status, library.view().images.map(i => i.id), library.view().fresh], ["ready", ["new", "old"], ["new"]])
})

test("올린 이미지에 이 상품을 적고, 크기를 모르는 이미지는 재서 남긴다", async () => {
  const sent: [string, any][] = []
  const library = serverLibrary({
    request: async (op, data: any) => {
      sent.push([op, data])
      return op === "image.list" ? { images: [image("old", { width: 0, height: 0 })], sets: [] } : { images: [image("old", { width: data.width, height: data.height })] }
    },
    measure: async () => ({ width: 700, height: 300 }), upload, refresh,
  }, () => ({ place: "detail", brand: "예시", product: "예시 상품", code: "P-1" }))
  library.open()
  await tick(); await tick()
  assert.equal(library.view().images[0].width, 700)
  await library.add("image.png", uploaded)
  assert.deepEqual(sent.at(-1), ["image.add", { sha256: "a", type: "image/jpeg", width: 860, height: 500, name: "붙여넣은 이미지", purpose: "detail", brand: "예시", product: "예시 상품", code: "P-1" }])
})

test("불러오지 못하면 이유를 보이고 다시 불러올 수 있다", async () => {
  let fail = true
  const library = serverLibrary({ request: async () => { if (fail) throw Error("연결 실패"); return { images: [], sets: [] } }, measure: async () => ({ width: 1, height: 1 }), upload, refresh }, () => ({ place: "detail" }))
  library.open()
  await tick()
  assert.deepEqual([library.view().status, library.view().message], ["error", "연결 실패"])
  fail = false
  library.reload()
  await tick()
  assert.equal(library.view().status, "ready")
  assert.equal(imageName("상세_01.JPG"), "상세_01")
})

test("덮어쓰면 확인한 판을 함께 보내고, 응답을 잃으면 서버 기록으로 확인한다", async () => {
  const sent: [string, any][] = [], refreshed: string[] = []
  let version = 1, lose = false, land = true
  const row = () => image("a.jpg", { shared: { version, previous: [] } })
  const library = serverLibrary({
    request: async (op, data: any) => {
      sent.push([op, data])
      if (op === "image.list") return { images: [version > 1 ? row() : image("a.jpg")], sets: [], canReplace: true }
      if (!lose || land) version++
      if (lose) throw new RequestError("변경 결과를 확인하지 못했습니다.")
      return { images: [row()], reach: "soon" as const }
    },
    measure: async () => ({ width: 1, height: 1 }), upload: async (_, id) => { sent.push(["upload", id]); return uploaded }, refresh: url => refreshed.push(url),
  }, () => ({ place: "detail" }))
  library.open()
  await tick()
  assert.equal(library.view().canReplace, true)
  const file = new File(["x"], "새.png", { type: "image/png" })
  assert.equal(await library.replace("a.jpg", file), "soon")
  assert.deepEqual(sent.slice(1), [["upload", "a.jpg"], ["image.replace", { sha256: "a", type: "image/jpeg", width: 860, height: 500, id: "a.jpg", version: 1 }]])
  assert.deepEqual([library.view().images[0].shared?.version, refreshed], [2, ["https://i.example.com/a.jpg"]])
  lose = true
  assert.equal(await library.restore("a.jpg", 1), "stuck")
  assert.deepEqual([sent.at(-2), library.view().images[0].shared?.version], [["image.restore", { to: 1, id: "a.jpg", version: 2 }], 3])
  land = false
  await assert.rejects(library.replace("a.jpg", file), /덮어쓰지 못했습니다/)
  const before = sent.length
  await assert.rejects(library.replace("a.jpg", new File(["x"], "움직임.gif", { type: "image/gif" })), /GIF/)
  assert.equal(sent.length, before)
})
