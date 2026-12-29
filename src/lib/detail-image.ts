/** 상세설명에 넣을 이미지의 크기와 HTML. 폭 기준은 메모 서버 설정(r2.json의 detailWidth)을 따른다. */
export const IMAGE_BYTES = 10_000_000
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]
// 크롬 캔버스 한 변의 한계. 넘으면 빈 그림이 나온다.
const CANVAS_SIDE = 32767

export type Prepared = { blob: Blob; type: "image/jpeg" | "image/gif"; width: number; height: number }

/** 폭보다 크면 비율대로 줄인다. 작은 이미지는 흐려지지 않도록 키우지 않는다. */
export function fitWidth(width: number, height: number, max: number) {
  return width <= max ? { width, height } : { width: max, height: Math.max(1, Math.round(height * max / width)) }
}

/** 폭을 모르면(0) 적지 않아 원래 크기로 보이게 한다. */
export const imageTag = (url: string, width: number) =>
  `<img src="${url.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"${width ? ` width="${width}"` : ""} style="${width ? `width:${width}px;` : ""}max-width:100%;height:auto;display:block;margin:0 auto" alt="">`

/** 붙여넣은 내용이 이미지 파일뿐인지. 엑셀·워드처럼 글자와 그림이 함께 오면 원래 붙여넣기에 맡긴다. */
export function onlyImages(files: readonly File[], html: string, text: string) {
  return files.length > 0 && files.every(file => file.type.startsWith("image/")) && !html.trim() && !text.trim()
}

/** 이미지 한 장만 든 HTML이면 그 주소. 드로어에서 끌어 온 이미지를 알아본다. */
export function soleImage(html: string) {
  if (!/^\s*(?:<!--[^>]*-->|<\/?(?:html|body|meta)\b[^>]*>|\s)*<img\b[^>]*>(?:<!--[^>]*-->|<\/?(?:html|body)\b[^>]*>|\s)*$/i.test(html)) return null
  return html.match(/<img\b[^>]*?\ssrc="([^"]+)"/i)?.[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&") ?? null
}

/** 쇼핑몰이 모두 받는 JPG로 바꾼다. 움직이는 GIF와 이미 폭에 맞는 JPG는 원본 그대로 쓴다. */
export async function prepareImage(file: File, max: number): Promise<Prepared> {
  if (!IMAGE_TYPES.includes(file.type)) throw Error("JPG, PNG, WebP, GIF만 넣을 수 있습니다.")
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
    .catch(() => { throw Error("이미지를 읽지 못했습니다. 파일이 손상되었는지 확인해 주세요.") })
  try {
    const { width, height } = fitWidth(bitmap.width, bitmap.height, max)
    let blob: Blob = file
    let type: Prepared["type"] = file.type === "image/gif" ? "image/gif" : "image/jpeg"
    if (type !== "image/gif" && !(file.type === "image/jpeg" && width === bitmap.width)) {
      if (height > CANVAS_SIDE) throw Error("이미지가 너무 깁니다. 나눠서 넣어 주세요.")
      const canvas = new OffscreenCanvas(width, height)
      const context = canvas.getContext("2d")!
      context.fillStyle = "#ffffff"
      context.fillRect(0, 0, width, height)
      context.imageSmoothingQuality = "high"
      context.drawImage(bitmap, 0, 0, width, height)
      blob = await canvas.convertToBlob({ type, quality: 0.9 })
    }
    if (blob.size > IMAGE_BYTES) throw Error("이미지는 10MB까지 넣을 수 있습니다.")
    return { blob, type, width, height }
  } finally { bitmap.close() }
}
