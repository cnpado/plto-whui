import { test } from "node:test"
import assert from "node:assert/strict"
import { drawerImages, fitness, matchesQuery, movePick, togglePick, visibleImages, type LibraryContext, type LibraryImage } from "./image-library"

const image = (id: string, extra: Partial<LibraryImage> = {}): LibraryImage =>
  ({ id, url: "", name: id, purpose: "shipping", brand: "", product: "", width: 860, height: 400, added: 1, by: "", used: 0, ...extra })
const context: LibraryContext = { place: "detail", brand: "가람", product: "볼펜" }
const ids = (list: LibraryImage[]) => list.map((i) => i.id)

test("이 상품, 같은 브랜드, 전체 공용 순으로 추천하고 같은 순위는 최근 것부터 보인다", () => {
  const images = [
    image("공용-예전"), image("공용-최근", { lastUsed: 9 }), image("브랜드", { brand: "가람" }),
    image("상품", { purpose: "detail", brand: "가람", product: "볼펜" }),
    image("다른 브랜드", { brand: "나래" }), image("다른 상품", { product: "연필" }),
    image("대상 없는 상세", { purpose: "detail" }), image("대표", { purpose: "thumbnail" }),
    image("용도 없음", { purpose: null }), image("숨김", { hidden: true }),
  ]
  assert.deepEqual(ids(visibleImages(images, "suggested", "", context)), ["상품", "브랜드", "공용-최근", "공용-예전"])
  assert.deepEqual(ids(visibleImages(images, "suggested", "", { ...context, place: "slot" })), ["대표"])
  assert.deepEqual(ids(visibleImages(images, "untagged", "", context)), ["용도 없음"])
  assert.deepEqual(ids(visibleImages(images, "hidden", "", context)), ["숨김"])
  assert.equal(visibleImages(images, "all", "", context).length, 9)
})

test("이름, 용도, 브랜드를 섞어 찾는다", () => {
  const row = image("추석 안내", { brand: "가람" })
  assert.equal(matchesQuery(row, "가람 배송"), true)
  assert.equal(matchesQuery(row, "나래 배송"), false)
  assert.equal(matchesQuery(image("공지"), "전체 공용"), true)
  assert.equal(matchesQuery(row, "  "), true)
})

test("누른 순서대로 고르고 한 장만 넣는 자리에서는 바꾼다", () => {
  assert.deepEqual(togglePick(["a", "b"], "c"), ["a", "b", "c"])
  assert.deepEqual(togglePick(["a", "b"], "a"), ["b"])
  assert.deepEqual(togglePick(["a"], "b", 1), ["b"])
  assert.deepEqual(togglePick(["a", "b"], "c", 2), ["a", "b"])
})

test("넣을 순서를 옮기고 끝에서는 그대로 둔다", () => {
  assert.deepEqual(movePick(["a", "b", "c"], 2, 0), ["c", "a", "b"])
  assert.deepEqual(movePick(["a", "b", "c"], 0, 1), ["b", "a", "c"])
  assert.deepEqual(movePick(["a", "b"], 0, -1), ["a", "b"])
  assert.deepEqual(movePick(["a", "b"], 1, 2), ["a", "b"])
})

test("드로어에는 방금 올린 것, 추천, 그 밖에 최근 쓴 것을 겹치지 않게 보인다", () => {
  const images = [
    image("공용", { lastUsed: 5 }), image("올림1", { purpose: null }), image("올림2"),
    image("다른 브랜드", { brand: "나래", lastUsed: 8 }), image("다른 브랜드 예전", { brand: "나래", lastUsed: 2 }),
    image("쓴 적 없음", { brand: "나래" }), image("대표", { purpose: "thumbnail", lastUsed: 9 }), image("숨김", { hidden: true, lastUsed: 9 }),
  ]
  const { fresh, suggested, recent } = drawerImages(images, ["올림1", "올림2"], context, 1)
  assert.deepEqual([ids(fresh), ids(suggested), ids(recent)], [["올림2", "올림1"], ["공용"], ["다른 브랜드"]])
})

test("쇼핑몰마다 상품 이름이 달라도 판매자관리코드가 같으면 이 상품의 이미지로 추천한다", () => {
  const row = { id: "a", url: "", name: "상세", purpose: "detail" as const, brand: "", product: "다른 이름", code: "P-1", width: 1, height: 1, added: 1, by: "", used: 0 }
  assert.equal(fitness(row, { place: "detail", product: "이 이름", code: "P-1" }), 3)
  assert.equal(fitness({ ...row, code: "" }, { place: "detail", product: "이 이름", code: "" }), 0)
  assert.equal(fitness({ ...row, product: "" }, { place: "detail", product: "", code: "P-2" }), 0)
})
