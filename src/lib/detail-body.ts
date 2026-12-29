import { movePick } from "./image-library"

/** 상세설명 본문에 들어 있는 이미지. id는 창을 닫을 때까지만 쓴다. */
export type BodyImage = { id: string; url: string; width: number; height: number }
export type BodyView = {
  /** source: HTML 소스를 직접 고치는 중이라 커서 자리에 넣기만 할 수 있다. */
  mode: "ready" | "source" | "readonly"
  images: BodyImage[]
  /** 드로어에서 한 마지막 변경을 되돌릴 수 있는지. 본문을 직접 고치면 꺼진다. */
  undo: boolean
}
type Source = { url: string; width: number }
/** 이미지 드로어가 다루는 편집기 본문. 플토 편집기 연결은 이 모양에 맞춘다. */
export type DetailBody = {
  /** 본문에 넣는 최대 폭 */
  width: number
  subscribe(listener: () => void): () => void
  view(): BodyView
  /** 저장될 본문 HTML */
  html(): string
  /** 커서 자리에 순서대로 넣는다. */
  insert(images: Source[]): void
  replace(id: string, image: Source): void
  move(from: number, to: number): void
  remove(id: string): void
  show(id: string): void
  undo(): void
}

/** 이미지 하나만 감싼 링크는 이미지와 함께 옮기고 뺀다. */
function unit(image: Element) {
  // 편집기가 이미지를 감싼 상자가 있으면 상자째 다룬다.
  let node = image.closest("[data-cke-widget-wrapper]") ?? image
  for (let up = node.parentElement; up?.tagName === "A" && up.children.length === 1 && !up.textContent?.trim(); up = node.parentElement) node = up
  return node
}

/** 이미지가 있던 자리는 그대로 두고 어느 이미지가 들어갈지만 바꾼다. 사이의 글과 표는 움직이지 않는다. */
export function moveBodyImage(images: readonly Element[], from: number, to: number) {
  const units = images.map(unit)
  const next = movePick(units, from, to)
  if (next === units) return false
  const marks = units.map((node) => {
    const mark = node.ownerDocument.createComment("")
    node.replaceWith(mark)
    return mark
  })
  marks.forEach((mark, i) => mark.replaceWith(next[i]))
  return true
}

/** 이미지를 빼고, 그 때문에 비게 된 문단도 함께 지운다. */
export function removeBodyImage(image: Element) {
  const node = unit(image)
  const block = node.parentElement
  node.remove()
  if (block && ["P", "CENTER"].includes(block.tagName) && !block.textContent?.trim() && !block.querySelector("img,table,iframe,video,hr")) block.remove()
}

/** 보관함에 없는 이미지는 주소의 파일 이름으로 부른다. */
export function fileName(url: string) {
  if (!/^(https?:)?\/\//.test(url)) return "이름 없는 이미지"
  const name = url.split(/[?#]/)[0].split("/").pop() ?? ""
  try { return decodeURIComponent(name) || "이름 없는 이미지" } catch { return name }
}
