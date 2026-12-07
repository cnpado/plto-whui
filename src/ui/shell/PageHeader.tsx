/*
 * 화면 머리말: ☰ · 제목 · 건수 · 오른쪽 위 버튼 / 검색 줄 / 날짜 줄 / 구분선 / 상태 탭 · 처리 버튼.
 * 값과 동작은 모두 ERP 공통 검색바(erp-search)를 거친다.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react"
import {
  Calendar,
  ChevronDown,
  Import,
  Menu,
  Plus,
  RefreshCcw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
  type LucideProps,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { DATE_PRESETS, type ErpSearch, type MirrorButton, type Option } from "@/bridge/erp-search"
import { openDrawer } from "./Shell"

const ACTION_ICONS: Record<string, ComponentType<LucideProps>> = { 주문수집: Import, 직접입력: Plus, 동기화: RefreshCcw }
const ACTION_LABELS: Record<string, string> = { 동기화: "주문 동기화" }

export function PageHeader({ search, title }: { search: ErpSearch; title: string }) {
  useSyncExternalStore(search.subscribe, search.getVersion)
  const s = search.snapshot()
  const [detail, setDetail] = useState(false)
  const detailBtn = useRef<HTMLButtonElement>(null)

  // 상세검색: ERP 원래 검색바를 상세검색 버튼 아래에 띄운다(main.tsx 전역 스타일이 위치를 잡는다).
  useEffect(() => {
    const v = search.view
    if (!detail) {
      v.removeAttribute("data-pa-ux-detail")
      return
    }
    const place = () => {
      const r = detailBtn.current?.getBoundingClientRect()
      if (r) v.style.setProperty("--pa-ux-detail-top", `${Math.round(r.bottom + 8)}px`)
    }
    place()
    search.showSearchTab()
    v.setAttribute("data-pa-ux-detail", "open")
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDetail(false)
    window.addEventListener("resize", place)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("resize", place)
      window.removeEventListener("keydown", onKey)
      v.removeAttribute("data-pa-ux-detail")
    }
  }, [detail, search])

  // 오른쪽 위: ERP 첫 버튼(주문수집)을 맨 오른쪽 강조 버튼으로, 나머지는 ERP 순서대로 그 앞에.
  const actions = s.actions.length ? [...s.actions.slice(1), s.actions[0]] : []

  return (
    <div className="bg-background text-foreground">
      {/* 1. 제목 줄 */}
      <div className="flex h-12 items-center justify-between gap-4 px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" aria-label="메뉴 열기" className="grid size-6 cursor-pointer place-items-center text-foreground hover:text-foreground" onClick={openDrawer}>
            <Menu className="size-5" />
          </button>
          <h1 className="flex items-center gap-2 whitespace-nowrap">
            <span className="text-title font-semibold text-foreground">{title}</span>
            {s.total != null && <span className="text-body font-semibold text-brand tabular-nums">{s.total.toLocaleString()}</span>}
          </h1>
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
      <div className={cn("flex items-center justify-between gap-3 px-5", s.hasWord ? "mt-3" : "mt-1")}>
        {s.hasDate ? (
          <div className="flex flex-wrap items-center gap-2">
            <Select value={s.form.date_type} options={s.dateTypes} onChange={(v) => (search.set({ date_type: v }), search.search())} className="rounded-lg" aria-label="날짜 종류" />
            <div className="flex items-center gap-2 rounded-lg bg-field">
              <DateButton value={s.form.sdate} onChange={(v) => search.setDate("sdate", v)} label="시작일" />
              <span className="text-title text-muted-foreground">~</span>
              <DateButton value={s.form.edate} onChange={(v) => search.setDate("edate", v)} label="종료일" />
            </div>
            <div role="group" aria-label="기간" className="flex items-center gap-1 rounded-lg bg-field p-1">
              {DATE_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={s.form.selectDate === p.key}
                  onClick={() => search.preset(p.key)}
                  className={cn(
                    "cursor-pointer rounded px-3 py-1 text-body font-medium text-muted-foreground hover:text-foreground",
                    s.form.selectDate === p.key && "bg-background text-foreground ring-1 ring-border",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-3">
          <GhostButton ref={detailBtn} pressed={detail} onClick={() => setDetail((d) => !d)}>
            {detail ? <X className="size-4" /> : <SlidersHorizontal className="size-4" />} 상세검색
          </GhostButton>
          <GhostButton onClick={() => search.reset()}>
            <RotateCcw className="size-4" /> 조건 초기화
          </GhostButton>
        </div>
      </div>

      <div className="mt-[23px] h-px bg-field" />

      {/* 4. 상태 탭 · 국내/해외 · 처리 버튼 */}
      {(s.states.length > 0 || s.tabs.length > 0 || s.tools.length > 0) && (
        <div className="mt-3.5 mb-3 flex items-center justify-between gap-4 px-5">
          <div className="flex items-center gap-1">
            {s.states.map((t) => (
              <button
                key={t.label}
                type="button"
                aria-pressed={t.active}
                onClick={() => t.el.click()}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-1 text-title whitespace-nowrap",
                  t.active ? "bg-primary" : "hover:bg-muted",
                )}
              >
                <span className={cn("font-semibold", t.active ? "text-primary-foreground" : "text-muted-foreground")}>{t.label}</span>
                <span
                  className={cn(
                    "font-medium tabular-nums",
                    t.active ? "text-muted-foreground" : /보류/.test(t.label) ? "text-warning-fg" : t.count && t.count !== "0" ? "text-subtle-foreground" : "text-subtle-foreground",
                  )}
                >
                  {t.count}
                </span>
              </button>
            ))}
            {s.tabs.length > 1 && (
              <div role="group" aria-label="쇼핑몰 구분" className="ml-3 flex items-center gap-1 rounded-lg bg-muted p-1">
                {s.tabs.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    aria-pressed={t.active}
                    onClick={() => t.el.click()}
                    className={cn(
                      "cursor-pointer rounded px-2.5 py-0.5 text-table font-medium text-muted-foreground hover:text-foreground",
                      t.active && "bg-background text-foreground ring-1 ring-border",
                    )}
                  >
                    {t.label} <span className="tabular-nums text-subtle-foreground">{t.count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {s.tools.map((t) => (
              <button
                key={t.label}
                type="button"
                disabled={t.disabled}
                onClick={() => t.el.click()}
                className="relative flex cursor-pointer items-center rounded-md border border-border px-2.5 py-1 text-table font-medium whitespace-nowrap text-foreground hover:bg-muted/60 disabled:cursor-default disabled:opacity-50"
              >
                {t.label}
                {t.badge && t.badge !== "0" && (
                  <span className="ml-1.5 rounded-full bg-warning px-1.5 text-caption text-primary-foreground tabular-nums">{t.badge}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
      {!(s.states.length > 0 || s.tabs.length > 0 || s.tools.length > 0) && <div className="h-3" />}
    </div>
  )
}

function WordRow({ search, keyItems, form }: { search: ErpSearch; keyItems: Option[]; form: { search_key: string; search_type: string; search_word: string } }) {
  // 입력 중에는 내 값을 보이고, 입력칸을 벗어나면 ERP 값(초기화 등)을 따라간다.
  const [word, setWord] = useState(form.search_word)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setWord(form.search_word)
  }, [form.search_word, focused])
  const submit = () => {
    search.set({ search_word: word })
    search.search()
  }
  return (
    <div className="mt-3 flex items-stretch gap-2 px-5">
      <div className="flex min-w-0 flex-1 items-stretch overflow-hidden rounded-lg bg-field">
        {keyItems.length > 0 && <Select value={form.search_key} options={keyItems} onChange={(v) => search.set({ search_key: v })} className="border-r border-input" aria-label="검색 항목" />}
        <Select
          value={form.search_type}
          options={[
            { label: "부분일치", value: "partial" },
            { label: "완전일치", value: "exact" },
          ]}
          onChange={(v) => search.set({ search_type: v })}
          className="border-r border-input"
          aria-label="일치 방식"
        />
        <input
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
          className="min-w-0 flex-1 bg-transparent px-4 py-2 text-body font-medium text-foreground outline-none placeholder:text-muted-foreground"
        />
      </div>
      <button
        type="button"
        onClick={submit}
        className="flex w-[100px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-body font-medium text-primary-foreground hover:bg-primary/90"
      >
        <Search className="size-4" /> 검색
      </button>
    </div>
  )
}

function Select({
  value,
  options,
  onChange,
  className,
  ...rest
}: {
  value: string
  options: Option[]
  onChange: (v: string) => void
  className?: string
  "aria-label": string
}) {
  const label = options.find((o) => o.value === value)?.label ?? options[0]?.label ?? ""
  return (
    <label className={cn("relative flex shrink-0 cursor-pointer items-center gap-2.5 bg-field px-3 py-2 hover:bg-field-hover", className)}>
      <span className="text-body font-medium whitespace-nowrap text-muted-foreground">{label}</span>
      <ChevronDown className="size-5 text-muted-foreground" strokeWidth={1.75} />
      {/* 실제 고르기는 브라우저 기본 목록을 쓴다(키보드·검색 지원). 글자는 위에서 그린다. */}
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={rest["aria-label"]} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function DateButton({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <label className="relative flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-field-hover">
      <Calendar className="size-5 text-muted-foreground" strokeWidth={1.75} />
      <span className="text-body font-medium text-muted-foreground tabular-nums">{value ? value.replaceAll("-", ".") : "-"}</span>
      <input
        ref={ref}
        type="date"
        value={value}
        aria-label={label}
        onClick={(e) => {
          e.preventDefault()
          ref.current?.showPicker?.()
        }}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
  )
}

const GhostButton = ({
  children,
  onClick,
  pressed,
  ref,
}: {
  children: ReactNode
  onClick: () => void
  pressed?: boolean
  ref?: React.Ref<HTMLButtonElement>
}) => (
  <button
    ref={ref}
    type="button"
    aria-pressed={pressed}
    onClick={onClick}
    className={cn(
      "flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-body font-medium whitespace-nowrap text-foreground hover:bg-muted",
      pressed && "bg-muted",
    )}
  >
    {children}
  </button>
)

function ActionButton({ action: a, primary }: { action: MirrorButton; primary: boolean }) {
  const I = ACTION_ICONS[a.label]
  const cls = cn(
    "flex cursor-pointer items-center justify-center gap-1 rounded-md px-3 py-1 text-body font-medium whitespace-nowrap disabled:cursor-default disabled:opacity-50",
    primary ? "bg-primary text-primary-foreground hover:bg-primary/90" : "border border-border text-foreground hover:bg-muted/60",
  )
  const body = (
    <>
      {I && <I className="size-4" strokeWidth={1.75} />}
      {ACTION_LABELS[a.label] ?? a.label}
    </>
  )
  if (a.items?.length) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" disabled={a.disabled} className={cls}>
            {body}
            <ChevronDown className="size-3.5 opacity-60" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          {a.items.map((it) => (
            <DropdownMenuItem key={it.label} disabled={it.disabled} onSelect={() => it.el.click()} className="text-table">
              {it.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
  return (
    <button type="button" disabled={a.disabled} onClick={() => a.el.click()} className={cls}>
      {body}
    </button>
  )
}
