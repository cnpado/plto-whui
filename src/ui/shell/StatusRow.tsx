/*
 * 상태 줄: 주문·판매·상품·문의 상태를 머리말 구분선 아래에 건수와 함께 늘 펼쳐 둔다.
 * 하나만 고르는 상태와 여럿을 고르는 상태(multiple, 판매 상태)는 같은 칩을 쓰고, 여럿을 고르는 줄에만 이름 옆에 안내를 붙인다.
 * 칩을 누르면 ERP의 원래 버튼·체크박스·select를 그대로 움직인다. 0건도 숨기지 않고 흐리게 둔다.
 */
import { FilterChip } from "@/components/ui/filter-chip"
import { cn, formatCount } from "@/lib/utils"
import { toneDot, toneText } from "@/ui/tone"
import { countOf, isAllStatus, type StatusOption } from "./StatusField"

/** 여럿을 고르는 상태에서 아무것도 고르지 않은 것은 「전체」다. ERP에 「전체」가 없으면 고른 것을 모두 끄는 칩을 맨 앞에 만든다. */
export function withAll(options: StatusOption[]): StatusOption[] {
  const picked = options.filter((o) => o.active && !isAllStatus(o.label))
  if (options.some((o) => isAllStatus(o.label)))
    return options.map((o) => (isAllStatus(o.label) ? { ...o, active: o.active || !picked.length } : o))
  return [{ label: "전체", active: !picked.length, select: () => picked.forEach((o) => o.select()) }, ...options]
}

export function StatusRow({ label, options, multiple }: { label: string; options: StatusOption[]; multiple?: boolean }) {
  const shown = multiple ? withAll(options) : options
  return (
    <div className="my-3 flex items-start gap-3 px-5 [@media(height<800px)]:my-1">
      <span className="flex h-7 shrink-0 items-center gap-1 text-table font-medium text-muted-foreground">
        {label}
        {multiple && <span className="text-label font-normal text-subtle-foreground">여러 개 선택</span>}
      </span>
      <div role="group" aria-label={multiple ? `${label}, 여러 개 선택 가능` : label} className="flex min-w-0 flex-wrap items-center gap-1">
        {shown.map((o) => {
          const counted = o.count != null && o.count !== ""
          const empty = counted && countOf(o.count) === 0
          const urgent = !!o.urgent && countOf(o.count) > 0
          return (
            <FilterChip
              key={o.label}
              pressed={o.active}
              title={o.hint}
              className={cn(empty && !o.active && "text-muted-foreground")}
              // 이미 고른 「전체」나 하나만 고르는 상태를 다시 눌러 조건이 풀리거나 다시 조회하지 않게 한다.
              onPressedChange={() => { if (!o.active || (multiple && !isAllStatus(o.label))) o.select() }}
            >
              {urgent && o.tone && <span className={cn("size-2 shrink-0 rounded-full", toneDot[o.tone])} aria-hidden />}
              {o.label}
              {counted && (
                <span className={cn("tabular-nums", urgent && o.tone ? cn("font-semibold", toneText[o.tone])
                  : "font-normal text-muted-foreground group-data-[state=on]/chip:text-foreground")}>
                  {formatCount(o.count!)}
                </span>
              )}
            </FilterChip>
          )
        })}
      </div>
    </div>
  )
}
