/*
 * 상태 칸: 주문 상태·판매 상태·상품 상태·문의 상태를 모두 같은 검색 조건 칸으로 고른다.
 * 칸에는 「이름 + 고른 값」, 손이 가야 하는 상태에 건이 있으면 그 상태와 건수를 색으로 덧붙인다.
 * 누르면 목록(건수 포함)이 열리고, 항목을 누르면 ERP의 원래 탭·체크박스·select를 그대로 움직인다.
 * multiple: 여럿을 켜고 끄는 상태(판매 상태). 목록이 닫히지 않고 체크 상자로 보인다. 아니면 하나만 고르고 닫힌다.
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

const countOf = (v?: string) => Number(String(v ?? "").replace(/,/g, "")) || 0
const isAll = (label: string) => /^전체/.test(label.trim())

export function StatusField({ label, options, multiple }: { label: string; options: StatusOption[]; multiple?: boolean }) {
  const picked = options.filter((o) => o.active)
  const value =
    !picked.length || picked.some((o) => isAll(o.label)) ? "전체"
    : picked.length === 1 ? picked[0].label
    : `${picked[0].label} 외 ${picked.length - 1}`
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
              <span className={cn("size-1.5 rounded-full", alert.tone && toneDot[alert.tone])} aria-hidden />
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
            onSelect={(e) => {
              if (multiple) e.preventDefault()
              o.select()
            }}
          >
            {multiple ? (
              <span className={cn("grid size-4 shrink-0 place-content-center rounded-[4px] border border-input",
                o.active && "border-primary bg-primary text-primary-foreground")} aria-hidden>
                {o.active && <Check className="size-3.5" />}
              </span>
            ) : (
              <Check className={cn("size-4", !o.active && "invisible")} aria-hidden />
            )}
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
