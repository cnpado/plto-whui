/*
 * 상태 칸: 날짜 줄에서 상태를 고르는 드롭다운. 구분선 아래를 검색 템플릿이 쓰는 통합 출고 관리에서만 쓴다.
 * 다른 화면의 상태는 늘 펼쳐 둔 상태 줄(StatusRow)로 고른다.
 * 칸에는 「이름 + 고른 값」, 손이 가야 하는 상태에 건이 있으면 그 상태와 건수를 색으로 덧붙인다.
 * 누르면 목록(건수 포함)이 열리고, 하나를 고르면 닫힌다.
 */
import { Check, ChevronDown } from "lucide-react"

import { cn, formatCount } from "@/lib/utils"
import { FieldTrigger } from "@/components/ui/field-trigger"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { toneDot, toneText, type ToneKey } from "@/ui/tone"

export type StatusOption = {
  label: string
  count?: string
  active: boolean
  /** 의미 색 점(없으면 점 없음) */
  tone?: ToneKey
  /** 건이 있으면 칸에도 드러낼 상태(주의·경고) */
  urgent?: boolean
  /** 마우스를 올리면 보이는 뜻 */
  hint?: string
  select: () => void
}

export const countOf = (v?: string) => Number(String(v ?? "").replace(/,/g, "")) || 0
export const isAllStatus = (label: string) => /^전체/.test(label.trim())

export function StatusField({ label, options }: { label: string; options: StatusOption[] }) {
  const picked = options.filter((o) => o.active)
  const value =
    !picked.length || picked.some((o) => isAllStatus(o.label)) ? "전체"
    : picked[0].label
  // 칸에 덧붙일 알림: 고르지 않은 상태 중 건이 있는 것. 경고(danger)를 주의보다 먼저.
  const alerts = options
    .filter((o) => o.urgent && !o.active && countOf(o.count) > 0)
    .sort((a, b) => Number(b.tone === "danger") - Number(a.tone === "danger"))
  const alert = alerts[0]

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <FieldTrigger aria-label={`${label}: ${value}`} className="max-w-96">
          <span className="text-muted-foreground">{label}</span>
          <span className="truncate font-medium">{value}</span>
          {alert && (
            <span className={cn("flex shrink-0 items-center gap-1 text-label font-semibold tabular-nums", alert.tone && toneText[alert.tone])}
              title={alerts.map((o) => `${o.label} ${formatCount(o.count ?? "")}`).join(" · ")}>
              <span className={cn("size-2 rounded-full", alert.tone && toneDot[alert.tone])} aria-hidden />
              {alert.label} {formatCount(alert.count ?? "")}
              {alerts.length > 1 && <span className="font-normal text-muted-foreground">외 {alerts.length - 1}</span>}
            </span>
          )}
          <ChevronDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
        </FieldTrigger>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56" aria-label={label}>
        {options.map((o) => (
          <DropdownMenuCheckboxItem
            key={o.label}
            checked={o.active}
            title={o.hint}
            onSelect={() => o.select()}
          >
            <Check className={cn("size-4", !o.active && "invisible")} aria-hidden />
            {o.tone && <span className={cn("size-2 shrink-0 rounded-full", toneDot[o.tone])} aria-hidden />}
            <span className="flex-1 whitespace-nowrap">{o.label}</span>
            {o.count != null && o.count !== "" && (
              <span className={cn("pl-4 text-label tabular-nums",
                o.urgent && countOf(o.count) > 0 && o.tone ? cn("font-semibold", toneText[o.tone]) : "text-muted-foreground")}>
                {formatCount(o.count)}
              </span>
            )}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
