/* 상세설명 편집기 위의 이미지 줄, 옆의 이미지 드로어와 거기서 여는 창. */
import { useEffect, useState } from "react"
import { createPortal, flushSync } from "react-dom"
import type { DetailBody } from "@/lib/detail-body"
import type { TemplateEditorMount, TemplateSource } from "@/lib/detail-template"
import type { LibraryContext, LibraryImage, LibrarySource } from "@/lib/image-library"
import type { ImageUpload } from "@/lib/image-upload"
import { DetailImageBar } from "./DetailImageBar"
import { TemplateDialog, TemplateField } from "./DetailTemplate"
import { DialogFrame } from "./DialogFrame"
import { ImageDrawer } from "./ImageDrawer"
import { ImageLibrary } from "./ImageLibrary"
import { Alert, AlertDescription } from "@/components/ui/alert"

export function DetailImageDesk({ upload, shelve, source, body, context, template = null, drawer, initialLibrary = false }: {
  /** 올려서 본문에 바로 넣는다. 저장소가 연결되지 않으면 null */
  upload: ImageUpload | null
  /** 올려서 보관함에만 둔다. 보관함 창에서 쓴다. */
  shelve: ImageUpload | null
  /** 이전 버전 서버라 보관함이 없으면 null */
  source: (LibrarySource & { open?(): void }) | null
  body: DetailBody
  context: LibraryContext
  /** 상품의 머리말·꼬리말 템플릿. 「기타 상세설명」처럼 쓰지 않는 자리에서는 null */
  template?: {
    source: TemplateSource
    editor: TemplateEditorMount
    /** 이미지를 올리고 넣을 태그를 돌려준다. */
    send: (file: File) => Promise<string>
    /** 템플릿 창을 그릴 자리. 상품 창 밖의 문서 맨 위 층이다. */
    layer: HTMLElement
  } | null
  /** 편집기 오른쪽에 드로어를 그릴 자리 */
  drawer: HTMLElement
  initialLibrary?: boolean
}) {
  const main = { context, insert: body.insert }
  /** 보관함에서 고른 이미지가 들어갈 자리. 템플릿 창에서 열면 그 창의 머리말이나 꼬리말이다. */
  const [library, setLibrary] = useState<{ context: LibraryContext; insert: (images: LibraryImage[]) => void } | null>(initialLibrary ? main : null)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState("")
  const locked = body.view().mode === "readonly"
  useEffect(() => { source?.open?.() }, [library, source])
  const shelf = source && library && <DialogFrame label="이미지 보관함" className="w-[1280px]" onClose={() => setLibrary(null)}>
    <ImageLibrary source={source} upload={shelve} context={library.context} onClose={() => setLibrary(null)}
      insertable={!locked} onInsert={images => {
        // 창이 떠 있는 동안에는 뒤의 편집기에 커서를 둘 수 없다. 먼저 닫는다.
        flushSync(() => { setError(""); setLibrary(null) })
        try { library.insert(images) } catch (err) { setError(err instanceof Error ? err.message : "이미지를 넣지 못했습니다.") }
      }} />
  </DialogFrame>
  return <>
    {upload ? <DetailImageBar upload={upload} disabled={locked} pick={!source} />
      : <p className="pb-2 text-table text-muted-foreground">이미지 저장소가 연결되지 않아 새 이미지는 올릴 수 없습니다.</p>}
    {error && <div className="pb-2"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>}
    {source && createPortal(<ImageDrawer source={source} upload={upload} body={body} context={context} onLibrary={() => { setError(""); setLibrary(main) }}
      top={template && <TemplateField source={template.source} locked={locked} onOpen={() => setEditing(true)} />} />, drawer)}
    {source && template && editing && createPortal(<TemplateDialog source={template.source} mount={template.editor} send={upload && template.send} library={source} context={context} body={body}
      onLibrary={(place, insert) => setLibrary({ context: place, insert })} onClose={() => setEditing(false)} />, template.layer)}
    {/* 템플릿 창이 떠 있으면 뒤의 상품 창은 눌리지 않으므로 같은 층에 띄운다. */}
    {shelf && (template && editing ? createPortal(shelf, template.layer) : shelf)}
  </>
}
