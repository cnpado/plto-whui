import { onlyImages, soleImage } from "@/lib/detail-image"
import type { LibraryImage } from "@/lib/image-library"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any
const EXTERNAL = 3 // CKEDITOR.DATA_TRANSFER_EXTERNAL

/** 드로어에서 끌어 놓은 이미지와, 끌어 놓거나 붙여넣은 이미지 파일을 편집기보다 먼저 받는다. */
export function takeImages(editor: Any, to: {
  /** 보관함에 있는 주소면 그 이미지 */
  find: (url: string) => LibraryImage | undefined
  insert: (image: LibraryImage) => void
  /** 올릴 수 없으면 false. 편집기의 원래 동작에 맡긴다. */
  files: (files: File[]) => boolean
}) {
  // 끌어 놓기도 paste로 온다. 편집기가 그림을 본문에 통째로 넣거나(base64) 꾸밈을 지우기 전에 받는다.
  return editor.on("paste", (event: Any) => {
    const transfer = event.data.dataTransfer
    if (editor.readOnly || !transfer) return
    const html = transfer.getData("text/html") || ""
    const files: File[] = Array.from({ length: transfer.getFilesCount?.() ?? 0 }, (_, i) => transfer.getFile(i)).filter(Boolean)
    const url = transfer.getTransferType?.(editor) === EXTERNAL ? soleImage(html) : null
    const image = url && to.find(url)
    if (image) {
      event.cancel()
      to.insert(image)
    } else if (onlyImages(files, html, transfer.getData("text/plain") || "") && to.files(files)) event.cancel()
  }, null, null, 0)
}
