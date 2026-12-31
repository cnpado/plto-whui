/*
 * 카테고리 템플릿 설정 창. 플토 창 안에 그린다(bridge/category-dialog).
 * 왼쪽에서 템플릿을 고르고 오른쪽에서 쇼핑몰별 카테고리를 확인한다. 두 목록은 따로 스크롤한다.
 * 펼친 쇼핑몰의 상세 양식은 플토 것이라 <slot name="detail">로 그 줄 아래에 보인다.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { ChevronDown, ChevronRight, Loader2, PanelLeftClose, PanelLeftOpen, Pin, Plus } from "@/components/icons"

import type { CategoryDialogSource, CategoryDialogView, CategoryShop, CategoryTemplate, ShopStatus, TemplateTab } from "@/bridge/category-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { FieldTrigger } from "@/components/ui/field-trigger"
import { SearchInput } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { moveSearchRow, SearchPopover } from "@/components/ui/search-popover"
import { FilterChip } from "@/components/ui/filter-chip"
import { cn } from "@/lib/utils"
import { DialogTitle } from "./DialogTitle"
import { DialogFooter } from "./DialogFooter"

const NOTES = [
  "이미 카테고리가 있는 상품도 여기서 고른 카테고리로 바뀝니다.",
  "연결된 쇼핑몰 상품에는 템플릿에 계정별로 지정한 카테고리가 들어갑니다.",
  "쇼핑몰에 이미 등록된 상품은 수정해서 전송해도 쇼핑몰의 카테고리가 바뀌지 않습니다.",
  "단일, 물류, 해외 상품이면서 옵션이 있는 쇼핑몰 상품은 카테고리가 바뀌지 않습니다.",
]
const NOTES_KEY = "whui:category-notes"
const savedNotes = () => {
  try {
    return localStorage.getItem(NOTES_KEY) === "open"
  } catch {
    return false
  }
}

const includes = (text: string, query: string) => text.toLowerCase().includes(query.trim().toLowerCase())

export function CategoryTemplateDialog({ source }: { source: CategoryDialogSource }) {
  const view = useSyncExternalStore(source.subscribe, source.view)
  const [list, setList] = useState(true)
  const root = useRef<HTMLDivElement>(null)
  // 템플릿을 고르기 전에는 할 일이 목록에만 있다.
  const listOpen = list || view.selected === null
  const focus = (name: "first" | "last") => root.current?.querySelector<HTMLElement>(name === "first" ? "header [aria-label=닫기]" : "[data-focus=last]")?.focus()

  return (
    <div
      ref={root}
      className="flex h-[min(960px,calc(100vh-64px))] flex-col overflow-hidden rounded-lg bg-background text-table text-foreground"
      // Esc만 플토에 넘겨 창을 닫는다. 나머지 키가 뒤 화면의 단축키로 새지 않게 한다.
      onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation() }}
    >
      <span tabIndex={0} aria-hidden onFocus={() => focus("last")} />
      <DialogTitle title="카테고리 템플릿 설정" onClose={source.close} />
      <Notes products={view.products} />
      <div className="flex min-h-0 flex-1 border-t border-table-line">
        <Templates open={listOpen} view={view} source={source} onCollapse={view.selected === null ? undefined : () => setList(false)} />
        <Shops view={view} source={source} expand={listOpen ? null : (
          <Button variant="outline" size="icon" title="템플릿 목록 펼치기" aria-label="템플릿 목록 펼치기" onClick={() => setList(true)}>
            <PanelLeftOpen />
          </Button>
        )} />
      </div>
      <DialogFooter panels>
        <p role="status" className="mr-auto min-w-0 text-muted-foreground">{nextStep(view)}</p>
        <Button data-focus="last" variant="outline" onClick={source.close}>닫기</Button>
        <Button disabled={!view.ready || view.selected === "new" || !!view.busy || view.opening !== null} onClick={source.apply} loading={view.busy === "apply"}>
          설정
        </Button>
      </DialogFooter>
      <span tabIndex={0} aria-hidden onFocus={() => focus("first")} />
    </div>
  )
}

/** 지금 「설정」을 누를 수 없는 이유, 또는 누르면 일어날 일 */
function nextStep({ selected, ready, shops, saveCount, products, busy, opening }: CategoryDialogView) {
  // 불러오는 동안에는 이전 템플릿의 값이 남아 있으므로 준비됐다고 알리지 않는다.
  if (busy === "template" || opening !== null) return "쇼핑몰 카테고리를 불러오는 중…"
  if (busy === "search") return "카테고리를 찾는 중입니다."
  if (selected === null) return "카테고리 템플릿을 선택하세요."
  const { none: empty, check } = shopCounts(shops)
  if (!ready || empty || check) {
    const left = [empty && `카테고리가 없는 쇼핑몰 ${empty}곳`, check && `확인이 필요한 쇼핑몰 ${check}곳`].filter(Boolean).join(", ")
    return left ? `${left}이 남았습니다.` : "쇼핑몰별 카테고리를 확인하세요."
  }
  if (selected === "new") return "템플릿을 저장하면 상품에 설정할 수 있습니다."
  if (saveCount) return `저장 예정인 쇼핑몰이 ${saveCount}곳 있습니다. ‘설정’을 누르면 템플릿에도 저장할지 묻습니다.`
  return `마스터상품 ${products.toLocaleString("ko-KR")}개에 적용할 준비가 됐습니다.`
}

function Notes({ products }: { products: number }) {
  const [open, setOpen] = useState(savedNotes)
  const toggle = () => {
    setOpen(!open)
    try { localStorage.setItem(NOTES_KEY, open ? "closed" : "open") } catch { /* 이번 창에만 적용 */ }
  }
  return (
    <section className="shrink-0 px-5 pb-3">
      <div className="flex flex-wrap items-center gap-x-2">
        <p className="text-body">
          선택한 마스터상품 <b className="font-semibold tabular-nums">{products.toLocaleString("ko-KR")}개</b>과 연결된 쇼핑몰 상품 전체의 카테고리를 바꿉니다.
        </p>
        <Button variant="ghost" size="sm" className="text-muted-foreground" aria-expanded={open} aria-controls="category-notes" onClick={toggle}>
          유의사항 {NOTES.length}개
          <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
        </Button>
      </div>
      <ol id="category-notes" hidden={!open} className="mt-2 list-decimal rounded-md bg-muted py-3 pr-4 pl-8 text-muted-foreground">
        {NOTES.map((note) => <li key={note}>{note}</li>)}
      </ol>
    </section>
  )
}

const TABS: { key: TemplateTab; label: string; empty: string }[] = [
  { key: "all", label: "전체", empty: "저장한 템플릿이 없습니다." },
  { key: "recently", label: "최근 사용", empty: "최근에 사용한 템플릿이 없습니다." },
  { key: "bookmark", label: "즐겨찾기", empty: "즐겨찾는 템플릿이 없습니다." },
]

/** 플토의 템플릿 이름은 「분류 : 이름」이다. */
function splitName(name: string) {
  const at = name.indexOf(" : ")
  return at < 0 ? { group: "", title: name } : { group: name.slice(0, at), title: name.slice(at + 3) }
}

function Templates({ view, source, open, onCollapse }: { open: boolean; view: CategoryDialogView; source: CategoryDialogSource; onCollapse?: () => void }) {
  const [tab, setTab] = useState<TemplateTab>("all")
  const [query, setQuery] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => { if (open) input.current?.focus() }, [open])
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [tab, query])
  const templates = view.templates[tab]
  const rows = useMemo(() => templates.filter((t) => includes(`${t.name} ${t.id}`, query)), [templates, query])
  const busy = !!view.busy || view.opening !== null

  return (
    <aside hidden={!open} aria-label="카테고리 템플릿" className="face-panel flex w-80 shrink-0 flex-col bg-background" onKeyDown={moveSearchRow}>
      <div className="flex shrink-0 flex-col gap-2 px-3 pt-3 pb-2">
        <div className="flex items-center gap-1">
          <h3 className="mr-auto pl-1 text-body font-semibold">템플릿</h3>
          <Button variant="outline" size="sm" aria-pressed={view.selected === "new"} disabled={busy} onClick={source.create}>
            <Plus /> 새 템플릿
          </Button>
          {onCollapse && (
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground" title="템플릿 목록 접기" aria-label="템플릿 목록 접기" onClick={onCollapse}>
              <PanelLeftClose />
            </Button>
          )}
        </div>
        <SearchInput ref={input} value={query} onValueChange={setQuery} placeholder="템플릿 이름이나 코드 찾기" aria-label="템플릿 찾기" autoComplete="off" spellCheck={false}
          onKeyDown={(e) => {
            // 찾는 말이 있으면 첫 Esc는 그것만 지운다.
            if (e.key === "Escape" && query && !e.nativeEvent.isComposing) {
              e.stopPropagation()
              setQuery("")
            }
          }} />
        <div role="group" aria-label="템플릿 범위" className="flex flex-wrap gap-1">
          {TABS.map(({ key, label }) => <FilterChip key={key} pressed={tab === key} onPressedChange={() => setTab(key)}>{label}</FilterChip>)}
        </div>
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        <ul aria-label="템플릿 목록">
          {rows.map((t) => <TemplateRow key={t.id} template={t} selected={t.id === view.selected} disabled={busy} onSelect={source.select} />)}
        </ul>
        {!rows.length && <EmptyMessage className="py-12">{query.trim() ? "맞는 템플릿이 없습니다." : TABS.find((t) => t.key === tab)!.empty}</EmptyMessage>}
      </div>
    </aside>
  )
}

function TemplateRow({ template, selected, disabled, onSelect }: { template: CategoryTemplate; selected: boolean; disabled: boolean; onSelect: (template: CategoryTemplate) => void }) {
  const { group, title } = splitName(template.name)
  return (
    <li>
      <ListButton data-row="" picked={selected} aria-current={selected || undefined} aria-disabled={disabled || undefined}
        className="w-full flex-col items-stretch gap-0 whitespace-normal" onClick={() => { if (!disabled && !selected) onSelect(template) }}>
        <span className="flex gap-2 text-label text-muted-foreground">
          <span className="min-w-0 flex-1 truncate">{group}</span>
          <span className="tabular-nums">{template.id}</span>
        </span>
        <span className={cn("break-words", selected && "font-semibold")}>{title}</span>
      </ListButton>
    </li>
  )
}

function Shops({ view, source, expand }: { view: CategoryDialogView; source: CategoryDialogSource; expand: ReactNode }) {
  const { selected, shops, busy } = view
  const working = !!busy || view.opening !== null
  const template = useMemo(() => Object.values(view.templates).flat().find((t) => t.id === selected), [view.templates, selected])
  const { group, title } = splitName(selected === "new" ? "새 템플릿" : template?.name ?? "이름을 확인하지 못한 템플릿")

  return (
    <section aria-label="쇼핑몰별 카테고리" className="flex min-w-0 flex-1 flex-col">
      {/* 플토가 그리는 상세는 펼친 줄이 없을 때도 자리가 있어야 열림 여부를 잴 수 있다. */}
      {selected === null && <div hidden><slot name="detail" /></div>}
      {selected === null ? (
        <EmptyMessage className="m-auto">왼쪽에서 템플릿을 고르면 쇼핑몰별 카테고리가 보입니다.</EmptyMessage>
      ) : (
        <>
          <div className="flex shrink-0 flex-col gap-3 px-5 pt-3 pb-3">
            <div className="flex items-center gap-3">
              {expand}
              <div className="mr-auto min-w-0">
                {group && <p className="truncate text-label text-muted-foreground">{group}</p>}
                <h3 className="panel-heading break-words">{title}</h3>
              </div>
              <Button variant={selected === "new" ? "default" : "outline"} disabled={!view.saveCount || working} onClick={source.save} loading={busy === "save"}>
                템플릿 저장{view.saveCount > 0 && ` (${view.saveCount}/${shops.length})`}
              </Button>
            </div>
          </div>
          <ShopList key={selected} view={view} source={source} working={working} />
        </>
      )}
    </section>
  )
}

const COLUMNS = "grid grid-cols-[24px_120px_160px_minmax(0,1fr)_72px] items-center gap-x-2 px-3"

const FILTERS = [["all", "전체"], ["check", "확인 필요"], ["none", "카테고리 없음"]] as const
type ShopFilter = typeof FILTERS[number][0]
const shopCounts = (shops: CategoryShop[]) => ({
  all: shops.length,
  check: shops.filter(s => s.status === "check").length,
  none: shops.filter(s => s.status === "none").length,
})

export function ShopList({ view, source, working, onPin }: {
  view: CategoryDialogView
  source: Pick<CategoryDialogSource, "toggle" | "choose" | "search">
  working: boolean
  onPin?: (shop: number) => void
}) {
  const { shops, open, opening, busy } = view
  const [word, setWord] = useState(view.searched)
  const [filter, setFilter] = useState<ShopFilter>("all")
  const counts = shopCounts(shops)
  // 쇼핑몰별로 정한 값은 초안이다. 새 검색어를 쓸 때는 이전 추천만 숨긴다.
  const stale = !!view.searched && word.trim() !== view.searched
  const visible = (shop: CategoryShop) => filter === "all" || shop.status === filter
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [filter, view.searched])
  // 아래쪽 줄을 펼치면 상세가 보이도록 그 줄을 위로 올린다. 상세는 늦게 그려지므로 커지는 동안 따라가고, 사용자가 움직이면 멈춘다.
  useEffect(() => {
    const box = scroller.current
    const row = open === null ? null : box?.querySelector<HTMLElement>(`[data-shop="${open}"]`)
    if (!box || !row) return
    const top = () => row.getBoundingClientRect().top - box.getBoundingClientRect().top
    if (top() >= 0 && top() <= box.clientHeight / 3) return
    const observer = new ResizeObserver(() => box.scrollBy({ top: top() }))
    observer.observe(row)
    const stop = () => observer.disconnect()
    const timer = window.setTimeout(stop, 2000)
    const moves = ["wheel", "pointerdown", "keydown"] as const
    moves.forEach((name) => box.addEventListener(name, stop, { passive: true }))
    return () => {
      stop()
      window.clearTimeout(timer)
      moves.forEach((name) => box.removeEventListener(name, stop))
    }
  }, [open, filter])
  if (!shops.length) return <>
    <div hidden><slot name="detail" /></div>
    <EmptyMessage className="m-auto">연결된 쇼핑몰 상품이 없어 마스터상품의 카테고리만 바뀝니다.</EmptyMessage>
  </>
  return (
    <>
      {(open === null || !shops[open] || !visible(shops[open])) && <div hidden><slot name="detail" /></div>}
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-5 pb-3">
        <form className="flex min-w-80 max-w-xl flex-1 gap-2" onSubmit={e => {
          e.preventDefault()
          if (!word.trim() || working) return
          setFilter("all")
          source.search(word.trim())
        }}>
          <SearchInput containerClassName="flex-1" value={word} onValueChange={setWord} readOnly={working}
            placeholder="쇼핑몰 카테고리 검색 (예: 생활용품)" aria-label="쇼핑몰 카테고리 검색" autoComplete="off" spellCheck={false} />
          <Button type="submit" variant="outline" disabled={!word.trim() || working} loading={busy === "search"}>검색</Button>
        </form>
        <div role="group" aria-label="쇼핑몰 상태" className="ml-auto flex gap-1">
          {FILTERS.map(([key, label]) => <FilterChip key={key} pressed={filter === key}
            disabled={working || !counts[key] && filter !== key}
            onPressedChange={on => setFilter(on ? key : "all")}>
            {label} <span className="font-normal tabular-nums">{counts[key]}</span>
          </FilterChip>)}
        </div>
        {stale && !working && <div className="flex w-full min-w-0 items-center gap-2 text-label">
          <span className="truncate text-muted-foreground" title={view.searched}>‘{view.searched}’ 검색 후 정한 카테고리는 그대로입니다.</span>
          <Button variant="link" size="sm" className="px-0" onClick={() => setWord(view.searched)}>이전 후보 보기</Button>
        </div>}
      </div>
      <div aria-hidden className="shrink-0 px-5">
        <div className={cn(COLUMNS, "h-8 rounded-md bg-muted text-label font-medium text-muted-foreground")}>
          <span /><span>쇼핑몰</span><span>아이디</span><span>카테고리</span><span />
        </div>
      </div>
      <div ref={scroller} aria-busy={busy === "template" || busy === "search"}
        className={cn("min-h-0 flex-1 overflow-y-auto px-5 pb-4 [overflow-anchor:none]", (busy === "template" || busy === "search") && "opacity-50")}>
        <ul aria-label="쇼핑몰별 카테고리">
          {/* 원래 줄 번호로 쇼핑몰과 상세 양식을 연결한다. */}
          {shops.map((shop, i) => visible(shop) && (
            <li key={shop.key} data-shop={i} className="border-b border-table-line">
              <ShopRow shop={stale ? { ...shop, candidates: [] } : shop} searched={stale ? "" : view.searched} open={open === i} loading={opening === i} disabled={working}
                onToggle={() => source.toggle(i)} onChoose={(c) => source.choose(i, c)} onPin={onPin && (() => onPin(i))} />
              {open === i && <div className="mb-3 overflow-x-auto rounded-lg bg-muted"><slot name="detail" /></div>}
            </li>
          ))}
        </ul>
        {!counts[filter] && <div className="py-10 text-center">
          <EmptyMessage>
            {filter === "none" ? "모든 쇼핑몰에 카테고리가 있습니다." : "확인할 쇼핑몰이 없습니다."}
          </EmptyMessage>
          <Button variant="link" size="sm" onClick={() => setFilter("all")}>전체 보기</Button>
        </div>}
      </div>
    </>
  )
}

const STATUS: Record<ShopStatus, { label: string; tone: "success" | "danger" } | null> = {
  none: null,
  saved: null,
  pending: { label: "저장 예정", tone: "success" },
  check: { label: "확인 필요", tone: "danger" },
}

/** 카테고리 칸에 값이 없을 때의 안내 */
function emptyText(shop: CategoryShop, searched: string) {
  if (!searched) return "카테고리 없음"
  return shop.searchable ? "검색 결과가 없습니다. 펼쳐서 직접 고르세요." : "검색을 지원하지 않는 쇼핑몰입니다. 펼쳐서 직접 고르세요."
}

function ShopRow({ shop, searched, open, loading, disabled, onToggle, onChoose, onPin }: {
  shop: CategoryShop
  searched: string
  open: boolean
  loading: boolean
  disabled: boolean
  onToggle: () => void
  onChoose: (candidate: number | null) => void
  onPin?: () => void
}) {
  const status = STATUS[shop.status]
  return (
    <div className={cn(COLUMNS, "min-h-11 cursor-pointer rounded-md py-1 hover:bg-accent")} onClick={() => { if (!disabled) onToggle() }}>
      <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-expanded={open} aria-disabled={disabled || undefined} aria-label={`${shop.name} ${shop.account} 상세`}>
        {loading ? <Loader2 className="motion-safe:animate-spin" /> : <ChevronRight className={cn("transition-transform", open && "rotate-90")} />}
      </Button>
      <span className="flex min-w-0 items-center gap-1">
        <span className="min-w-0 break-words">{shop.name}</span>
        {onPin ? (
          <Button variant="ghost" size="icon-xs" disabled={disabled} aria-pressed={shop.pinned} aria-label={`${shop.name} ${shop.account} 고정`} title={shop.pinned ? "고정 해제" : "고정하면 검색해도 바뀌지 않습니다"}
            className={cn(!shop.pinned && "text-subtle-foreground")} onClick={(e) => { e.stopPropagation(); onPin() }}>
            <Pin className={cn(shop.pinned && "fill-current")} />
          </Button>
        ) : shop.pinned && <Pin role="img" aria-label="고정됨" className="size-3 shrink-0 text-muted-foreground" />}
      </span>
      <span className="min-w-0 truncate text-muted-foreground" title={shop.account}>{shop.account}</span>
      {shop.candidates.length ? (
        <Candidates shop={shop} disabled={disabled} onChoose={onChoose} />
      ) : (
        <span className={cn("min-w-0 break-words", !shop.category && "text-muted-foreground")}>{shop.category || emptyText(shop, searched)}</span>
      )}
      {status ? <Badge tone={status.tone}>{status.label}</Badge> : <span />}
    </div>
  )
}

/** 한 번에 그릴 후보 수. 더 있으면 찾기로 줄이도록 안내한다. */
const SHOWN = 100

function Candidates({ shop, disabled, onChoose }: { shop: CategoryShop; disabled: boolean; onChoose: (candidate: number | null) => void }) {
  return (
    // 줄 전체가 펼치기 버튼이라 후보를 고르는 클릭은 여기서 멈춘다.
    <div className="min-w-0" onClick={(e) => e.stopPropagation()}>
      <SearchPopover search="후보에서 찾기" placeholder="후보에서 찾기" disabled={disabled}
        trigger={<FieldTrigger className="h-auto min-h-8 w-full py-1 text-left text-table" aria-label={`${shop.name} ${shop.account} 카테고리 후보`}>
          <span className={cn("min-w-0 flex-1 break-words", !shop.category && "text-muted-foreground")}>{shop.category || "카테고리 선택"}</span>
          <span className="shrink-0 text-label text-muted-foreground tabular-nums">후보 {shop.candidates.length}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </FieldTrigger>}>
        {(query, close) => {
          const found = shop.candidates.map((name, index) => ({ name, index })).filter((c) => includes(c.name, query))
          const pick = (candidate: number | null) => { close(); onChoose(candidate) }
          return <>
            {!query.trim() && <ListButton data-row="" className="w-full text-muted-foreground" onClick={() => pick(null)}>카테고리 비우기</ListButton>}
            {found.slice(0, SHOWN).map((c) => (
              <ListButton key={c.index} data-row="" picked={c.index === shop.chosen} aria-pressed={c.index === shop.chosen} className="w-full whitespace-normal" onClick={() => pick(c.index)}>
                <span className="min-w-0 break-words">{c.name}</span>
              </ListButton>
            ))}
            {found.length > SHOWN && <p className="px-2 py-2 text-label text-muted-foreground">{(found.length - SHOWN).toLocaleString("ko-KR")}개가 더 있습니다. 찾기로 줄여 보세요.</p>}
            {!found.length && <EmptyMessage>맞는 카테고리가 없습니다.</EmptyMessage>}
          </>
        }}
      </SearchPopover>
    </div>
  )
}
