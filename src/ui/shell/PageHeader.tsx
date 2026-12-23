/*
 * 화면 머리말: ☰ · 제목 · 건수 · 오른쪽 위 버튼 / 검색 줄 / 날짜 줄 / 구분선 / 유형 탭 · 상태.
 * 유형 탭(상품·작업·문의 유형)은 머리말 맨 아래 왼쪽의 라인 탭으로 두어 바로 아래 표에 붙어 보이게 한다. 제목 길이에 따라 자리가 밀리지 않는다.
 * 주문·판매·상품·문의 상태(StatusRow)는 같은 줄 오른쪽에 늘 펼쳐 둔다. 유형 탭이 없는 화면은 왼쪽부터 둔다.
 * 통합 출고 관리(statuses를 넘기는 화면)는 구분선 아래를 검색 템플릿이 쓰므로 날짜 줄의 상태 칸(StatusField)을 쓴다.
 * ERP의 국내/해외 탭은 그리지 않는다(해외 주문을 쓰지 않음).
 * 값과 동작은 모두 ERP 공통 검색바(erp-search)를 거친다. 컨트롤은 모두 32px.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from "react"
import { Calendar as CalendarIcon, ChevronDown, Import, Menu, Plus, RefreshCcw, RotateCcw, Search, SlidersHorizontal, X, type LucideProps } from "lucide-react"
import type { DateRange } from "react-day-picker"

import { isRefreshKey, manualRefresh } from "@/bridge/table-refresh"
import { activeView } from "@/bridge/erp-shell"
import { cn, formatCount } from "@/lib/utils"
import { saleStatus } from "@/bridge/sale-status"
import { StatusField, type StatusOption } from "./StatusField"
import { StatusRow } from "./StatusRow"
import type { ToneKey } from "@/ui/tone"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { FieldTrigger } from "@/components/ui/field-trigger"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { SimpleSelect } from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { DATE_PRESETS, type ErpSearch, type MirrorButton, type Option } from "@/bridge/erp-search"
import { openDrawer } from "./Shell"

const ACTION_ICONS: Record<string, ComponentType<LucideProps>> = { 주문수집: Import, 직접입력: Plus, 동기화: RefreshCcw }
const ACTION_LABELS: Record<string, string> = { 동기화: "주문 동기화" }
const MATCH_TYPES: Option[] = [
  { label: "부분일치", value: "partial" },
  { label: "완전일치", value: "exact" },
]

export function PageHeader({ search, title, total, children, statuses, onReset }: {
  search: ErpSearch; title: string; total?: number; children?: React.ReactNode
  statuses?: StatusOption[]; onReset?: () => void
}) {
  useSyncExternalStore(search.subscribe, search.getVersion)
  const s = search.snapshot()
  useEffect(() => {
    if (s.hasDate) search.initializePeriod()
  }, [search, s.hasDate, s.keyItems.length])

  useEffect(() => {
    function refresh(e: KeyboardEvent) {
      if (!isRefreshKey(e) || activeView() !== search.view) return
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat && !e.isComposing) manualRefresh(search.view, () => search.search())
    }
    window.addEventListener("keydown", refresh, true)
    return () => window.removeEventListener("keydown", refresh, true)
  }, [search])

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
  const tabs = typeLabel ? s.tabs : []
  const activeState = tabs.find((t) => t.active)?.label ?? ""
  // 행 선택이 꼭 필요한 처리 버튼은 머리말에서 빼고 선택 처리 메뉴(도구 줄 「선택한 n건 처리」·우클릭)에만 둔다.
  // 처리 버튼(출고지시·발주서 발송…)은 머리말에 두지 않고 표 도구 줄(TableToolbar)에 둔다.

  // 상태: 화면마다 이름만 다르고 같은 모양이다. 판매 상태만 여럿을 고른다.
  const view = search.view.getAttribute("ui-view")
  const inquiry = search.inquiryStatus
  const statusLabel = online ? "판매 상태" : typeLabel ? null : view === "main.prod_product_list" ? "상품 상태" : "주문 상태"
  const statusOptions: StatusOption[] = statuses ?? (statusLabel
    ? s.states.map((st) => {
        // 판매 상태는 실무 의미(bridge/sale-status.ts)의 색.
        // 상품 상태(SKU)는 품절 빨강·재고부족 노랑, 주문 상태는 손이 가야 하는 상태(보류·지연·클레임 요청·재확인)만 노랑.
        const sale = online ? saleStatus(st.label) : null
        const stockTone: ToneKey | undefined = view === "main.prod_product_list"
          ? /품절/.test(st.label) ? "danger" : /재고\s*부족/.test(st.label) ? "warning" : undefined
          : undefined
        const needsHand = !online && /보류|지연|요청|재확인/.test(st.label)
        const tone: ToneKey | undefined = sale ? sale.tone : stockTone ?? (needsHand ? "warning" : undefined)
        return {
          label: st.label,
          count: st.count,
          active: st.active,
          tone,
          urgent: sale ? sale.level === "caution" || sale.level === "alert" : !!stockTone || needsHand,
          hint: sale?.meaning,
          select: () => st.el.click(),
        }
      })
    : inquiry && !inquiry.disabled
      ? Array.from(inquiry.options, (o) => ({
          label: o.value ? o.text : "전체",
          active: o.value === inquiry.value,
          select: () => search.setInquiryStatus(o.value),
        }))
      : [])
  const hasStatus = !statuses && statusOptions.length > 0
  const statusField = statuses && <StatusField label="주문 상태" options={statuses} />

  // 해외 주문은 쓰지 않는다. 국내/해외 구분은 그리지 않고, ERP가 해외 쪽을 보이고 있으면 국내로 돌린다.
  const overseas = !typeLabel && s.tabs.find((t) => t.active && /해외/.test(t.label))
  const domestic = s.tabs.find((t) => /국내/.test(t.label))
  useEffect(() => {
    if (overseas && domestic) domestic.el.click()
  }, [overseas, domestic])

  return (
    <div className="border-b bg-background text-foreground">
      {/* 1. 제목 줄 */}
      <div className="flex min-h-12 items-center justify-between gap-4 px-5 [@media(height<800px)]:min-h-10">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="메뉴 열기" className="-ml-2" onClick={openDrawer}>
            <Menu className="size-5" />
          </Button>
          <h1 className="flex items-baseline gap-2 whitespace-nowrap">
            <span className="text-title font-semibold">{title}</span>
            {(total ?? s.total) != null && <span className="text-title font-semibold text-brand tabular-nums">{(total ?? s.total)?.toLocaleString()}</span>}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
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
            {statusField}
          </div>
        ) : (
          <div className="flex items-center gap-2">{statusField}</div>
        )}
        <div className="flex items-center gap-1">
          <Button ref={detailBtn} variant="ghost" aria-pressed={detail} onClick={() => setDetail((d) => !d)}>
            {detail ? <X /> : <SlidersHorizontal />} 상세검색
          </Button>
          <Button variant="ghost" onClick={() => manualRefresh(search.view, () => { onReset?.(); search.reset() })}>
            <RotateCcw /> 조건 초기화
          </Button>
        </div>
      </div>

      <div className="mt-4 h-px bg-border [@media(height<800px)]:mt-1" />

      {children}
      {/* 4. 왼쪽 유형 탭 · 오른쪽 상태. 한 줄에 다 들어가지 않으면 상태가 탭 위로 올라가고 탭은 늘 표에 붙어 있다(wrap-reverse). */}
      {(tabs.length > 0 || hasStatus) && (
        <div className={cn("flex flex-wrap-reverse justify-between gap-x-6 gap-y-1 px-5",
          tabs.length > 0 ? "pt-2 [@media(height<800px)]:pt-0" : "py-2 [@media(height<800px)]:py-0")}>
          {tabs.length > 0 && (
            <ToggleGroup
              type="single"
              aria-label={typeLabel ?? ""}
              variant="line"
              className="-ml-3"
              value={activeState}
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
          )}
          {hasStatus && <StatusRow label={statusLabel ?? "문의 상태"} options={statusOptions} multiple={online} />}
        </div>
      )}
    </div>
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
  const submit = () => manualRefresh(search.view, () => {
    search.set({ search_word: word })
    search.search()
  })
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
            <ChevronDown className="size-4 text-muted-foreground" />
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
