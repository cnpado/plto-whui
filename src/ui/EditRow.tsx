import { useEffect, useState } from "react"
import { ImageOff, Lock, Pencil, Truck } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { SummaryBlock, SummaryField } from "@/lib/details"
import { cn } from "@/lib/utils"
import { CellContent } from "./Cell"
import { CopyButton } from "./CopyButton"
import { StatusBadge } from "./StatusBadge"
import { Emphasis } from "./TableSettings"

function ProductImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  if (!src || failed) {
    return (
      <div className="grid size-12 shrink-0 place-items-center rounded-md bg-muted text-subtle-foreground" title="상품 사진 없음">
        <ImageOff className="size-5" aria-label="상품 사진 없음" />
      </div>
    )
  }
  return <img src={src} alt="" className="size-12 shrink-0 rounded-md bg-muted object-cover" onError={() => setFailed(true)} />
}

const icons = { truck: Truck }

/** 비어 있는 읽기 값은 숨기고, 입력 가능한 항목은 남긴다. */
function SumRow({ label, value, copy, edit, action, strong, emphasis, prefix }: SummaryField) {
  const empty = value === "" || value == null
  if (empty && !edit && !prefix) return null
  const Icon = action && icons[action.icon]
  const change = edit?.change
  const block = edit?.blocked
  const body = <CellContent value={value} />
  return (
    <div
      className={cn(
        "group/field -mx-2 grid items-start gap-x-2 rounded px-2 py-1",
        label ? "grid-cols-[88px_1fr] @max-[236px]/summary:grid-cols-1" : "grid-cols-1",
        edit && !block && "hover:bg-field focus-within:bg-field",
        change && "bg-edited hover:bg-edited focus-within:bg-edited",
      )}
      onDoubleClick={e => { if (!block) edit?.open(e.currentTarget) }}
    >
      {label && <dt className="text-label leading-5 text-muted-foreground">{label}</dt>}
      <dd className="flex min-w-0 items-start gap-1 break-words [overflow-wrap:anywhere]">
        <span className={cn("min-w-0 flex-1", strong && "font-medium")}>
          {change ? (
            <span className="text-edited-foreground" title={`원래: ${change.original || "(비어 있음)"}`}>
              {change.value || "(비어 있음)"}
            </span>
          ) : empty && !prefix ? <span className="text-subtle-foreground">-</span> : <>
            {prefix && <Badge tone={prefix.tone} className="mr-1">{prefix.text}</Badge>}
            {emphasis ? <Emphasis>{body}</Emphasis> : body}
          </>}
        </span>
        {action && Icon && <Button variant="ghost" size="icon-xs" className="shrink-0 text-muted-foreground hover:text-foreground"
          aria-label={action.label} title={action.label} onClick={event => action.run(event.nativeEvent)}><Icon /></Button>}
        {copy && <CopyButton text={copy} />}
        {edit &&
          (block ? (
            <span className="invisible inline-flex size-5 shrink-0 items-center justify-center text-subtle-foreground group-hover/field:visible" title={block}>
              <Lock className="size-4" />
            </span>
          ) : (
            <Button variant="ghost" size="icon-xs"
              className="shrink-0 text-muted-foreground opacity-0 group-hover/field:opacity-100 hover:text-foreground focus-visible:opacity-100"
              title="고치기 (더블클릭)" aria-label={edit.label + " 고치기"}
              onClick={e => edit.open(e.currentTarget.closest(".group\\/field")!)}>
              <Pencil />
            </Button>
          ))}
      </dd>
    </div>
  )
}

export function SummaryRows({ fields, className }: { fields: SummaryField[]; className?: string }) {
  return <dl className={className}>{fields.map((field, index) => <SumRow key={index} {...field} />)}</dl>
}

/** 표 옆 패널과 번호로 펼친 창이 같은 사진·제목·상태·항목을 쓴다. */
export function Summary({ block }: { block: SummaryBlock }) {
  const { image, caption, status, title, fields } = block
  return <section className="py-3 first:pt-0 last:pb-0">
    {image !== undefined ? <div className="mb-2 flex items-center gap-3">
      <ProductImage src={image} />
      <div className="min-w-0 flex-1">
        {caption && <div className="type-help">{caption}</div>}
        {status && <StatusBadge {...status} />}
        {title && <dl><SumRow {...title} /></dl>}
      </div>
    </div> : (status || caption) && <div className="mb-1 flex items-center gap-related">
      {status && <StatusBadge {...status} />}
      {caption && <span className="type-help tabular-nums">{caption}</span>}
    </div>}
    <SummaryRows fields={fields} />
  </section>
}
