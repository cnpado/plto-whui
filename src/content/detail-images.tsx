import { createPortal } from "react-dom"
import { detailImageWidth, uploadDetailImage } from "@/bridge/detail-images"
import { onlyImages } from "@/lib/detail-image"
import { createImageUpload, type ImageUpload } from "@/lib/image-upload"
import { DetailImageBar } from "@/ui/DetailImageBar"

type Any = any
type Entry = { host: HTMLElement; upload: ImageUpload; key: string; off: () => void }
/** 스크립트로 넣은 내용은 입력 이벤트가 없다. 닫기 전에 물을 수 있도록 dialog-edits.ts에 알린다. */
export const EDITED = "whui:edited"
// 플토는 편집기가 바뀐 뒤 0.1초 후에 저장할 값을 갱신한다. 그 전에 저장 버튼을 풀지 않는다.
const MODEL_DELAY = 200

function insertInto(editor: Any, panel: HTMLElement, html: string, touched: boolean) {
  const box: HTMLElement | undefined = editor.container?.$
  if (!box?.isConnected || editor.readOnly) throw Error("편집기가 닫혀 이미지를 넣지 못했습니다.")
  const active = document.activeElement
  if (editor.mode === "source") {
    const area = editor.editable().$ as HTMLTextAreaElement
    area.setRangeText(html, area.selectionStart, area.selectionEnd, "end")
    editor.fire("change")
  } else if (editor.mode === "wysiwyg") {
    // 한 번도 누르지 않은 편집기에는 커서가 없으므로 맨 뒤에 넣는다.
    if (!touched) {
      const range = editor.createRange()
      range.moveToElementEditEnd(editor.editable())
      range.select()
    }
    editor.insertHtml(html)
    // 올리는 동안 다른 칸을 입력하고 있었다면 그 자리로 돌려보낸다.
    if (active instanceof HTMLElement && active.matches("input,textarea,select") && !box.contains(active)) active.focus()
  } else throw Error("편집기가 준비되지 않았습니다. 다시 시도해 주세요.")
  panel.dispatchEvent(new CustomEvent(EDITED))
  return new Promise<void>(done => setTimeout(done, MODEL_DELAY))
}

/** 상품 상세 창의 상세설명 편집기마다 이미지 넣기 줄을 붙인다. 저장소가 준비되지 않았으면 아무것도 바꾸지 않는다. */
export function detailImages(panel: HTMLElement, container: HTMLElement, changed: () => void) {
  const entries = new Map<Any, Entry>()
  const css = (container.getRootNode() as ShadowRoot).querySelector("style")
  let width: number | undefined
  let disposed = false
  let asked = false
  let seq = 0

  function attach(editor: Any, box: HTMLElement): Entry {
    const host = document.createElement("div")
    const root = host.attachShadow({ mode: "open" })
    if (css) root.append(css.cloneNode(true))
    box.before(host)
    let touched = editor.focusManager?.hasFocus === true
    const upload = createImageUpload(file => uploadDetailImage(file, width!), html => insertInto(editor, panel, html, touched))
    const listeners = [
      editor.on("focus", () => { touched = true }),
      editor.on("mode", changed),
      editor.on("readOnly", changed),
      // 끌어 놓기도 paste로 온다. 편집기가 그림을 본문에 통째로 넣기(base64) 전에 받는다.
      editor.on("paste", (event: Any) => {
        const transfer = event.data.dataTransfer
        const files: File[] = Array.from({ length: transfer?.getFilesCount?.() ?? 0 }, (_, i) => transfer.getFile(i)).filter(Boolean)
        if (editor.readOnly || !onlyImages(files, transfer.getData("text/html") || "", transfer.getData("text/plain") || "")) return
        event.cancel()
        touched = true
        void upload.add(files)
      }, null, null, 0),
    ]
    const unsubscribe = upload.subscribe(changed)
    return { host, upload, key: String(++seq), off() {
      unsubscribe()
      for (const listener of listeners) listener?.removeListener()
      host.remove()
    } }
  }

  return {
    busy: () => [...entries.values()].some(entry => entry.upload.view().busy),
    render() {
      const editors: Any[] = Object.values((window as Any).CKEDITOR?.instances ?? {})
        .filter((editor: Any) => editor.container?.$ && panel.contains(editor.container.$))
      if (editors.length && !asked) {
        asked = true
        void detailImageWidth().then(value => {
          if (disposed || !value) return
          width = value
          changed()
        })
      }
      if (!width) return null
      for (const [editor, entry] of entries) {
        if (editors.includes(editor) && entry.host.nextElementSibling === editor.container.$) continue
        entry.off()
        entries.delete(editor)
      }
      for (const editor of editors) if (!entries.has(editor)) entries.set(editor, attach(editor, editor.container.$))
      return Array.from(entries, ([editor, { host, upload, key }]) =>
        createPortal(<DetailImageBar upload={upload} disabled={editor.readOnly === true}/>, host.shadowRoot!, "images-" + key))
    },
    dispose() {
      disposed = true
      for (const entry of entries.values()) entry.off()
      entries.clear()
    },
  }
}
