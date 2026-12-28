import { imageTag, prepareImage } from "@/lib/detail-image"
import { MEMO_SERVER } from "@/lib/fallback-log"
import { memoIdentity } from "./erp-shell"
import { request, type Session } from "./team-memos"

type Signed = { upload: string; url: string; headers: Record<string, string> }

function session(): Session {
  const identity = memoIdentity()
  if (!identity) throw Error("플레이오토 로그인 정보를 다시 확인해 주세요.")
  return { account: identity.account, url: MEMO_SERVER, profile: identity }
}

/** 상세 이미지 폭. 서버가 구버전이거나 저장소를 설정하지 않았으면 undefined이고, 이때는 편집기를 원래대로 둔다. */
export async function detailImageWidth() {
  try {
    const config = await request<{ ready?: boolean; width?: number }>(session(), "image.config")
    return config.ready ? config.width : undefined
  } catch { return undefined }
}

/** 공개 주소에서 실제로 열리는지 본다. 열리지 않는 주소를 상세설명에 넣지 않는다. */
function opens(url: string) {
  return new Promise<void>((ok, fail) => {
    const image = new Image()
    const failed = () => { clearTimeout(timer); fail(Error("올린 이미지가 열리지 않습니다. 관리자에게 알려 주세요.")) }
    const timer = setTimeout(failed, 30000)
    image.onload = () => { clearTimeout(timer); ok() }
    image.onerror = failed
    image.referrerPolicy = "no-referrer"
    image.src = url
  })
}

/** 이미지 한 장을 사내 저장소(R2)에 올리고 상세설명에 넣을 HTML을 준다. 이미지는 메모 서버를 거치지 않는다. */
export async function uploadDetailImage(file: File, width: number) {
  const image = await prepareImage(file, width)
  const bytes = await image.blob.arrayBuffer()
  const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2, "0")).join("")
  const signed = await request<Signed>(session(), "image.sign", { sha256, size: bytes.byteLength, type: image.type })
  const res = await fetch(signed.upload, {
    method: "PUT", headers: signed.headers, body: bytes,
    credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal: AbortSignal.timeout(120000),
  }).catch(() => { throw Error("이미지 저장소에 연결하지 못했습니다. 계속되면 관리자에게 알려 주세요.") })
  if (!res.ok) throw Error(`이미지 저장소가 업로드를 거부했습니다(${res.status}). 관리자에게 알려 주세요.`)
  await opens(signed.url)
  return imageTag(signed.url, image.width)
}
