import { RadioGroup, RadioItem } from "@/components/ui/radio-item"
import { ListButton } from "@/components/ui/list-button"
/*
 * 열 머리 필터: 머리칸의 깔때기 버튼, 거를 값을 고르는 창, 도구 줄의 「걸린 필터」 칩.
 *
 * - 값은 ERP 검색바에 쓰고 ERP 검색으로 다시 불러온다(erp-search). 그래서 전체선택·엑셀·일괄 작업·페이지 수가 화면과 같다.
 * - 여러 개 고르기(쇼핑몰): 체크박스로 고르고 「적용」. 항목에 마우스를 올리면 나오는 「이것만」은 바로 검색한다.
 * - 하나 고르기(배송처·매칭 여부 등): 누르면 바로 검색한다.
 * - 쇼핑몰: 하나는 ERP 상세검색 쇼핑몰 칸, 둘 이상은 멀티검색 칸에 넣는다(erp-search).
 *   건수는 쇼핑몰 조건을 제외한 전체 검색 결과 기준이다.
 */
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react"
import { Funnel, Plus, X } from "@/components/icons"

import { SearchInput } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverFooter, PopoverTrigger } from "@/components/ui/popover"
import { cn, formatCount } from "@/lib/utils"
import { ErpSearch, type FilterOption, type HeaderFilter } from "@/bridge/erp-search"
import type { ShopCounts } from "@/bridge/shop-counts"
import { corpGroups, pickedCorps, type CorpGroup } from "@/lib/corp"
import { CorpChip } from "@/ui/CorpChip"

/** 표가 있는 ERP 화면의 검색바에 붙는다. 없으면 null(필터를 그리지 않는다). */
export function useTableSearch(gridEl: HTMLElement, shared?: ErpSearch | null): ErpSearch | null {
  const [search, setSearch] = useState<ErpSearch | null>(null)
  useEffect(() => {
    if (shared !== undefined) return
    const view = gridEl.closest<HTMLElement>('[ui-view^="main."]')
    const s = view ? ErpSearch.attach(view) : null
    setSearch(s)
    return () => s?.detach()
  }, [gridEl, shared])
  return shared === undefined ? search : shared
}

const noop = () => () => {}
const zero = () => 0

/** 지금 화면의 열 머리 필터(ERP 검색 값이 바뀌면 다시 읽는다). */
export function useHeaderFilters(search: ErpSearch | null): HeaderFilter[] {
  const version = useSyncExternalStore(search?.subscribe ?? noop, search?.getVersion ?? zero)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => search?.filters() ?? [], [search, version])
}

export interface FilterCounts {
  ready?: ShopCounts
  load?: (signal: AbortSignal, progress: (counts: ShopCounts) => void) => Promise<ShopCounts>
}

// 창 안의 키·마우스가 표(칸 이동·행 선택·머리칸 끌기)로 올라가지 않게 막는다. 창은 포털이지만 React 이벤트는 부모로 전달된다.
export const popoverStop = {
  onKeyDown: (e: React.SyntheticEvent) => e.stopPropagation(),
  onClick: (e: React.SyntheticEvent) => e.stopPropagation(),
  onDoubleClick: (e: React.SyntheticEvent) => e.stopPropagation(),
  onMouseDown: (e: React.SyntheticEvent) => e.stopPropagation(),
  onPointerDown: (e: React.SyntheticEvent) => e.stopPropagation(),
  onDragStart: (e: React.SyntheticEvent) => e.stopPropagation(),
  onContextMenu: (e: React.SyntheticEvent) => e.stopPropagation(),
}

const filterPanelClass = "flex max-h-(--radix-popover-content-available-height) w-72 max-w-[calc(100vw-24px)] flex-col overflow-y-auto overscroll-contain p-0 text-table font-normal text-foreground"

/** 머리칸 오른쪽 깔때기. 걸려 있으면 채운 모양. */
export function HeaderFilterButton({ filter, counts, onApply }: { filter: HeaderFilter; counts?: FilterCounts; onApply: (values: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const on = filter.selected.length > 0
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-xs"
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
          onKeyDown={(e) => e.stopPropagation()}
          aria-label={`${filter.label} 필터${on ? " (걸림)" : ""}`}
          title={`${filter.label} 필터`}
          className={cn(
            "rounded text-subtle-foreground hover:text-foreground",
            on && "bg-field-hover text-foreground",
            "data-[state=open]:bg-field-hover data-[state=open]:text-foreground",
          )}
        >
          <Funnel className={cn("size-4", on && "fill-current")} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className={filterPanelClass} {...popoverStop}>
        <FilterPanel filter={filter} counts={counts} onApply={onApply} onClose={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
}

/** 거를 값을 고르는 창의 내용(머리칸·칩·필터 추가가 같이 쓴다). */
function FilterPanel({ filter, counts: source, onApply, onClose }: { filter: HeaderFilter; counts?: FilterCounts; onApply: (values: string[]) => void; onClose: () => void }) {
  const [loaded, setLoaded] = useState<{ source: FilterCounts; result?: ShopCounts }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!source?.load || source.ready) return
    const controller = new AbortController()
    const { signal } = controller
    const update = (result: ShopCounts) => {
      if (!signal.aborted) setLoaded({ source, result })
    }
    source.load(signal, update).then(update, () => {
      if (signal.aborted) return
      controller.abort()
      setLoaded({ source })
    })
    return () => controller.abort()
  }, [source, attempt])
  const counts = source?.ready ?? (loaded && loaded.source === source ? loaded.result : undefined)
  const apply = (v: string[]) => {
    onApply(v)
    onClose()
  }
  return <>
    {source && !source.ready && (
      <div className="flex items-center justify-between px-3 py-2 text-label text-muted-foreground" role="status">
        {loaded?.source === source && !counts ? <>
          건수를 불러오지 못했습니다.
          <Button variant="ghost" size="xs" onClick={() => { setLoaded(undefined); setAttempt(n => n + 1) }}>다시 불러오기</Button>
        </> : "전체 주문 집계 중…"}
      </div>
    )}
    {filter.multi
      ? <MultiPanel filter={filter} counts={counts} onApply={apply} onClose={onClose} />
      : <SinglePanel filter={filter} counts={counts} onApply={apply} />}
  </>
}

function SinglePanel({ filter, counts, onApply }: { filter: HeaderFilter; counts?: ShopCounts; onApply: (values: string[]) => void }) {
  const cur = filter.selected[0] ?? ""
  const [q, setQ] = useState("")
  const k = q.trim().toLowerCase()
  const items = [{ value: "", label: "전체" } as FilterOption, ...filter.options].filter((o) => !k || !o.value || optionText(o).toLowerCase().includes(k))
  return (
    <div className="flex min-h-0 flex-col">
    {filter.options.length > 8 && (
      <div className="p-2 pb-0">
        <SearchBox value={q} onChange={setQ} placeholder={`${filter.label} 찾기`} />
      </div>
    )}
    {/* 고르면 바로 적용하고 닫으므로 방향키는 옮기기만 한다. */}
    <RadioGroup manual aria-label={filter.label} className="max-h-80 overflow-y-auto overscroll-contain p-1">
      {items.map((o) => (
        <RadioItem key={o.value} checked={cur === o.value}
          onSelect={() => onApply(cur === o.value ? filter.selected : o.value ? [o.value] : [])}>
          <OptionLabel option={o} />
          {counts && <span className="ml-auto tabular-nums">{(o.value ? counts.byValue.get(o.value) : counts.rows)?.toLocaleString() ?? "…"}</span>}
        </RadioItem>
      ))}
    </RadioGroup>
    {items.length === 1 && <EmptyMessage>{k ? "찾는 항목이 없습니다." : "선택할 항목이 없습니다."}</EmptyMessage>}
    {filter.note && <p className="face-panel bg-background px-3 py-2 text-label text-muted-foreground">{filter.note}</p>}
    </div>
  )
}

/** 고를 값 글자: 「법인 쇼핑몰 별칭 (ID)」. 찾기·요약에도 같은 순서를 쓴다. */
export function optionText(o: FilterOption): string {
  return [o.corp, o.label, o.alias, o.sub && `(${o.sub})`].filter(Boolean).join(" ")
}

/** 고를 값 한 줄. 법인으로 묶어 보일 때는 법인 칩을 묶음 줄에만 둔다(showCorp=false). */
function OptionLabel({ option: o, muted, showCorp = true }: { option: FilterOption; muted?: boolean; showCorp?: boolean }) {
  return (
    <span className="min-w-0 flex-1 truncate" title={optionText(o)}>
      {showCorp && o.corp && <CorpChip corp={o.corp} className={cn("mr-2", muted && "opacity-50")} />}
      {o.label}
      {o.alias && <span className={muted ? undefined : "font-medium text-foreground"}> {o.alias}</span>}
      {o.sub && <span className={muted ? undefined : "text-muted-foreground"}> ({o.sub})</span>}
    </span>
  )
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <SearchInput autoFocus withIcon containerClassName="mb-1" value={value} onValueChange={onChange} placeholder={placeholder} />
}

/** 일부만 집계된 동안에는 합계를 확정하지 않는다. */
function orderCount(options: FilterOption[], counts?: ShopCounts) {
  if (!counts || !options.every(o => counts.byValue.has(o.value))) return null
  return options.reduce((total, o) => total + (counts.byValue.get(o.value) ?? 0), 0)
}

function MultiPanel({ filter, counts, onApply, onClose }: { filter: HeaderFilter; counts?: ShopCounts; onApply: (values: string[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<Set<string>>(() => new Set(filter.selected))
  const [q, setQ] = useState("")
  const isEmpty = (v: string) => counts?.byValue.get(v) === 0
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase()
    const list = k ? filter.options.filter((o) => optionText(o).toLowerCase().includes(k)) : filter.options
    if (!counts || counts.byValue.size < filter.options.length) return list
    return [...list.filter(o => counts.byValue.get(o.value)), ...list.filter(o => !counts.byValue.get(o.value))]
  }, [filter.options, q, counts])
  const pickable = shown.filter((o) => !isEmpty(o.value) || picked.has(o.value))
  const all = pickable.length > 0 && pickable.every((o) => picked.has(o.value))
  const some = !all && pickable.some((o) => picked.has(o.value))
  const searching = !!q.trim()
  const visibleRows = searching ? orderCount(shown, counts) : counts?.rows
  const shownValues = new Set(shown.map(o => o.value))
  const outside = [...picked].filter(value => !shownValues.has(value)).length
  const changed = picked.size !== filter.selected.length || filter.selected.some((v) => !picked.has(v))
  const toggle = (v: string) =>
    setPicked((p) => {
      const n = new Set(p)
      if (n.has(v)) n.delete(v)
      else n.add(v)
      return n
    })
  const countOf = (v: string) => counts?.byValue.get(v)
  const groups = useMemo(() => corpGroups(shown), [shown])

  const renderOption = (o: FilterOption, inGroup: boolean) => {
    const n = countOf(o.value)
    const off = isEmpty(o.value) && !picked.has(o.value)
    return (
      <div
        key={o.value}
        aria-disabled={off || undefined}
        className={cn("group/opt flex h-8 items-center gap-2 rounded-md pr-2", inGroup ? "pl-6" : "pl-2", off ? "text-subtle-foreground" : picked.has(o.value) ? "face-picked bg-row-selected hover:bg-row-selected-hover" : "hover:bg-row-hover focus-within:bg-row-hover")}
      >
        <label className={cn("flex min-w-0 flex-1 items-center gap-2", !off && "cursor-pointer")}>
          <Checkbox disabled={off} checked={picked.has(o.value)} onCheckedChange={() => toggle(o.value)} />
          <OptionLabel option={o} muted={off} showCorp={!inGroup} />
        </label>
        {n != null && <span className={cn("text-label tabular-nums", !off && "group-hover/opt:hidden group-focus-within/opt:hidden", n ? "text-muted-foreground" : "text-subtle-foreground")}>{n.toLocaleString()}</span>}
        {!off && (
          <Button variant="outline" size="xs" className="hidden bg-background group-hover/opt:inline-flex group-focus-within/opt:inline-flex" onClick={() => onApply([o.value])}>
            이것만
          </Button>
        )}
      </div>
    )
  }

  /** 법인 줄: 누르면 그 법인 계정 전체를 켜고 끈다. 스크롤해도 다음 법인 줄이 올 때까지 위에 붙어 있다(묶음마다 sticky). */
  const renderGroupRow = (g: CorpGroup<FilterOption>) => {
    const can = g.options.filter((o) => !isEmpty(o.value) || picked.has(o.value))
    const on = can.length > 0 && can.every((o) => picked.has(o.value))
    const part = !on && can.some((o) => picked.has(o.value))
    const n = orderCount(g.options, counts)
    return (
      <div className={cn("group/opt sticky top-0 z-10 flex h-8 items-center gap-2 rounded-md bg-muted px-2 font-medium", can.length ? "hover:bg-field-hover focus-within:bg-field-hover" : "text-subtle-foreground")}>
        <label className={cn("flex min-w-0 flex-1 items-center gap-2", can.length > 0 && "cursor-pointer")}>
          <Checkbox
            disabled={!can.length}
            checked={on ? true : part ? "indeterminate" : false}
            onCheckedChange={() =>
              setPicked((p) => {
                const next = new Set(p)
                can.forEach((o) => (on ? next.delete(o.value) : next.add(o.value)))
                return next
              })
            }
            aria-label={g.corp ? `법인 ${g.corp} 전체` : "법인 없음 전체"}
          />
          {g.corp ? <CorpChip corp={g.corp} /> : <span className="text-muted-foreground">법인 없음</span>}
          <span className="text-caption font-normal text-muted-foreground">{g.options.length}개 계정</span>
        </label>
        {n != null && <span className={cn("text-label font-normal tabular-nums text-muted-foreground", can.length > 0 && "group-hover/opt:hidden group-focus-within/opt:hidden")}>{n.toLocaleString()}</span>}
        {can.length > 0 && (
          <Button variant="outline" size="xs" className="hidden bg-background group-hover/opt:inline-flex group-focus-within/opt:inline-flex" onClick={() => onApply(can.map((o) => o.value))}>
            이것만
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-col">
      <div className="p-2 pb-1">
        {filter.options.length > 8 && <SearchBox value={q} onChange={setQ} placeholder={`${filter.label} 찾기`} />}
        <label className={cn("flex h-8 items-center gap-2 rounded-md px-2 font-medium",
          pickable.length ? "cursor-pointer hover:bg-accent" : "text-subtle-foreground")}>
          <Checkbox
            disabled={!pickable.length}
            checked={all ? true : some ? "indeterminate" : false}
            onCheckedChange={() =>
              setPicked((p) => {
                const n = new Set(p)
                pickable.forEach((o) => (all ? n.delete(o.value) : n.add(o.value)))
                return n
              })
            }
          />
          <span className="flex-1">{searching ? "검색 결과 전체" : "전체"}</span>
          {visibleRows != null && <span className="text-label text-muted-foreground tabular-nums">{formatCount(visibleRows)}건</span>}
        </label>
      </div>
      <div className="max-h-72 overflow-y-auto overscroll-contain px-2 pb-2">
        {groups
          ? groups.map((g) => (
              <section key={g.corp ?? ""} aria-label={g.corp ? `법인 ${g.corp}` : "법인 없음"}>
                {renderGroupRow(g)}
                {g.options.map((o) => renderOption(o, true))}
              </section>
            ))
          : shown.map((o) => renderOption(o, false))}
        {shown.length === 0 && <EmptyMessage>찾는 항목이 없습니다.</EmptyMessage>}
      </div>
      {picked.size > 0 && <p className="shrink-0 px-3 pb-2 text-label text-muted-foreground tabular-nums">
        계정 {formatCount(picked.size)}개 선택
        {outside > 0 && <span className="text-warning-fg"> · 검색 결과 밖 {formatCount(outside)}개</span>}
      </p>}
      <PopoverFooter>
        <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={!filter.selected.length} onClick={() => onApply([])}>
          초기화
        </Button>
        <span className="flex-1" />
        <Button variant="outline" size="sm" onClick={onClose}>
          취소
        </Button>
        <Button size="sm" disabled={!changed} onClick={() => onApply([...picked])}>
          적용
        </Button>
      </PopoverFooter>
    </div>
  )
}

/** 고른 값 요약: 「쿠팡 외 2」, 법인 단위로 골랐으면 「법인 에이상사 외 1」 */
function summary(f: HeaderFilter): string {
  const corps = pickedCorps(f.options, f.selected)
  if (corps) return `법인 ${corps[0]}${corps.length > 1 ? ` 외 ${corps.length - 1}` : ""}`
  const first = f.options.find((o) => o.value === f.selected[0])
  // 같은 쇼핑몰에 계정이 여럿일 수 있어 계정도 붙인다.
  const name = first ? optionText(first) : f.selected[0]
  return f.selected.length > 1 ? `${name} 외 ${f.selected.length - 1}` : name
}

/**
 * 도구 줄의 「걸린 필터」 칩. 열이 숨었거나 화면 밖이어도 여기서 보이고, 눌러서 고치거나 ×로 푼다.
 * 숨긴 열의 필터는 「필터」 버튼에서 건다.
 */
export function FilterChips({
  filters,
  visibleColumns,
  counts,
  onApply,
  onClearAll,
}: {
  filters: HeaderFilter[]
  visibleColumns: Set<string>
  counts?: (f: HeaderFilter) => FilterCounts | undefined
  onApply: (id: string, values: string[]) => void
  onClearAll: () => void
}) {
  const active = filters.filter((f) => f.selected.length)
  const hidden = filters.filter((f) => !f.selected.length && !visibleColumns.has(f.column))
  if (!active.length && !hidden.length) return null
  return (
    <div className="mr-1 flex flex-wrap items-center gap-1">
      {active.map((f) => (
        <FilterChip key={f.id} filter={f} counts={counts?.(f)} onApply={(v) => onApply(f.id, v)}>
          <span className="text-muted-foreground">{f.label}</span>
          <b className="max-w-40 truncate font-semibold">{summary(f)}</b>
        </FilterChip>
      ))}
      {hidden.length > 0 && <AddFilter filters={hidden} counts={counts} onApply={onApply} />}
      {active.length > 1 && (
        <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={onClearAll}>
          모두 해제
        </Button>
      )}
    </div>
  )
}

function FilterChip({ filter, counts, onApply, children }: { filter: HeaderFilter; counts?: FilterCounts; onApply: (values: string[]) => void; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="inline-flex h-6 items-center rounded-md bg-field text-label">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" className="flex h-full min-w-0 cursor-pointer items-center gap-1 rounded-l-md pl-2 pr-1 outline-none hover:bg-field-hover focus-visible:ring-2 focus-visible:ring-ring">
            {children}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className={filterPanelClass} {...popoverStop}>
          <FilterPanel filter={filter} counts={counts} onApply={onApply} onClose={() => setOpen(false)} />
        </PopoverContent>
      </Popover>
      <button
        type="button"
        aria-label={`${filter.label} 필터 풀기`}
        onClick={() => onApply([])}
        className="grid size-6 cursor-pointer place-items-center rounded-r-md text-muted-foreground outline-none hover:bg-field-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-3" />
      </button>
    </span>
  )
}

/** 숨긴 열의 필터 걸기: 항목을 고르면 같은 창에서 그 필터의 값을 고른다. */
function AddFilter({ filters, counts, onApply }: { filters: HeaderFilter[]; counts?: (f: HeaderFilter) => FilterCounts | undefined; onApply: (id: string, values: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const [which, setWhich] = useState<string | null>(null)
  const f = filters.find((x) => x.id === which)
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setWhich(null)
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="xs" className="text-muted-foreground" title="숨긴 열로 거르기">
          <Plus /> 필터
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className={filterPanelClass} {...popoverStop}>
        {f ? (
          <>
            <p className="panel-heading px-3 pt-3 pb-1">{f.label}</p>
            <FilterPanel filter={f} counts={counts?.(f)} onApply={(v) => onApply(f.id, v)} onClose={() => setOpen(false)} />
          </>
        ) : (
          <div className="overflow-y-auto p-1">
            {filters.map((x) => (
              <ListButton
                key={x.id}
                onClick={() => setWhich(x.id)}
                className="h-8 w-full py-0"
              >
                {x.label}
              </ListButton>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
