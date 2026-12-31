/* 플토 상세설명 편집기(CKEditor 4)의 본문을 이미지 드로어가 다루는 모양(lib/detail-body.ts)으로 연결한다. */
import { moveBodyImage, removeBodyImage, type BodyImage, type BodyView, type DetailBody } from "@/lib/detail-body"
import { imageTag } from "@/lib/detail-image"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any
export type EditorBody = DetailBody & {
  /** 커서 자리에 HTML을 넣는다. */
  insertHtml(html: string): void
  /** 놓은 자리처럼 편집기가 이미 커서를 옮긴 다음에 부른다. */
  touch(): void
  dispose(): void
}
// 플래시·앵커 대신 보이는 그림과 편집기 손잡이는 본문 이미지가 아니다.
const IMAGES = "img:not([data-cke-realelement],[data-cke-widget-drag-handler])"

export function editorBody(editor: Any, width: number, edited: () => void): EditorBody {
  const listeners = new Set<() => void>()
  const ids = new WeakMap<Element, string>()
  let seq = 0
  let touched = editor.focusManager?.hasFocus === true
  let working = false
  /** 마지막 변경의 앞뒤 본문. 뒤와 지금이 다르면 그 사이에 직접 고친 것이다. */
  let last: { mode: string; before: string; after: string } | null = null
  let loads: Document | undefined

  const root = (): HTMLElement | undefined => editor.mode === "wysiwyg" ? editor.editable()?.$ : undefined
  const area = () => editor.editable().$ as HTMLTextAreaElement
  const elements = () => [...root()?.querySelectorAll<HTMLImageElement>(IMAGES) ?? []]
  const idOf = (el: Element) => {
    if (!ids.has(el)) ids.set(el, String(++seq))
    return ids.get(el)!
  }
  const snapshot = (): string => editor.mode === "source" ? area().value : editor.getSnapshot()
  const read = (): BodyView => ({
    mode: editor.readOnly ? "readonly" : editor.mode === "source" ? "source" : "ready",
    undo: !!last,
    images: elements().map(el => ({ id: idOf(el), url: el.src, width: el.naturalWidth, height: el.naturalHeight })),
  })
  const same = (a: BodyImage, b: BodyImage | undefined) => !!b && a.id === b.id && a.url === b.url && a.width === b.width && a.height === b.height
  let view = read()
  function refresh() {
    const next = read()
    if (next.mode === view.mode && next.undo === view.undo && next.images.length === view.images.length && next.images.every((image, i) => same(image, view.images[i]))) return
    view = next
    listeners.forEach(l => l())
  }
  function onChange() {
    if (working) return
    const doc = root()?.ownerDocument
    if (doc && doc !== loads) {
      loads = doc
      doc.addEventListener("load", refresh, true)
    }
    if (last && (last.mode !== editor.mode || last.after !== snapshot())) last = null
    refresh()
  }
  function ready() {
    if (!editor.container?.$?.isConnected || editor.readOnly) throw Error("편집기가 닫혀 있거나 읽기 전용이라 본문을 바꾸지 못했습니다.")
    if (!["wysiwyg", "source"].includes(editor.mode) || !editor.editable()) throw Error("편집기가 준비되지 않았습니다. 다시 시도하세요.")
  }
  /** 편집기의 실행 취소(Ctrl+Z)에도 한 번의 변경으로 남기고, 플토가 저장할 값을 갱신하게 한다. */
  function commit(run: () => void) {
    working = true
    try {
      editor.fire("saveSnapshot")
      run()
      editor.fire("saveSnapshot")
      editor.fire("change")
    } finally { working = false }
  }
  function change(run: () => void) {
    ready()
    const { mode } = editor
    const before = snapshot()
    try {
      commit(run)
      last = { mode, before, after: snapshot() }
    } finally { onChange() }
    edited()
  }
  function find(id: string) {
    const el = elements().find(el => ids.get(el) === id)
    if (!el) throw Error("본문이 바뀌었습니다. 이미지를 다시 고르세요.")
    return el
  }
  function reveal(el: Element) {
    const win = el.ownerDocument.defaultView
    if (!win) return
    win.scrollTo({ top: win.scrollY + el.getBoundingClientRect().top - 16, behavior: "smooth" })
    el.animate?.([{ outline: "4px solid #3b82f6", outlineOffset: "-4px" }, { outline: "4px solid transparent", outlineOffset: "-4px" }], { duration: 1400, easing: "ease-in" })
  }
  function insertHtml(html: string) {
    const old = new Set<Element>(elements())
    change(() => {
      if (editor.mode === "source") return area().setRangeText(html, area().selectionStart, area().selectionEnd, "end")
      const active = document.activeElement
      // 한 번도 누르지 않은 편집기에는 커서가 없으므로 맨 뒤에 넣는다.
      if (!touched) {
        // 편집기는 처음 포커스를 받을 때 커서를 맨 앞으로 옮긴다. 먼저 포커스를 준다.
        editor.focus()
        const range = editor.createRange()
        range.moveToElementEditEnd(editor.editable())
        range.select()
      }
      editor.insertHtml(html)
      // 올리는 동안 다른 칸을 입력하고 있었다면 그 자리로 돌려보낸다.
      if (active instanceof HTMLElement && active.matches("input,textarea,select") && !editor.container.$.contains(active)) active.focus()
    })
    const first = elements().find(el => !old.has(el))
    if (first) setTimeout(() => reveal(first), 50)
  }
  const tag = (image: { url: string; width: number }) => imageTag(image.url, Math.min(image.width, width))

  const events = [
    editor.on("focus", () => { touched = true }),
    ...["change", "mode", "readOnly", "contentDom", "dataReady"].map(name => editor.on(name, onChange, null, null, 100)),
  ]
  onChange()
  return {
    width,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
    view: () => view,
    html: () => editor.getData(),
    insertHtml,
    touch() { touched = true },
    insert: images => insertHtml(images.map(tag).join("")),
    replace(id, image) {
      const old = find(id)
      const box = old.ownerDocument.createElement("div")
      box.innerHTML = tag(image)
      const next = box.firstElementChild!
      // 편집기는 저장할 때 이 속성의 주소를 쓴다.
      next.setAttribute("data-cke-saved-src", image.url)
      ids.set(next, id)
      change(() => (old.closest("[data-cke-widget-wrapper]") ?? old).replaceWith(next))
      reveal(next)
    },
    move(from, to) {
      const list = elements()
      change(() => { moveBodyImage(list, from, to) })
      if (list[from]) reveal(list[from])
    },
    remove(id) {
      const el = find(id)
      change(() => removeBodyImage(el))
    },
    show(id) { reveal(find(id)) },
    undo() {
      ready()
      if (!last || last.mode !== editor.mode || last.after !== snapshot()) {
        last = null
        refresh()
        throw Error("그 사이 본문이 바뀌어 되돌리지 않았습니다. 편집기의 실행 취소를 쓰세요.")
      }
      const { before } = last
      const win = root()?.ownerDocument.defaultView
      const top = win?.scrollY ?? 0
      commit(() => { if (editor.mode === "source") area().value = before; else editor.loadSnapshot(before) })
      win?.scrollTo({ top })
      last = null
      // 본문을 통째로 되돌리면 커서 자리가 사라진다. 다시 누르기 전에는 맨 뒤에 넣는다.
      if (editor.mode !== "source") touched = false
      onChange()
      edited()
    },
    dispose() {
      for (const event of events) event?.removeListener()
      loads?.removeEventListener("load", refresh, true)
      listeners.clear()
    },
  }
}
/** 편집기의 독립 팝업은 작업 창 뒤의 다른 요소와 함께 비활성화하지 않는다. */
export const editorTool = (element: Element) => element.matches("[class*=cke_], [id^=cke_]")
