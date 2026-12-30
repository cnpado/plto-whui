import type { ReactNode } from "react"
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { SimpleSelect } from "@/components/ui/select"

export interface PageState {
  page: number
  totalPages: number
  pageSize: number
  pageSizes: number[]
}

/** 표 아래 페이지 이동 줄. 업무 표(OrderTable)와 공용 표가 함께 쓴다. */
export function TablePager({ page, totalPages, pageSize, pageSizes, onPage, onPageSize, disabled, children }: PageState & {
  onPage: (page: number) => void
  onPageSize: (size: number) => void
  disabled?: boolean
  children?: ReactNode
}) {
  return (
    <div className="@container relative flex h-11 shrink-0 items-center gap-1 px-3 text-muted-foreground">
      <Button variant="ghost" size="icon-sm" aria-label="첫 페이지" disabled={disabled || page <= 1} onClick={() => onPage(1)}>
        <ChevronsLeft />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label="이전 페이지" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft />
      </Button>
      <span className="px-2 text-foreground tabular-nums">
        {page} / {Math.max(totalPages, 1)}
      </span>
      <Button variant="ghost" size="icon-sm" aria-label="다음 페이지" disabled={disabled || page >= totalPages} onClick={() => onPage(page + 1)}>
        <ChevronRight />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label="마지막 페이지" disabled={disabled || page >= totalPages} onClick={() => onPage(totalPages)}>
        <ChevronsRight />
      </Button>
      {children}
      {pageSizes.length > 1 && (
        <label className="ml-auto inline-flex items-center gap-2">
          <span className="hidden @[470px]:inline">페이지당</span>
          <SimpleSelect
            aria-label="페이지당 행 수"
            disabled={disabled}
            className="h-7 text-table"
            value={String(pageSize)}
            options={pageSizes.map((n) => ({ label: String(n), value: String(n) }))}
            onChange={(v) => onPageSize(Number(v))}
          />
        </label>
      )}
    </div>
  )
}
