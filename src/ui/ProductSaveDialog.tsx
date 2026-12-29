import { useState } from "react"
import { Loader2 } from "@/components/icons"
import { Checkbox } from "@/components/ui/checkbox"
import { formatCount } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { ProductGroup } from "@/bridge/product-edits"
import { fields, priceWarning } from "@/bridge/product-fields"
import { ChangeRow, ReviewItem, ReviewList } from "./SaveReview"
import { DialogFrame } from "./DialogFrame"
import { DialogTitle } from "./DialogTitle"
import { confirmFocus } from "./confirm-focus"

export function ProductSaveDialog({ groups, sku, enabled, saving, revert, close, save }: {
  groups: ProductGroup[]
  sku: boolean
  enabled: boolean
  saving: boolean
  revert: (id: string) => void
  close: () => void
  save: () => void
}) {
  const [confirmed, setConfirmed] = useState(false)
  const warnings = groups.some(g => g.items.some(item => priceWarning(item.key, item.original, item.value)))
  const needsCheck = warnings && !confirmed
  const canSave = enabled && !saving && !needsCheck
  const pending = groups.filter(g => ["판매중", "종료대기"].includes(g.items[0].status)).length

  return <DialogFrame label="상품 정보 저장" onClose={saving ? undefined : close} className="w-[600px]">
    <div className="flex max-h-[80vh] flex-col">
      <DialogTitle title="상품 정보 저장" onClose={close} disabled={saving}>
        <p className="text-label text-muted-foreground">{sku
          ? "편집한 SKU상품만 수정합니다. 연결된 쇼핑몰 상품과 물류서비스에는 반영하지 않습니다."
          : "플토에서 편집한 행만 수정합니다. 마스터 변경을 하위 상품에 복사하거나 쇼핑몰에 전송하지 않습니다."}</p>
      </DialogTitle>
      <ReviewList>
        {groups.map(({ id, items }) => {
          const first = items[0]
          return <ReviewItem key={id} warning={items.some(item => priceWarning(item.key, item.original, item.value))}>
            <div className="flex items-center justify-between gap-2">
              <strong className="min-w-0 font-semibold">{first.account} · {first.name}</strong>
              <Button variant="ghost" size="xs" className="text-muted-foreground" disabled={saving} onClick={() => {
                revert(id)
                setConfirmed(false)
              }}>되돌리기</Button>
            </div>
            <div className="text-label text-muted-foreground">{first.code} · 상품 ID {id} {first.status}</div>
            <dl>
              {items.map(item => <ChangeRow key={item.key} label={fields.get(item.key) ?? item.key}
                before={item.original || "미입력"} after={item.value} warning={priceWarning(item.key, item.original, item.value)} />)}
            </dl>
          </ReviewItem>
        })}
      </ReviewList>
      <footer className="face-panel shrink-0 space-y-3 rounded-b-lg bg-background px-5 py-3">
        <p role="status" className="text-label text-muted-foreground">{saving ? "저장하고 결과를 확인하는 중…" : <>현재 목록에서 원본이 일치하는 상품만 저장합니다.{pending > 0 && ` 판매중·종료대기 ${pending}개는 수정대기로 바뀔 수 있습니다.`}</>}</p>
        {warnings && <label className="flex items-center gap-2 text-danger-fg">
          <Checkbox {...(enabled && needsCheck && confirmFocus)} checked={confirmed} disabled={saving} onCheckedChange={value => setConfirmed(value === true)} />
          판매가가 0원이거나 50% 이상 변동되는 항목을 확인했습니다.
        </label>}
        <div className="flex justify-end gap-2">
          <Button {...(!enabled && confirmFocus)} variant="outline" disabled={saving} onClick={close}>취소</Button>
          <Button {...(canSave && confirmFocus)} disabled={!canSave} aria-busy={saving || undefined} onClick={() => { if (canSave) save() }}>
            {saving && <Loader2 className="motion-safe:animate-spin" />}상품 {formatCount(groups.length)}개 저장
          </Button>
        </div>
      </footer>
    </div>
  </DialogFrame>
}
