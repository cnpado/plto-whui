/* 상세설명 편집기 위의 이미지 줄과 거기서 여는 드로어, 이미지 보관함. */
import { useEffect, useState } from "react"
import { createPortal, flushSync } from "react-dom"
import { PanelRight } from "@/components/icons"
import { Button } from "@/components/ui/button"
import type { DetailBody } from "@/lib/detail-body"
import type { DetailTemplate, TemplateSource } from "@/lib/detail-template"
import type { LibraryContext, LibrarySource } from "@/lib/image-library"
import type { ImageUpload } from "@/lib/image-upload"
import { DetailImageBar } from "./DetailImageBar"
import { DetailPreview } from "./DetailTemplate"
import { DialogFrame } from "./DialogFrame"
import { ImageDrawer } from "./ImageDrawer"
import { ImageLibrary } from "./ImageLibrary"

export function DetailImageDesk({ upload, shelve, source, body, context, template, open, onOpen, drawer, initialLibrary = false }: {
  /** 올려서 본문에 바로 넣는다. 저장소가 연결되지 않으면 null */
  upload: ImageUpload | null
  /** 올려서 보관함에만 둔다. 보관함 창에서 쓴다. */
  shelve: ImageUpload | null
  /** 이전 버전 서버라 보관함이 없으면 null */
  source: (LibrarySource & { open?(): void }) | null
  body: DetailBody
  context: LibraryContext
  /** 머리말·꼬리말 템플릿. 없으면 드로어에 이미지 탭만 보인다. */
  template?: TemplateSource | null
  open: boolean
  onOpen: (open: boolean) => void
  /** 편집기 오른쪽에 드로어를 그릴 자리 */
  drawer: HTMLElement
  initialLibrary?: boolean
}) {
  const [library, setLibrary] = useState(initialLibrary)
  const [preview, setPreview] = useState<DetailTemplate | null>(null)
  const [error, setError] = useState("")
  const locked = body.view().mode === "readonly"
  const shown = !!source && open
  useEffect(() => { if (shown || library) source?.open?.() }, [shown, library, source])
  const toggle = source && <Button variant="outline" aria-expanded={open} onClick={() => onOpen(!open)}><PanelRight />이미지 드로어</Button>
  return <>
    {upload ? <DetailImageBar upload={upload} disabled={locked} pick={!shown} action={toggle} />
      : <div className="flex items-center gap-3 pb-2">
        <p className="text-table text-muted-foreground">이미지 저장소가 연결되지 않아 새 이미지는 올릴 수 없습니다.</p>
        <div className="ml-auto">{toggle}</div>
      </div>}
    {error && <p role="alert" className="pb-2 text-table text-destructive">{error}</p>}
    {source && shown && createPortal(<ImageDrawer source={source} upload={upload} body={body} context={context} template={template} onPreview={setPreview} onLibrary={() => { setError(""); setLibrary(true) }} />, drawer)}
    {preview && <DetailPreview template={preview} body={body.html()} onClose={() => setPreview(null)} />}
    {source && library && <DialogFrame label="이미지 보관함" className="w-[1280px]" onClose={() => setLibrary(false)}>
      <ImageLibrary source={source} upload={shelve} context={context} onClose={() => setLibrary(false)}
        insertable={!locked} onInsert={images => {
          // 창이 떠 있는 동안에는 뒤의 편집기에 커서를 둘 수 없다. 먼저 닫는다.
          flushSync(() => { setError(""); setLibrary(false) })
          try { body.insert(images) } catch (err) { setError(err instanceof Error ? err.message : "이미지를 넣지 못했습니다.") }
        }} />
    </DialogFrame>}
  </>
}
