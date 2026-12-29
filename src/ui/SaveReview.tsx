import type { ReactNode } from "react"
import { ArrowRight } from "@/components/icons"
import { cn } from "@/lib/utils"

/** 주문·상품 저장 창에서 검토할 목록만 스크롤하고 설명과 확인 동작은 남겨 둔다. */
export function ReviewList({ children }: { children: ReactNode }) {
  return <ol className="min-h-20 space-y-2 overflow-y-auto overscroll-contain px-5 pb-4">{children}</ol>
}

export function ReviewItem({ children, warning }: { children: ReactNode; warning?: boolean }) {
  return <li className={cn("face-panel space-y-2 rounded-lg p-3 text-table [overflow-wrap:anywhere]",
    warning ? "bg-danger-bg" : "bg-background")}>{children}</li>
}

/** 긴 상품명도 이전 값과 바뀐 값의 시작점이 항목마다 같게 맞춘다. */
export function ChangeRow({ label, before, after, warning, error }: {
  label: string; before: string; after: string; warning?: boolean; error?: string
}) {
  return <div className="grid grid-cols-[96px_1fr] items-baseline gap-2 py-1 max-sm:grid-cols-1 max-sm:gap-1">
    <dt className="text-label text-muted-foreground">{label}</dt>
    <dd className="min-w-0">
      <div className="grid grid-cols-[1fr_16px_1fr] items-start gap-2 tabular-nums">
        <span className="min-w-0 text-muted-foreground line-through"><span className="sr-only">변경 전 </span>{before}</span>
        <ArrowRight aria-hidden className="mt-[2px] size-4 text-subtle-foreground" />
        <span className={cn("min-w-0 font-semibold", (warning || error) && "text-danger-fg")}><span className="sr-only">변경 후 </span>{after}</span>
      </div>
      {error && <p className="mt-1 text-label text-destructive">{error}</p>}
    </dd>
  </div>
}
