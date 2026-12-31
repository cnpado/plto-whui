import { createPortal } from "react-dom"
import { imageRequest, imageServer, measureImage, refreshImage, uploadDetailImage, type ImageServer } from "@/bridge/detail-images"
import { editorBody, type EditorBody } from "@/bridge/editor-body"
import { noLibrary, serverLibrary, type ServerLibrary } from "@/bridge/image-library"
import { productTemplate, type ProductFormSource } from "@/bridge/product-form"
import type { DetailBody } from "@/lib/detail-body"
import { imageTag } from "@/lib/detail-image"
import type { TemplateEditorMount, TemplateSource } from "@/lib/detail-template"
import type { LibraryContext, LibrarySource } from "@/lib/image-library"
import { createImageUpload, type ImageUpload } from "@/lib/image-upload"
import { LAYER } from "@/lib/layers"
import { PortalContainerContext } from "@/lib/portal"
import { DetailImageDesk } from "@/ui/DetailImageDesk"
import { takeImages } from "./editor-paste"
import { besideEditor } from "./editor-side"
import { templateEditor } from "./template-editor"

type Any = any
type Shadow = { container: HTMLElement; portal: HTMLElement }
type Entry = { bar: HTMLElement; side: ReturnType<typeof besideEditor>; row: Shadow; drawer: Shadow; upload: ImageUpload; shelve: ImageUpload; editor: EditorBody; body: DetailBody; key: string; off: () => void }
/** 스크립트로 넣은 내용은 입력 이벤트가 없다. 닫기 전에 물을 수 있도록 dialog-edits.ts에 알린다. */
export const EDITED = "whui:edited"
// 플토는 편집기가 바뀐 뒤 0.1초 후에 저장할 값을 갱신한다. 그 전에 저장 버튼을 풀지 않는다.
const MODEL_DELAY = 200
/** 이 표시가 있으면 플토의 템플릿 이름과 버튼을 숨긴다(product-form-css.ts). */
const TEMPLATE = "data-whui-template"
type Template = { source: TemplateSource; editor: TemplateEditorMount; send: (file: File) => Promise<string>; layer: HTMLElement }

/** 상품 상세 창의 상세설명 편집기마다 이미지 줄과 드로어를 붙인다. 저장소나 보관함이 없어도 본문 정리와 템플릿은 쓸 수 있다. */
export function detailImages(panel: HTMLElement, form: ProductFormSource | undefined, shadowParts: (host: HTMLElement) => Shadow, changed: () => void) {
  const entries = new Map<Any, Entry>()
  let server: ImageServer | undefined
  let library: ServerLibrary | null = null
  let shelf: LibrarySource = noLibrary("")
  let disposed = false
  let asked = false
  let seq = 0
  let template: (Template & { host: HTMLElement }) | null = null
  let known: LibraryContext = { place: "detail" }
  /** 이 창의 상품. 달라지지 않으면 같은 값을 돌려줘 추천을 다시 세지 않는다. */
  function context() {
    const { brand = "", name = "", code = "" } = form?.view() ?? {}
    if (known.brand !== brand || known.product !== name || known.code !== code) known = { place: "detail", brand, product: name, code }
    return known
  }
  async function send(file: File) {
    const image = await uploadDetailImage(file, server!.width)
    // 보관함에 기록하지 못해도 올린 이미지는 쓸 수 있다. 다음에 보관함을 열 때 저장소에서 찾는다.
    await library?.add(file.name, image).catch(() => {})
    return image
  }

  /** 상품의 템플릿. 원래 양식으로 연 창에서는 플토의 버튼을 그대로 쓴다. */
  function templates(): Template | null {
    const modal = panel.closest(".modal")
    const source = modal && productTemplate(modal)
    if (!source || !form) return null
    if (!template) {
      const host = document.createElement("div")
      host.setAttribute("data-whui-images", "")
      host.style.cssText = `position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: ${LAYER.editor}`
      document.body.append(host)
      template = {
        host,
        layer: shadowParts(host).container,
        source: { ...source, choose(no) { source.choose(no); panel.dispatchEvent(new CustomEvent(EDITED)) } },
        editor: templateEditor(server!.width, () => ({ find: url => library?.view().images.find(i => i.url === url), used: urls => library?.used(urls) }), () => server!.ready),
        send: async file => {
          const { url, width } = await send(file)
          return imageTag(url, width)
        },
      }
    }
    return template
  }

  function attach(editor: Any, box: HTMLElement): Entry {
    const bar = document.createElement("div")
    bar.setAttribute("data-whui-images", "")
    box.before(bar)
    const side = besideEditor(editor, box)
    const row = shadowParts(bar)
    const drawer = shadowParts(side.host)
    drawer.container.style.height = "100%"
    const direct = editorBody(editor, server!.width, () => panel.dispatchEvent(new CustomEvent(EDITED)))
    const body: DetailBody = {
      ...direct,
      insert(images) { direct.insert(images); library?.used(images.map(i => i.url)) },
      replace(id, image) { direct.replace(id, image); library?.used([image.url]) },
    }
    const upload = createImageUpload(async file => {
      const { url, width } = await send(file)
      return imageTag(url, width)
    }, html => {
      direct.insertHtml(html)
      return new Promise<void>(done => setTimeout(done, MODEL_DELAY))
    })
    const shelve = createImageUpload(async file => { await send(file); return "" }, () => {})
    const listeners = [
      editor.on("mode", changed),
      editor.on("readOnly", changed),
      takeImages(editor, {
        find: url => library?.view().images.find(i => i.url === url),
        insert(image) { direct.touch(); body.insert([image]) },
        files(files) {
          if (!server!.ready) return false
          direct.touch()
          void upload.add(files)
          return true
        },
      }),
    ]
    const unsubscribe = [upload.subscribe(changed), shelve.subscribe(changed)]
    return { bar, side, row, drawer, upload, shelve, editor: direct, body, key: String(++seq), off() {
      for (const off of unsubscribe) off()
      for (const listener of listeners) listener?.removeListener()
      direct.dispose()
      side.dispose()
      bar.remove()
    } }
  }

  return {
    busy: () => [...entries.values()].some(entry => entry.upload.view().busy || entry.shelve.view().busy),
    render() {
      const editors: Any[] = Object.values((window as Any).CKEDITOR?.instances ?? {})
        .filter((editor: Any) => editor.container?.$ && panel.contains(editor.container.$))
      if (editors.length && !asked) {
        asked = true
        void imageServer().then(value => {
          if (disposed) return
          server = value
          if (value.library) library = serverLibrary({ request: imageRequest, measure: measureImage, upload: (file, id) => uploadDetailImage(file, value.width, id), refresh: refreshImage }, context)
          shelf = library ?? noLibrary(value.reason ?? "")
          changed()
        })
      }
      if (!server) return null
      for (const [editor, entry] of entries) {
        if (editors.includes(editor) && entry.side.host.nextElementSibling === editor.container.$ && entry.bar.isConnected) continue
        entry.off()
        entries.delete(editor)
      }
      for (const editor of editors) if (!entries.has(editor)) entries.set(editor, attach(editor, editor.container.$))
      const now = context()
      // 「기타 상세설명」 편집기가 더 있을 수 있다. 템플릿은 본 상세설명에만 붙는다.
      const main = editors.find(editor => editor.element?.$.getAttribute("ng-model") === "data.detail_desc")
      const chosen = main ? templates() : null
      panel.toggleAttribute(TEMPLATE, !!chosen)
      return Array.from(entries, ([editor, { side, row, drawer, upload, shelve, body, key }]) => {
        side.show(true)
        return createPortal(<PortalContainerContext.Provider value={row.portal}>
          <DetailImageDesk upload={server!.ready ? upload : null} shelve={server!.ready ? shelve : null} source={shelf} body={body} context={now} template={editor === main ? chosen : null} drawer={drawer.container}/>
        </PortalContainerContext.Provider>, row.container, "images-" + key)
      })
    },
    dispose() {
      disposed = true
      for (const entry of entries.values()) entry.off()
      entries.clear()
      template?.host.remove()
      panel.removeAttribute(TEMPLATE)
    },
  }
}
