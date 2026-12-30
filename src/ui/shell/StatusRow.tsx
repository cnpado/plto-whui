/*
 * 상태: 주문·판매·상품·문의 상태를 머리말 아래 줄에 왼쪽부터 건수와 함께 늘 펼쳐 둔다. 이름(label)은 화면 낭독기에만 쓴다.
 * 하나만 고르는 상태와 여럿을 고르는 상태(multiple, 판매 상태)는 같은 칩을 쓰고, 여럿을 고를 수 있다는 안내는 마우스를 올리면 보인다.
 * 칩을 누르면 ERP의 원래 버튼·체크박스·select를 그대로 움직인다. 0건도 숨기지 않고 흐리게 둔다.
 */
import { FilterChip } from "@/components/ui/filter-chip"
import { cn, formatCount } from "@/lib/utils"
import { toneDot, toneText, type ToneKey } from "@/ui/tone"

export type StatusOption = {
  label: string
  count?: string
  active: boolean
  /** 의미 색 점(없으면 점 없음) */
  tone?: ToneKey
  /** 건이 있으면 점과 색으로 드러낼 상태(주의·경고) */
  urgent?: boolean
  /** 마우스를 올리면 보이는 뜻 */
  hint?: string
  select: () => void
}

export const countOf = (v?: string) => Number(String(v ?? "").replace(/,/g, "")) || 0
export const isAllStatus = (label: string) => /^전체/.test(label.trim())

/** 여럿을 고르는 상태에서 아무것도 고르지 않은 것은 「전체」다. ERP에 「전체」가 없으면 고른 것을 모두 끄는 칩을 맨 앞에 만든다. */
export function withAll(options: StatusOption[]): StatusOption[] {
  const picked = options.filter((o) => o.active && !isAllStatus(o.label))
  if (options.some((o) => isAllStatus(o.label)))
    return options.map((o) => (isAllStatus(o.label) ? { ...o, active: o.active || !picked.length } : o))
  return [{ label: "전체", active: !picked.length, select: () => picked.forEach((o) => o.select()) }, ...options]
}

export function StatusRow({ label, options, multiple, inline, disabled }: {
  label: string
  options: StatusOption[]
  multiple?: boolean
  /** 도구 줄에서는 주위 여백 없이 선택한 주문의 상태만 보여 준다. */
  inline?: boolean
  disabled?: boolean
}) {
  const shown = multiple ? withAll(options) : options
  return (
    <div role="group" aria-label={multiple ? `${label}, 여러 개 선택 가능` : label}
      title={multiple ? "여러 개를 함께 고를 수 있습니다." : undefined}
      className={cn("flex flex-wrap items-center gap-1", !inline && "my-3 px-4 [@media(height<800px)]:my-1")}>
      {shown.map((o) => {
        const counted = o.count != null && o.count !== ""
        const empty = counted && /^0+$/.test(o.count!.trim())
        const urgent = !!o.urgent && countOf(o.count) > 0
        return (
          <FilterChip
            key={o.label}
            pressed={o.active}
            disabled={disabled}
            title={o.hint}
            // 이미 고른 「전체」나 하나만 고르는 상태를 다시 눌러 조건이 풀리거나 다시 조회하지 않게 한다.
            onPressedChange={() => { if (!o.active || (multiple && !isAllStatus(o.label))) o.select() }}
          >
            {urgent && o.tone && <span className={cn("size-2 shrink-0 rounded-full", toneDot[o.tone])} aria-hidden />}
            {o.label}
            {counted && (
              <span className={cn("tabular-nums", urgent && o.tone ? cn("font-semibold group-data-[state=on]/chip:text-primary-foreground", toneText[o.tone])
                : cn("font-normal group-data-[state=on]/chip:text-primary-foreground", empty ? "text-subtle-foreground" : "text-muted-foreground"))}>
                {formatCount(o.count!)}
              </span>
            )}
          </FilterChip>
        )
      })}
    </div>
  )
}
