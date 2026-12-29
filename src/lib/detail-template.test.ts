import { test } from "node:test"
import assert from "node:assert/strict"
import { findTemplates, othersUsing, templatePart, templateParts, templateProblem, type DetailTemplate } from "./detail-template"

const template = (no: number, extra: Partial<DetailTemplate> = {}): DetailTemplate =>
  ({ no, name: "안내 " + no, type: "기타", header: "<p>머리</p>", footer: "", applied: 0, ...extra })

test("첫 이미지와 글을 뽑고, 빈 문단만 있으면 없는 것으로 본다", () => {
  assert.deepEqual(templatePart(`<p><img alt="" src="https://img.example.com/a.jpg?x=1&amp;y=2"><img src='b.jpg'></p><p>평일&nbsp;2시 이전</p>`),
    { image: "https://img.example.com/a.jpg?x=1&y=2", images: 2, text: "평일 2시 이전" })
  assert.equal(templatePart("<p>&nbsp;<br></p>"), null)
  assert.equal(templatePart("<style>p{color:red}</style>"), null)
  assert.deepEqual(templatePart("<iframe></iframe>"), { image: "", images: 0, text: "" })
  assert.equal(templatePart(`<img data-src="x.jpg">`), null)
})

test("많이 쓰는 템플릿부터 이름과 유형으로 찾는다", () => {
  const list = [template(1, { applied: 2 }), template(2, { applied: 9, type: "공지사항" })]
  assert.deepEqual(findTemplates(list, "").map((t) => t.no), [2, 1])
  assert.deepEqual(findTemplates(list, "안내 공지").map((t) => t.no), [2])
})

test("머리말과 꼬리말 중 있는 것만 적는다", () => {
  assert.equal(templateParts(template(1)), "머리말")
  assert.equal(templateParts(template(1, { footer: "끝" })), "머리말·꼬리말")
})

test("이름, 유형, 내용이 모두 있어야 저장할 수 있다", () => {
  assert.equal(templateProblem(template(1)), "")
  assert.equal(templateProblem(template(1, { name: " " })).includes("이름"), true)
  assert.equal(templateProblem(template(1, { name: "가".repeat(30) })), "")
  assert.equal(templateProblem(template(1, { name: "가".repeat(30) + "a" })).includes("30자"), true)
  assert.equal(templateProblem(template(1, { type: "" })).includes("유형"), true)
  assert.equal(templateProblem(template(1, { header: "<p><br></p>" })).includes("머리말"), true)
})

test("함께 바뀌는 상품 수에서 지금 상품은 뺀다", () => {
  assert.equal(othersUsing(template(1, { applied: 128 }), 1), 127)
  assert.equal(othersUsing(template(1, { applied: 128 }), 2), 128)
  assert.equal(othersUsing(template(1, { applied: 0 }), 1), 0)
})
