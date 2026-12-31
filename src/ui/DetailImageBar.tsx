import { useRef, useSyncExternalStore } from "react"
import { ImagePlus, Loader2 } from "@/components/icons"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { IMAGE_TYPES } from "@/lib/detail-image"
import type { ImageUpload } from "@/lib/image-upload"

/** 상세설명 편집기 위의 이미지 넣기 줄. 끌어 놓기와 붙여넣기는 편집기가 같은 upload로 넘긴다. */
export function DetailImageBar({ upload, disabled = false, pick = true }: {
  upload: ImageUpload
  disabled?: boolean
  /** 이미지 드로어가 있으면 올리기 버튼은 드로어에만 둔다. */
  pick?: boolean
}) {
  const { busy, done, total, added, failed } = useSyncExternalStore(upload.subscribe, upload.view)
  const input = useRef<HTMLInputElement>(null)
  return <div className="grid gap-2 pb-2">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {pick && <Button variant="outline" disabled={disabled || busy} aria-busy={busy || undefined} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="motion-safe:animate-spin"/> : <ImagePlus/>}이미지 넣기
      </Button>}
      <input ref={input} type="file" hidden multiple accept={IMAGE_TYPES.join()} aria-label="상세설명에 넣을 이미지"
        onChange={event => {
          const files = [...event.currentTarget.files ?? []]
          event.currentTarget.value = ""
          void upload.add(files)
        }}/>
      <span role="status" className="type-table text-muted-foreground tabular-nums">
        {busy ? `이미지 올리는 중 ${done}/${total}` :
          added ? `${added}장을 넣었습니다. 상품을 저장해야 반영됩니다.` :
          disabled ? "읽기 전용이라 이미지를 넣을 수 없습니다." : "편집기에 끌어 놓거나 붙여넣어도 됩니다."}
      </span>
    </div>
    {!busy && failed.length > 0 && <><Alert variant="destructive">
      <AlertTitle>{failed.length}장을 넣지 못했습니다</AlertTitle>
      <AlertDescription>
        <ul className="max-h-40 overflow-y-auto">
          {failed.map(({ file, message }, i) => <li key={i}>{file.name} · {message}</li>)}
        </ul>
      </AlertDescription>
    </Alert>
    <Button variant="outline" size="sm" className="justify-self-start" disabled={disabled} onClick={() => void upload.retry()}>다시 시도</Button></>}
  </div>
}
