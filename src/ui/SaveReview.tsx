import type { ComponentProps, ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { WorkDialog } from "./DialogFrame"
import type { FieldChange, ReviewGroup } from "@/lib/display"
import { ArrowRight, Undo2 } from "@/components/icons"
import { cn } from "@/lib/utils"

/** 대상과 실행 조건을 보면서 목록만 스크롤한다. 결과도 같은 순서로 읽는다. */
export function ReviewDialog({ children, footer, ...props }: Pick<ComponentProps<typeof WorkDialog>,
  "title" | "description" | "onClose" | "disabled" | "outside" | "children"> & { footer: ReactNode }) {
  return <WorkDialog {...props} size="review">
    <ol className="min-h-0 space-y-1 overflow-y-auto overscroll-contain px-2 pb-4">{children}</ol>
    {footer}
  </WorkDialog>
}

export function Changes({ group, disabled, undo }: { group: ReviewGroup; disabled: boolean; undo: () => void }) {
  return <ReviewItem warning={group.warning}>
    <div className="flex flex-wrap items-center gap-related">
      <strong className="min-w-0 font-semibold">{group.title}</strong>
      {group.excluded && <span className="text-label text-warning-fg">{group.excluded}</span>}
      <Button variant="ghost" size="xs" className="ml-auto text-muted-foreground" disabled={disabled} onClick={undo}>
        <Undo2 /> {group.undoLabel ?? "되돌리기"}
      </Button>
    </div>
    {group.parts.map(({ caption, blocked, fields }, index) => (
      <div key={index}>
        {caption && <p className="type-help">{caption}</p>}
        {blocked && <p className="text-label text-danger-fg">{blocked}</p>}
        <dl>
          {fields.map(field => <ChangeRow key={field.key} field={field} />)}
        </dl>
      </div>
    ))}
  </ReviewItem>
}

export function ReviewItem({ children, warning }: { children: ReactNode; warning?: boolean }) {
  return <li className={cn("space-y-2 border-t border-table-line p-3 text-table [overflow-wrap:anywhere] first:border-t-0", warning && "face-panel rounded-lg border-transparent bg-danger-bg")}>{children}</li>
}

/** 긴 상품명도 이전 값과 바뀐 값의 시작점이 항목마다 같게 맞춘다. */
function ChangeRow({ field: { label, before, after, warning, error } }: { field: FieldChange }) {
  return <div className="grid grid-cols-[96px_1fr] items-baseline gap-2 py-1 max-sm:grid-cols-1 max-sm:gap-1">
    <dt className="type-help">{label}</dt>
    <dd className="min-w-0">
      <div className="grid grid-cols-[1fr_16px_1fr] items-start gap-2 tabular-nums">
        <span className="min-w-0 text-muted-foreground line-through"><span className="sr-only">변경 전 </span>{before || "–"}</span>
        <ArrowRight aria-hidden className="mt-[2px] size-4 text-subtle-foreground" />
        <span className={cn("min-w-0 font-semibold", (warning || error) && "text-danger-fg")}>
          <span className="sr-only">변경 후 </span>{after || "–"}
          {warning && <span className="block text-label font-medium">{warning}</span>}
        </span>
      </div>
      {error && <p className="mt-1 text-label text-danger-fg">{error}</p>}
    </dd>
  </div>
}
