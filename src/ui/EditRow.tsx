/* 주문 값 한 줄. 표의 수정과 같은 항목은 여기서도 고친다. 오른쪽 상세 패널과 관련 주문 창이 함께 쓴다. */
import type { ReactNode } from "react"
import { Lock, Pencil } from "@/components/icons"

import type { ErpRow } from "@/bridge/erp-grid"
import { COLUMN_EDITS, EDIT_FIELDS, editBlockReason, type EditStore } from "@/bridge/order-edit"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { editedText } from "./CellEditor"
import { PhoneLink } from "./ContactActions"
import { CopyButton } from "./CopyButton"

export interface EditCtx {
  store: EditStore
  unsupported: string | null
  open: (row: ErpRow, keys: string, el: Element) => void
}

/**
 * 요약 한 줄(라벨 · 값). 고칠 수 있는 값(COLUMN_EDITS)이면 더블클릭·연필로 칸 아래 편집 창을 연다.
 * 비어 있으면 숨긴다(고칠 수 있는 값은 채워 넣을 수 있게 「-」로 남긴다).
 */
export function SumRow({
  label,
  value,
  copy,
  edit,
  after,
  strong,
}: {
  label?: string
  value: ReactNode
  copy?: string
  edit?: { ctx: EditCtx; row: ErpRow; colKey: string }
  after?: ReactNode
  strong?: boolean
}) {
  const keys = edit ? COLUMN_EDITS[edit.colKey] : undefined
  const dirty = !!keys && keys.some((k) => edit!.ctx.store.changed(String(edit!.row.entity.uniq), k))
  const empty = value === "" || value == null
  if (empty && !keys) return null
  const block = keys ? (edit!.ctx.unsupported ?? edit!.ctx.store.pendingReason(edit!.row.entity) ?? editBlockReason(edit!.row.entity)) : null
  return (
    <div
      className={cn(
        "group/field -mx-2 grid items-start gap-x-2 rounded px-2 py-1",
        label ? "grid-cols-[88px_1fr] @max-[236px]/summary:grid-cols-1" : "grid-cols-1",
        keys && !block && "hover:bg-field focus-within:bg-field",
        dirty && "bg-edited hover:bg-edited focus-within:bg-edited",
      )}
      onDoubleClick={(e) => keys && !block && edit!.ctx.open(edit!.row, edit!.colKey, e.currentTarget)}
    >
      {label && <dt className="text-label leading-5 text-muted-foreground">{label}</dt>}
      <dd className="flex min-w-0 items-start gap-1 break-words [overflow-wrap:anywhere]">
        <span className={cn("min-w-0 flex-1", strong && "font-medium")}>
          {dirty ? (
            <span
              className="text-edited-foreground"
              title={`원래: ${keys!.map((k) => edit!.ctx.store.original(edit!.row.entity, k)).filter(Boolean).join(" ") || "(비어 있음)"}`}
            >
              {editedText(edit!.ctx.store, edit!.row.entity, edit!.colKey) || "(비어 있음)"}
            </span>
          ) : empty ? (
            <span className="text-subtle-foreground">-</span>
          ) : (
            typeof value==="string" && label && /^(주문자|수령자) (휴대폰|전화)$/.test(label)?<PhoneLink value={value}/>:value
          )}
        </span>
        {after}
        {copy && <CopyButton text={copy} />}
        {keys &&
          (block ? (
            <span className="invisible inline-flex size-5 shrink-0 items-center justify-center text-subtle-foreground group-hover/field:visible" title={block}>
              <Lock className="size-4" />
            </span>
          ) : (
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-5 shrink-0 text-subtle-foreground opacity-0 group-hover/field:opacity-100 hover:text-foreground focus-visible:opacity-100"
              title="고치기 (더블클릭)"
              aria-label={`${EDIT_FIELDS[keys.find((k) => k !== "to_zipcd")!].label} 고치기`}
              onClick={(e) => edit!.ctx.open(edit!.row, edit!.colKey, e.currentTarget.closest(".group\\/field")!)}
            >
              <Pencil />
            </Button>
          ))}
      </dd>
    </div>
  )
}
