import { useImperativeHandle, useRef, useState, type FormEvent, type Ref } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { SettingsEdit } from "@/lib/settings-edit"
import { RequestError } from "@/lib/submission"
import { ReloadWarning } from "@/components/ui/load-failed"
import { CopyButton } from "./CopyButton"

export type ImageStore = { configured: boolean; accountId?: string; bucket?: string; publicBaseUrl?: string; detailWidth?: number; key?: string; zoneId?: string }
export type ImageStoreInput = { accountId: string; bucket: string; publicBaseUrl: string; accessKeyId: string; secretAccessKey: string; detailWidth: number; zoneId: string; purgeToken: string }

// 서버의 서명 헤더(server/memos.mjs signImage)와 같아야 한다.
const CORS = JSON.stringify([{
  AllowedOrigins: ["https://app.playauto.io"],
  AllowedMethods: ["PUT"],
  AllowedHeaders: ["authorization", "cache-control", "content-type", "x-amz-content-sha256", "x-amz-date"],
  MaxAgeSeconds: 3600,
}], null, 2)

const SECRETS = ["accessKeyId", "secretAccessKey", "purgeToken"]

function Field({ label, hint, ...props }: { label: string; hint?: string } & React.ComponentProps<typeof Input>) {
  return <label className="grid content-start gap-1">
    <span className="font-medium">{label}</span>
    <Input autoComplete="off" spellCheck={false} {...props}/>
    {hint && <span className="type-help">{hint}</span>}
  </label>
}

/** 시스템 관리의 이미지 저장소. 서버가 시험 이미지를 올려 확인한 설정만 저장한다. 비밀 키는 다시 보여 주지 않는다. */
export function ImageStoreSettings({ store, busy, save, reload, ref }: {
  reload: () => void
  ref?: Ref<SettingsEdit>
  /** 서버가 이 기능을 지원하지 않으면 undefined */
  store?: ImageStore
  busy: boolean
  save: (input: ImageStoreInput) => Promise<void>
}) {
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState("")
  const [uncertain, setUncertain] = useState(false)
  const [saved, setSaved] = useState(false)
  const editor = useRef<HTMLFormElement>(null)
  useImperativeHandle(ref, () => {
    const fields = () => [...editor.current?.querySelectorAll<HTMLInputElement>("input[name]") ?? []]
    const keys = () => fields().filter(f => SECRETS.includes(f.name))
    return {
      changed: () => !uncertain && fields().some(f => f.value !== f.defaultValue),
      sensitive: () => keys().some(f => !!f.value),
      clearSensitive: () => { for (const field of keys()) field.value = "" },
    }
  }, [uncertain])
  if (!store) return <Alert variant="warning"><AlertDescription>메모 서버를 업데이트하면 여기에서 이미지 저장소를 연결할 수 있습니다.</AlertDescription></Alert>
  const off = busy || checking || uncertain
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (off) return
    const form = event.currentTarget
    const value = (name: string) => String(new FormData(form).get(name) ?? "").trim()
    const input = { accountId: value("accountId"), bucket: value("bucket"), publicBaseUrl: value("publicBaseUrl"),
      accessKeyId: value("accessKeyId"), secretAccessKey: value("secretAccessKey"), detailWidth: Number(value("detailWidth")),
      zoneId: value("zoneId"), purgeToken: value("purgeToken") }
    setError("")
    setSaved(false)
    setChecking(true)
    try {
      await save(input)
      // 입력 검증에서 거절된 경우에만 같은 창에서 키를 다시 쓸 수 있다.
      for (const name of SECRETS) (form.elements.namedItem(name) as HTMLInputElement).value = ""
      setSaved(true)
    } catch (err) {
      if (err instanceof RequestError && err.result === "unknown") {
        setUncertain(true)
        for (const name of SECRETS) (form.elements.namedItem(name) as HTMLInputElement).value = ""
      } else setError(err instanceof Error ? err.message : "연결을 확인하세요.")
    } finally { setChecking(false) }
  }
  const keyHint = store.configured ? "교체할 때만 입력" : undefined
  return <form ref={editor} className="space-y-4" onSubmit={submit} onChange={() => { setSaved(false); setError("") }}>
    <div>
      <strong className="block font-semibold">Cloudflare R2 · {store.configured ? `연결됨 (키 끝자리 ${store.key})` : "연결 안 됨"}</strong>
      <p className="text-muted-foreground">상품 상세설명에 넣은 이미지를 이 버킷에 올립니다. 연결하면 상세설명 편집기 위에 ‘이미지 넣기’가 보입니다.</p>
    </div>
    <fieldset disabled={off} className="grid grid-cols-2 gap-x-3 gap-y-4 max-[520px]:grid-cols-1">
      <Field label="계정 ID" name="accountId" required maxLength={64} defaultValue={store.accountId}/>
      <Field label="버킷 이름" name="bucket" required maxLength={63} defaultValue={store.bucket}/>
      <div className="col-span-full">
        <Field label="공개 주소" name="publicBaseUrl" type="url" required maxLength={256} placeholder="https://" defaultValue={store.publicBaseUrl}
          hint="버킷에 연결한 도메인입니다."/>
      </div>
      <Field label="Access Key ID" name="accessKeyId" required={!store.configured} maxLength={256} placeholder={keyHint}/>
      <Field label="Secret Access Key" name="secretAccessKey" type="password" autoComplete="new-password" required={!store.configured} maxLength={256} placeholder={keyHint}/>
      <Field label="상세 이미지 폭(px)" name="detailWidth" type="number" required min={100} max={4000} step={1} defaultValue={store.detailWidth ?? 860}
        hint="이보다 넓은 이미지는 줄여서 올립니다."/>
      <div className="col-span-full mt-2 grid gap-1">
        <strong className="font-semibold">덮어쓴 이미지 바로 반영 (선택)</strong>
        <p className="type-help">연결하면 이미지를 덮어쓸 때 Cloudflare에 남은 이전 이미지를 지웁니다. 연결하지 않으면 이전 이미지가 계속 보일 수 있습니다.</p>
      </div>
      <Field label="영역 ID" name="zoneId" maxLength={64} defaultValue={store.zoneId} hint="공개 주소 도메인의 Cloudflare 개요 화면에 있습니다."/>
      <Field label="캐시 제거용 API 토큰" name="purgeToken" type="password" autoComplete="new-password" maxLength={256} placeholder={store.zoneId ? "교체할 때만 입력" : undefined}
        hint="이 도메인의 ‘캐시 제거’ 권한만 준 토큰입니다."/>
    </fieldset>
    <section className="space-y-2">
      <div className="flex items-center gap-1">
        <strong className="font-semibold">버킷 CORS 정책</strong>
        <CopyButton text={CORS}/>
      </div>
      <p className="type-help">Cloudflare의 버킷 설정에 한 번 추가하세요. 이미 정책이 있으면 배열에 덧붙입니다.</p>
      <pre className="max-h-40 overflow-auto face-panel rounded-md bg-background p-3 text-label">{CORS}</pre>
    </section>
    {error && <Alert variant="destructive"><AlertTitle>{store.configured ? "저장하지 않고 기존 설정을 유지했습니다" : "저장하지 않았습니다"}</AlertTitle>
      <AlertDescription>{error}</AlertDescription></Alert>}
    {saved && <Alert variant="success"><AlertDescription>시험 이미지를 올려 확인하고 저장했습니다. 상품 상세 창을 다시 열면 적용됩니다.</AlertDescription></Alert>}
    {uncertain ? <ReloadWarning reading={busy} reload={reload}>저장 결과를 확인하지 못했습니다. 설정을 다시 불러와 버킷 이름과 키 끝자리를 확인하세요.</ReloadWarning>
      : <div className="flex flex-wrap items-center justify-end gap-3">
      <span className="mr-auto type-help">1×1 시험 이미지 하나가 버킷에 남습니다.</span>
      <Button type="submit" disabled={off} loading={checking}>{store.configured ? "확인 후 변경" : "확인 후 저장"}</Button>
    </div>}
  </form>
}
