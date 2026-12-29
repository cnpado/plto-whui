import { test } from "node:test"
import assert from "node:assert/strict"
import type { LibraryImage } from "@/lib/image-library"
import { imageName, serverLibrary } from "./image-library"

const image = (id: string, extra: Partial<LibraryImage> = {}): LibraryImage =>
  ({ id, url: "https://i.example.com/" + id, name: id, purpose: "detail", brand: "", product: "", width: 860, height: 500, added: 1, by: "", used: 0, ...extra })
const uploaded = { url: "https://i.example.com/new", width: 860, height: 500, sha256: "a", type: "image/jpeg" }
const tick = () => new Promise(done => setTimeout(done, 0))

test("처음 열 때 한 번만 불러오고, 불러오는 사이에 올린 이미지를 잃지 않는다", async () => {
  const calls: string[] = []
  let answer = (_: unknown) => {}
  const library = serverLibrary({
    request: async (op) => { calls.push(op); return op === "image.list" ? await new Promise<any>(done => { answer = done }) : { images: [image("new")] } },
    measure: async () => ({ width: 1, height: 1 }),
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
    measure: async () => ({ width: 700, height: 300 }),
  }, () => ({ place: "detail", brand: "예시", product: "예시 상품", code: "P-1" }))
  library.open()
  await tick(); await tick()
  assert.equal(library.view().images[0].width, 700)
  await library.add("image.png", uploaded)
  assert.deepEqual(sent.at(-1), ["image.add", { sha256: "a", type: "image/jpeg", width: 860, height: 500, name: "붙여넣은 이미지", purpose: "detail", brand: "예시", product: "예시 상품", code: "P-1" }])
})

test("불러오지 못하면 이유를 보이고 다시 불러올 수 있다", async () => {
  let fail = true
  const library = serverLibrary({ request: async () => { if (fail) throw Error("연결 실패"); return { images: [], sets: [] } }, measure: async () => ({ width: 1, height: 1 }) }, () => ({ place: "detail" }))
  library.open()
  await tick()
  assert.deepEqual([library.view().status, library.view().message], ["error", "연결 실패"])
  fail = false
  library.reload()
  await tick()
  assert.equal(library.view().status, "ready")
  assert.equal(imageName("상세_01.JPG"), "상세_01")
})
