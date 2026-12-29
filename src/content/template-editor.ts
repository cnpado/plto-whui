/*
 * 템플릿 창의 머리말·꼬리말에 플토와 같은 편집기(CKEditor 4)를 띄운다.
 * 이 편집기는 Shadow DOM 안에서 동작하지 않는다. 편집기는 바깥 요소의 자식으로 두고 slot으로 창 안에 보인다.
 */
import { editorBody } from "@/bridge/editor-body"
import type { TemplateEditorMount } from "@/lib/detail-template"
import type { LibraryImage } from "@/lib/image-library"
import { takeImages } from "./editor-paste"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any
let seq = 0
// 편집기가 창의 절반 폭이라 자주 쓰는 도구만 둔다. 이미지는 드로어에서 넣는다.
const TOOLBAR = [
  ["Source", "Undo", "Redo"], ["Bold", "Italic", "Underline", "Strike", "RemoveFormat"], ["TextColor", "BGColor"],
  ["JustifyLeft", "JustifyCenter", "JustifyRight"], ["NumberedList", "BulletedList"], ["Link", "Unlink", "Table", "HorizontalRule"], ["Font", "FontSize"],
]

export function templateEditor(width: number, library: () => { find: (url: string) => LibraryImage | undefined; used: (urls: string[]) => void }, canUpload: () => boolean): TemplateEditorMount {
  return (host, { label, html, changed, focused, files }) => {
    const CK = (window as Any).CKEDITOR
    const outer = (host.getRootNode() as ShadowRoot).host
    const slot = document.createElement("slot")
    const box = document.createElement("div")
    const field = document.createElement("textarea")
    box.slot = slot.name = `template-editor-${++seq}`
    box.style.cssText = "position: absolute; inset: 0; overflow: hidden"
    field.value = html
    box.append(field)
    host.append(slot)
    outer.append(box)

    // 플토의 편집기 설정과 같게 두어 같은 HTML을 같은 결과로 저장한다. 높이와 도구만 다르다.
    const editor: Any = CK.replace(field, {
      allowedContent: true, fillEmptyBlocks: false, autoParagraph: false, extraPlugins: "forms", title: label,
      font_names: `나눔고딕/나눔고딕, NanumGothic, Nanum Gothic; 맑은고딕/맑은 고딕, MalgunGothic, Malgun Gothic, malgun gothic, malgungothic; ${CK.config.font_names}`,
      removePlugins: "resize,elementspath,maximize", toolbar: TOOLBAR,
    })
    const direct = editorBody(editor, width, () => {})
    /** 편집기는 여는 것만으로 HTML을 다듬는다. 고치지 않았으면 원래 HTML을 그대로 돌려준다. */
    let opened: string | null = null
    let disposed = false
    function current() {
      if (opened === null || editor.status !== "ready") return html
      const data: string = editor.getData()
      return data === opened ? html : data
    }
    const check = () => { if (opened !== null && current() !== html) changed() }
    const fit = () => { if (editor.status === "ready" && box.offsetHeight) editor.resize(null, box.offsetHeight) }
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    editor.on("instanceReady", () => {
      if (disposed) return editor.destroy(true)
      editor.container.setStyles({ border: "0", "box-shadow": "none" })
      opened = editor.getData()
      fit()
    })
    editor.on("change", check)
    // 소스 보기에서는 change가 오지 않는다.
    editor.on("mode", () => { if (editor.mode === "source") editor.editable().attachListener(editor.editable(), "input", check) })
    editor.on("focus", focused)
    const insert = (images: LibraryImage[]) => { direct.insert(images); library().used(images.map((i) => i.url)) }
    takeImages(editor, {
      find: (url) => library().find(url),
      insert(image) { focused(); direct.touch(); insert([image]) },
      files(list) {
        if (!canUpload()) return false
        focused()
        direct.touch()
        files(list)
        return true
      },
    })
    return {
      ...direct,
      html: current,
      insert,
      replace(id, image) { direct.replace(id, image); library().used([image.url]) },
      dispose() {
        disposed = true
        observer.disconnect()
        direct.dispose()
        if (editor.status === "ready") editor.destroy(true)
        box.remove()
        slot.remove()
      },
    }
  }
}
