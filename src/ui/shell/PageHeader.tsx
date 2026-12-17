/*
 * 화면 머리말: ☰ · 제목 · 건수 · 오른쪽 위 버튼 / 검색 줄 / 날짜 줄 / 구분선 / 상태 탭 · 처리 버튼.
 * 구분선 위는 검색 조건(입력), 아래는 건수가 붙은 상태(결과를 나누는 단위)다. 화면마다 이 규칙을 지킨다.
 * 쇼핑몰 상품은 판매 상태가 구분선 아래를 쓰고, 상품 유형은 보는 묶음을 바꾸는 것이라 제목 옆으로 올린다.
 * ERP의 국내/해외 탭은 그리지 않는다(해외 주문을 쓰지 않음).
 * 값과 동작은 모두 ERP 공통 검색바(erp-search)를 거친다. 컨트롤은 모두 32px.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from "react"
import { Calendar as CalendarIcon, ChevronDown, Import, Menu, Plus, RefreshCcw, RotateCcw, Search, SlidersHorizontal, X, type LucideProps } from "lucide-react"
import type { DateRange } from "react-day-picker"

import { cn, formatCount } from "@/lib/utils"
import { FilterChip, FilterChipCount, FilterChips } from "@/components/ui/filter-chip"
import { saleStatus } from "@/bridge/sale-status"
import { toneDot, toneText } from "@/ui/tone"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { FieldTrigger } from "@/components/ui/field-trigger"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { SimpleSelect } from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { DATE_PRESETS, type ErpSearch, type MirrorButton, type Option, type StateTab } from "@/bridge/erp-search"
import { openDrawer } from "./Shell"

const ACTION_ICONS: Record<string, ComponentType<LucideProps>> = { 주문수집: Import, 직접입력: Plus, 동기화: RefreshCcw }
const ACTION_LABELS: Record<string, string> = { 동기화: "주문 동기화" }
const MATCH_TYPES: Option[] = [
  { label: "부분일치", value: "partial" },
  { label: "완전일치", value: "exact" },
]

export function PageHeader({ search, title }: { search: ErpSearch; title: string }) {
  useSyncExternalStore(search.subscribe, search.getVersion)
  const s = search.snapshot()
  useEffect(() => {
    if (s.hasDate) search.initializePeriod()
  }, [search, s.hasDate])

  const [detail, setDetail] = useState(false)
  const detailBtn = useRef<HTMLButtonElement>(null)

  // 상세검색: ERP 원래 검색바를 상세검색 버튼 아래에 띄운다(main.tsx 전역 스타일이 위치를 잡는다).
  useEffect(() => {
    const v = search.view
    if (!detail) {
      v.removeAttribute("data-whui-detail")
      return
    }
    const place = () => {
      const r = detailBtn.current?.getBoundingClientRect()
      if (r) v.style.setProperty("--whui-detail-top", `${Math.round(r.bottom + 8)}px`)
    }
    place()
    search.showSearchTab()
    v.setAttribute("data-whui-detail", "open")
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDetail(false)
    window.addEventListener("resize", place)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("resize", place)
      window.removeEventListener("keydown", onKey)
      v.removeAttribute("data-whui-detail")
    }
  }, [detail, search])

  // 오른쪽 위: ERP 첫 버튼(주문수집)을 맨 오른쪽 주 버튼으로, 나머지는 ERP 순서대로 그 앞에.
  const actions = s.actions.length ? [...s.actions.slice(1), s.actions[0]] : []
  const online = search.isOnlineProductList
  const typeLabel = search.typeTabLabel
  const tabs = typeLabel ? s.tabs : s.states
  const status = search.inquiryStatus
  // 쇼핑몰 상품: 판매 상태(여럿 고르기 칩)가 구분선 아래를 쓰고, 상품 유형은 제목 옆 보기 전환으로.
  const saleRow = online && s.states.length > 0
  const typeInTitle = saleRow && !!typeLabel && s.tabs.length > 0
  const rowTabs = typeInTitle ? [] : tabs
  const hasStatusRow = saleRow || rowTabs.length > 0 || s.tools.length > 0 || !!status

  // 해외 주문은 쓰지 않는다. 국내/해외 구분은 그리지 않고, ERP가 해외 쪽을 보이고 있으면 국내로 돌린다.
  const overseas = !typeLabel && s.tabs.find((t) => t.active && /해외/.test(t.label))
  const domestic = s.tabs.find((t) => /국내/.test(t.label))
  useEffect(() => {
    if (overseas && domestic) domestic.el.click()
  }, [overseas, domestic])

  return (
    <div className="border-b bg-background text-foreground">
      {/* 1. 제목 줄 */}
      <div className="flex h-12 items-center justify-between gap-4 px-5 [@media(height<800px)]:h-10">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="메뉴 열기" className="-ml-1.5" onClick={openDrawer}>
            <Menu className="size-5" />
          </Button>
          <h1 className="flex items-baseline gap-2 whitespace-nowrap">
            <span className="text-title font-semibold">{title}</span>
            {s.total != null && <span className="text-title font-semibold text-brand tabular-nums">{s.total.toLocaleString()}</span>}
          </h1>
          {typeInTitle && (
            <>
              <div className="mx-2 h-5 w-px shrink-0 bg-border" aria-hidden />
              <StateTabs tabs={s.tabs} label={typeLabel!} />
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          {actions.map((a, i) => (
            <ActionButton key={a.label} action={a} primary={i === actions.length - 1} />
          ))}
        </div>
      </div>

      {/* 2. 검색 줄 */}
      {s.hasWord && <WordRow search={search} keyItems={s.keyItems} form={s.form} />}

      {/* 3. 날짜 줄 */}
      <div className={cn("flex items-center justify-between gap-3 px-5", s.hasWord ? "mt-2" : "mt-1")}>
        {s.hasDate ? (
          <div className="flex flex-wrap items-center gap-2">
            <SimpleSelect
              value={s.form.date_type}
              options={s.dateTypes}
              onChange={(v) => (search.set({ date_type: v }), search.search())}
              aria-label="날짜 종류"
            />
            <DateRangePicker sdate={s.form.sdate} edate={s.form.edate} onChange={(a, b) => search.setRange(a, b)} />
            <ToggleGroup
              type="single"
              aria-label="기간"
              value={s.form.selectDate}
              onValueChange={(v) => v && search.preset(v)}
            >
              {DATE_PRESETS.map((p) => (
                <ToggleGroupItem key={p.key} value={p.key}>
                  {p.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-1">
          <Button ref={detailBtn} variant="ghost" aria-pressed={detail} onClick={() => setDetail((d) => !d)}>
            {detail ? <X /> : <SlidersHorizontal />} 상세검색
          </Button>
          <Button variant="ghost" onClick={() => search.reset()}>
            <RotateCcw /> 조건 초기화
          </Button>
        </div>
      </div>

      <div className="mt-4 h-px bg-border [@media(height<800px)]:mt-1" />

      {/* 상품 유형 또는 주문 상태 탭 · 처리 버튼 */}
      {hasStatusRow ? (
        <div className="my-3 flex flex-wrap items-center justify-between gap-4 px-5 [@media(height<800px)]:my-1">
          <div className="min-w-0">
            {saleRow ? (
              // 판매 상태: 여럿을 켜고 끄는 조건이라 탭이 아닌 필터 칩. 누르면 ERP 체크박스를 그대로 누른다.
              <FilterChips label="판매 상태">
                {s.states.map((state) => {
                  // 실무 의미(bridge/sale-status.ts): 점 색은 중요도, 주의·경고 상태에 건이 있으면 건수도 그 색으로.
                  const sale = saleStatus(state.label)
                  const urgent = sale && (sale.level === "caution" || sale.level === "alert") && Number(String(state.count).replace(/,/g, "")) > 0
                  return (
                    <FilterChip key={state.label} pressed={state.active} onPressedChange={() => state.el.click()}
                      dot={sale ? toneDot[sale.tone] : undefined} title={sale?.meaning}>
                      {state.label}
                      <FilterChipCount className={cn(urgent && sale && toneText[sale.tone], urgent && "font-semibold")}>{formatCount(state.count)}</FilterChipCount>
                    </FilterChip>
                  )
                })}
              </FilterChips>
            ) : (
              rowTabs.length > 0 && (
                <StateTabs tabs={rowTabs} wrap
                  label={typeLabel ?? (search.view.getAttribute("ui-view") === "main.prod_product_list" ? "상품 상태" : "주문 상태")} />
              )
            )}
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
            {status && !status.disabled && (
              <SimpleSelect aria-label="문의 상태" value={status.value}
                options={Array.from(status.options, o => ({ value: o.value, label: o.value ? o.text : "전체 상태" }))}
                onChange={value => search.setInquiryStatus(value)} />
            )}
            {s.tools.map((t) => (
              <Button key={t.label} variant="outline" className="text-table" disabled={t.disabled} onClick={() => t.el.click()}>
                {t.label}
                {t.badge && t.badge !== "0" && <span className="rounded-full bg-warning px-1.5 text-caption text-primary-foreground tabular-nums">{t.badge}</span>}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="h-3 [@media(height<800px)]:h-1" />
      )}
    </div>
  )
}

/** 하나만 고르는 상태 묶음(건수 포함). 누르면 ERP 탭을 그대로 누른다. */
function StateTabs({ tabs, label, wrap }: { tabs: StateTab[]; label: string; wrap?: boolean }) {
  const active = tabs.find((t) => t.active)?.label ?? ""
  return (
    <ToggleGroup
      type="single"
      aria-label={label}
      className={cn("shrink-0", wrap && "h-auto min-h-8 max-w-full flex-wrap")}
      value={active}
      onValueChange={(v) => v && tabs.find((t) => t.label === v)?.el.click()}
    >
      {tabs.map((t) => (
        <ToggleGroupItem key={t.label} value={t.label}>
          {t.label}
          <span
            className={cn(
              "font-medium tabular-nums",
              // 손이 가야 하는 상태(보류·지연·클레임 요청·재확인)에 건이 있으면 눈에 띄게.
              /보류|지연|요청|재확인/.test(t.label) && t.count && t.count !== "0" ? "text-warning-fg" : "text-subtle-foreground",
            )}
          >
            {formatCount(t.count)}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function WordRow({ search, keyItems, form }: { search: ErpSearch; keyItems: Option[]; form: { search_key: string; search_type: string; search_word: string } }) {
  // 입력 중에는 내 값을 보이고, 입력칸을 벗어나면 ERP 값(초기화 등)을 따라간다.
  const [word, setWord] = useState(form.search_word)
  const input = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setWord(form.search_word)
  }, [form.search_word, focused])
  const submit = () => {
    search.set({ search_word: word })
    search.search()
  }
  return (
    <div className="mt-1 flex items-center gap-2 px-5">
      {keyItems.length > 0 && <SimpleSelect value={form.search_key} options={keyItems} onChange={(v) => search.set({ search_key: v })} aria-label="검색 항목" />}
      <SimpleSelect value={form.search_type} options={MATCH_TYPES} onChange={(v) => search.set({ search_type: v })} aria-label="일치 방식" />
      <div className="relative min-w-0 flex-1">
        <Input
          ref={input}
          value={word}
          onChange={(e) => {
            setWord(e.target.value)
            search.set({ search_word: e.target.value })
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) submit()
          }}
          placeholder="검색어 입력"
          aria-label="검색어"
          className="pr-9"
        />
        {word && <Button type="button" variant="ghost" size="icon" aria-label="검색어 지우기" title="검색어 지우기"
          className="absolute inset-y-0 right-0 text-muted-foreground hover:text-foreground"
          onMouseDown={e => e.preventDefault()}
          onClick={() => {
            setWord("")
            search.set({ search_word: "" })
            input.current?.focus()
          }}><X className="size-4" /></Button>}
      </div>
      <Button className="w-24" onClick={submit}>
        <Search /> 검색
      </Button>
    </div>
  )
}

/** yyyy-mm-dd ↔ Date (현지 시각 자정) */
const toDate = (v: string) => {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : undefined
}
const toStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const shown = (v: string) => (v ? v.slice(0, 10).replaceAll("-", ".") : "-")

/** 기간 고르기: 날짜 두 번(시작·끝)을 누르면 적용하고 검색한다. */
function DateRangePicker({ sdate, edate, onChange }: { sdate: string; edate: string; onChange: (s: string, e: string) => void }) {
  const [open, setOpen] = useState(false)
  const [first, setFirst] = useState<Date | null>(null)
  const from = toDate(sdate)
  const to = toDate(edate)
  const selected: DateRange | undefined = first ? { from: first, to: undefined } : from ? { from, to } : undefined

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        setFirst(null)
      }}
    >
      <PopoverTrigger asChild>
        <FieldTrigger aria-label="기간 고르기" className="tabular-nums">
          <CalendarIcon className="size-4 text-muted-foreground" />
          {shown(sdate)}
          <span className="text-subtle-foreground">~</span>
          {shown(edate)}
        </FieldTrigger>
      </PopoverTrigger>
      <PopoverContent className="w-auto">
        <Calendar
          mode="range"
          numberOfMonths={2}
          showOutsideDays={false}
          defaultMonth={to ? new Date(to.getFullYear(), to.getMonth() - 1, 1) : undefined}
          selected={selected}
          onSelect={() => {}}
          onDayClick={(day) => {
            if (!first) return setFirst(day)
            const [a, b] = first <= day ? [first, day] : [day, first]
            setFirst(null)
            setOpen(false)
            onChange(toStr(a), toStr(b))
          }}
        />
        <p className="mt-2 text-label text-muted-foreground">{first ? "끝 날짜를 고르세요." : "시작 날짜를 고르세요."}</p>
      </PopoverContent>
    </Popover>
  )
}

function ActionButton({ action: a, primary }: { action: MirrorButton; primary: boolean }) {
  const I = ACTION_ICONS[a.label]
  const body = (
    <>
      {I && <I />}
      {ACTION_LABELS[a.label] ?? a.label}
    </>
  )
  const variant = primary ? "default" : "outline"
  if (a.items?.length) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant={variant} disabled={a.disabled}>
            {body}
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          {a.items.map((it) => (
            <DropdownMenuItem key={it.label} disabled={it.disabled} onSelect={() => it.el.click()}>
              {it.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
  return (
    <Button variant={variant} disabled={a.disabled} onClick={() => a.el.click()}>
      {body}
    </Button>
  )
}
