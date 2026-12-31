import { useState } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { formatCount } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { ProductGroup } from "@/bridge/product-edits"
import { productReview } from "@/bridge/product-review"
import { Changes, ReviewDialog } from "./SaveReview"
import { confirmFocus } from "./confirm-focus"
import { DialogFooter } from "./DialogFooter"

export function ProductSaveDialog({ groups, sku, enabled, saving, revert, close, save }: {
  groups: ProductGroup[]
  sku: boolean
  enabled: boolean
  saving: boolean
  revert: (id: string) => void
  close: () => void
  save: () => void
}) {
  const [approval, setApproval] = useState("")
  const { rows, cells, warnings, pending, review } = productReview(groups)
  const confirmed = !!review && review === approval
  const needsCheck = warnings > 0 && !confirmed
  const canSave = enabled && !saving && !needsCheck && rows.length > 0

  return <ReviewDialog title="상품 정보 저장" onClose={close} disabled={saving}
    description={<>
      <p className="type-help">
        수정 {formatCount(rows.length)}개 · {formatCount(cells)}칸
        {warnings > 0 && <span className="ml-2 font-medium text-danger-fg">판매가 확인 {formatCount(warnings)}개</span>}
      </p>
      <p className="type-help">{sku
        ? "편집한 SKU상품만 수정합니다. 연결된 쇼핑몰 상품과 물류서비스에는 반영하지 않습니다."
        : "플토에서 편집한 행만 수정합니다. 마스터 변경을 하위 상품에 복사하거나 쇼핑몰에 전송하지 않습니다."}</p>
    </>}
    footer={<DialogFooter notice={<>
      <p role="status" className="type-help">{saving ? "저장하고 결과를 확인하는 중…" : <>현재 목록에서 원본이 일치하는 상품만 저장합니다.{pending > 0 && ` 판매중·종료대기 ${formatCount(pending)}개는 수정대기로 바뀔 수 있습니다.`}</>}</p>
      {warnings > 0 && <label className="flex items-center gap-2 text-danger-fg">
        <Checkbox {...(enabled && needsCheck && confirmFocus)} checked={confirmed} disabled={saving} onCheckedChange={value => setApproval(value === true ? review : "")} />
        위에 표시한 상품 {formatCount(warnings)}개의 판매가를 확인했습니다.
      </label>}
    </>}>
        <Button {...(!enabled && confirmFocus)} variant="outline" disabled={saving} onClick={close}>취소</Button>
        <Button {...(canSave && confirmFocus)} disabled={!canSave} loading={saving} onClick={() => { if (canSave) save() }}>
          상품 {formatCount(groups.length)}개 저장
        </Button>
    </DialogFooter>}>
    {rows.map(row => <Changes key={row.id} group={row} disabled={saving} undo={() => {
      revert(row.id)
      setApproval("")
    }} />)}
  </ReviewDialog>
}
