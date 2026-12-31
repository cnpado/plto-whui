import { prepareImage } from "@/lib/detail-image"
import { MEMO_SERVER } from "@/lib/fallback-log"
import { memoIdentity } from "./erp-shell"
import { request, type Session } from "./team-memos"

type Signed = { upload: string; url: string; headers: Record<string, string> }
export type ImageServer = {
  /** 새 이미지를 올릴 수 있는지 */
  ready: boolean
  /** 이미지 보관함을 쓸 수 있는지. 이전 버전 서버면 false */
  library: boolean
  width: number
  /** 보관함을 쓸 수 없는 이유 */
  reason?: string
}
export type UploadedImage = { url: string; width: number; height: number; sha256: string; type: string }

function session(): Session {
  const identity = memoIdentity()
  if (!identity) throw Error("플토 로그인 정보를 다시 확인하세요.")
  return { account: identity.account, url: MEMO_SERVER, profile: identity }
}
// 덮어쓰기는 서버가 저장소에 두 번 복사하고 캐시까지 지운 뒤 답한다.
export const imageRequest = async <T>(op: string, data = {}) => request<T>(session(), op, data, op === "image.replace" || op === "image.restore" ? 60000 : undefined)

/** 서버가 구버전이거나 연결되지 않아도 이유를 담아 돌려준다. 본문 정리와 템플릿은 서버 없이 쓸 수 있다. */
export async function imageServer(): Promise<ImageServer> {
  try {
    const { ready, library, width } = await imageRequest<Partial<ImageServer>>("image.config")
    return { ready: !!ready, library: !!library, width: width ?? 860, reason: library === undefined ? "메모 서버를 업데이트하면 보관한 이미지를 꺼내 쓸 수 있습니다."
      : library ? undefined : "이미지 저장소가 아직 연결되지 않았습니다. 관리자에게 알리세요." }
  } catch { return { ready: false, library: false, width: 860, reason: "메모 서버에 연결하지 못했습니다. 상품 창을 닫았다가 다시 여세요." } }
}

/** 공개 주소의 이미지 크기. 열리지 않으면 실패한다. */
export function measureImage(url: string) {
  return new Promise<{ width: number; height: number }>((ok, fail) => {
    const image = new Image()
    const failed = () => { clearTimeout(timer); fail(Error("올린 이미지가 열리지 않습니다. 관리자에게 알리세요.")) }
    const timer = setTimeout(failed, 30000)
    image.onload = () => { clearTimeout(timer); ok({ width: image.naturalWidth, height: image.naturalHeight }) }
    image.onerror = failed
    image.referrerPolicy = "no-referrer"
    image.src = url
  })
}

/** 이 브라우저가 저장해 둔 이전 이미지를 새로 받아 바꾼다. 실패해도 저장 시간이 지나면 바뀐다. */
export function refreshImage(url: string) {
  void fetch(url, { cache: "reload", mode: "no-cors", credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => {})
}

/** 이미지 한 장을 사내 저장소(R2)에 올린다. 이미지는 메모 서버를 거치지 않는다. replaces는 덮어쓸 이미지로, 새 이미지는 따로 올라가고 원래 이미지는 아직 바뀌지 않는다. */
export async function uploadDetailImage(file: File, max: number, replaces?: string): Promise<UploadedImage> {
  const { blob, type, width, height } = await prepareImage(file, max)
  const bytes = await blob.arrayBuffer()
  const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2, "0")).join("")
  const signed = await imageRequest<Signed>("image.sign", { sha256, size: bytes.byteLength, type, ...(replaces && { replaces }) })
  const res = await fetch(signed.upload, {
    method: "PUT", headers: signed.headers, body: bytes,
    credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal: AbortSignal.timeout(120000),
  }).catch(() => { throw Error("이미지 저장소에 연결하지 못했습니다. 계속되면 관리자에게 알리세요.") })
  if (!res.ok) throw Error(`이미지 저장소가 업로드를 거부했습니다(${res.status}). 관리자에게 알리세요.`)
  // 열리지 않는 주소를 상세설명에 넣지 않는다.
  await measureImage(signed.url)
  return { url: signed.url, width, height, sha256, type }
}
