/* 원복일 고르기. 내일부터 1년 안의 날을 고르면 그날 0시를 돌려준다. */
import { useState, type ReactNode } from "react"
import { Calendar as CalendarIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { FieldTrigger } from "@/components/ui/field-trigger"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { tomorrow } from "@/lib/price-run"
import { dayText } from "@/lib/date"

export function RestoreDate({ due, label, field, clear, disabled, onChange }: {
  due: number | null
  /** 버튼 글자. field면 고른 날이 없을 때만 보인다. */
  label: ReactNode
  /** 입력칸 모양으로 보이고 고른 날을 적는다. */
  field?: boolean
  /** 날짜를 지우고 직접 원복으로 바꿀 수 있는지 */
  clear?: boolean
  disabled?: boolean
  onChange: (due: number | null) => void
}) {
  const [open, setOpen] = useState(false)
  const first = tomorrow(), last = new Date(first)
  last.setDate(last.getDate() + 363)
  const pick = (value: number | null) => { setOpen(false); onChange(value) }
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>{field
      ? <FieldTrigger disabled={disabled} aria-label="원복일" className="w-full tabular-nums"><CalendarIcon className="size-4 text-muted-foreground" />
        {due == null ? <span className="text-muted-foreground">{label}</span> : dayText(due)}</FieldTrigger>
      : <Button variant="outline" size="sm" disabled={disabled}><CalendarIcon />{label}</Button>}</PopoverTrigger>
    <PopoverContent className="w-auto" align={field ? "start" : "end"}>
      <Calendar mode="single" numberOfMonths={2} required={false} showOutsideDays={false} defaultMonth={new Date(due ?? first.getTime())} startMonth={first} endMonth={last}
        disabled={[{ before: first }, { after: last }]} selected={due == null ? undefined : new Date(due)}
        onDayClick={(day, modifiers) => { if (!modifiers.disabled) pick(new Date(day).setHours(0, 0, 0, 0)) }} />
      {clear && <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => pick(null)}>날짜 없이 직접 원복</Button>}
    </PopoverContent>
  </Popover>
}
