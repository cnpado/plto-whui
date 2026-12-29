import { test } from "node:test"
import assert from "node:assert/strict"
import { fileName, moveBodyImage, removeBodyImage } from "./detail-body"

/** 옮기기와 빼기에 쓰는 만큼만 흉내 낸 요소 */
class Node {
  parentElement: Node | null = null
  children: Node[] = []
  ownerDocument = { createComment: () => new Node("mark") }
  constructor(readonly tagName: string, kids: (Node | string)[] = [], public text = "") {
    for (const kid of kids) if (typeof kid === "string") this.children.push(this.own(new Node("text", [], kid))); else this.children.push(this.own(kid))
  }
  own(kid: Node) { kid.parentElement = this; return kid }
  get textContent(): string { return this.text + this.children.map((c) => c.textContent).join("") }
  replaceWith(next: Node) {
    const list = this.parentElement!.children
    list[list.indexOf(this)] = this.parentElement!.own(next)
    this.parentElement = null
  }
  remove() { const list = this.parentElement!.children; list.splice(list.indexOf(this), 1) }
  closest() { return null }
  querySelector() { return this.children.find((c) => /^(IMG|TABLE)/.test(c.tagName)) ?? null }
  toString(): string { return this.tagName === "text" ? this.text : `${this.tagName}(${this.children.join(",")})` }
}
const img = (n: number) => new Node("IMG" + n)
const as = (nodes: Node[]) => nodes as unknown as Element[]

test("글은 그대로 두고 이미지 자리끼리만 순서를 바꾼다. 이미지를 감싼 링크는 함께 옮긴다", () => {
  const [a, b, c] = [img(1), img(2), img(3)]
  const root = new Node("DIV", [new Node("P", [a]), new Node("P", ["글"]), new Node("TD", [new Node("A", [b])]), new Node("P", ["앞", c])])
  assert.equal(moveBodyImage(as([a, b, c]), 0, 2), true)
  assert.equal(String(root), "DIV(P(A(IMG2())),P(글),TD(IMG3()),P(앞,IMG1()))")
  assert.equal(moveBodyImage(as([b, c, a]), 0, -1), false)
  assert.equal(String(root), "DIV(P(A(IMG2())),P(글),TD(IMG3()),P(앞,IMG1()))")
})

test("빼고 나서 빈 문단은 지우고 글이나 다른 이미지가 있으면 남긴다", () => {
  const [a, b, c] = [img(1), img(2), img(3)]
  const root = new Node("DIV", [new Node("P", [new Node("A", [a])]), new Node("P", ["글", b]), new Node("TD", [c])])
  for (const node of as([a, b, c])) removeBodyImage(node)
  assert.equal(String(root), "DIV(P(글),TD())")
})

test("보관함에 없는 이미지는 파일 이름으로 부른다", () => {
  assert.equal(fileName("https://img.example.com/a/%EC%83%81%EC%84%B8_01.jpg?v=2"), "상세_01.jpg")
  assert.equal(fileName("//img.example.com/b.gif"), "b.gif")
  assert.equal(fileName("data:image/png;base64,xx"), "이름 없는 이미지")
})
