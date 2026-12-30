/*
 * 쇼핑몰별 템플릿 설정 창. 계정마다 지금 템플릿과 바꿀 템플릿을 한 줄에 보인다.
 * 고르지 않은 쇼핑몰은 그대로 둔다. 플토에만 저장하고 쇼핑몰에는 전송하지 않는다.
 * 조회와 저장은 bridge/shop-template. 상태는 previews/shop-template.html에서 본다.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { ArrowRight, ChevronDown, Copy, Loader2 } from "@/components/icons"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { FieldTrigger } from "@/components/ui/field-trigger"
import { Input } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { parseNick } from "@/lib/corp"
import { currentTemplates, findShopTemplates, fromReference, sameName, summarize, type ShopTemplate, type ShopTemplateSource, type TemplatePicks, type TemplateReference, type TemplateShop } from "@/lib/shop-template"
import { parseTemplateName, recommendTemplates } from "@/lib/template-match"
import { cn, formatCount } from "@/lib/utils"
import { CorpChip } from "./CorpChip"
import { DialogFrame } from "./DialogFrame"
import { DialogTitle } from "./DialogTitle"
import { LeaveDialog } from "./LeaveDialog"

type Shops = TemplateShop[] | "loading" | "failed"

export function ShopTemplateDialog({ source, close, saved }: { source: ShopTemplateSource; close: () => void; saved: (changed: number) => void }) {
  const [shops, setShops] = useState<Shops>("loading")
  const [attempt, setAttempt] = useState(0)
  const [picks, setPicks] = useState<TemplatePicks>({})
  const [last, setLast] = useState("")
  const [note, setNote] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    let live = true
    source.load().then((list) => { if (live) setShops(list) }, () => { if (live) setShops("failed") })
    return () => { live = false }
  }, [source, attempt])

  const list = Array.isArray(shops) ? shops : []
  const total = list.reduce((n, s) => n + s.products.length, 0)
  const picked = Object.keys(picks).length
  const sum = summarize(list, picks)
  const same = last ? sameName(list, picks, last) : {}
  const sameCount = Object.keys(same).length
  const leave = () => { if (picked) setLeaving(true); else close() }

  const change = (next: TemplatePicks, message = "") => {
    setPicks(next)
    setNote(message)
    setError("")
  }
  const pick = (shop: TemplateShop, no: number | null) => {
    const { [shop.key]: _, ...rest } = picks
    setLast(no === null ? "" : shop.templates.find((t) => t.no === no)?.name ?? "")
    change(no === null ? rest : { ...rest, [shop.key]: no })
  }
  const bring = (reference: TemplateReference) => {
    const { picks: next, filled } = fromReference(list, picks, reference)
    setLast("")
    change(next, filled ? `‘${reference.name}’의 템플릿을 쇼핑몰 ${filled}곳에 넣었습니다.` : `‘${reference.name}’에서 가져올 수 있는 템플릿이 없습니다.`)
  }
  const save = async () => {
    setSaving(true)
    setError("")
    try {
      await source.save(picks)
      saved(sum.changed)
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "템플릿을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")
      setSaving(false)
    }
  }

  return <DialogFrame label="템플릿 설정" onClose={saving ? undefined : leave} className="w-[840px]">
    <div className="flex max-h-[min(800px,calc(100vh-64px))] flex-col">
      <DialogTitle title="템플릿 설정" onClose={leave} disabled={saving}>
        {total > 0 && <p className="text-label text-muted-foreground">쇼핑몰 상품 {formatCount(total)}개 · 고르지 않은 쇼핑몰은 지금 템플릿을 그대로 둡니다.</p>}
      </DialogTitle>
      {shops === "loading" && <p role="status" className="flex h-40 items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="size-4 motion-safe:animate-spin" />쇼핑몰별 템플릿을 불러오는 중…
      </p>}
      {shops === "failed" && <div className="flex h-40 flex-col items-center justify-center gap-3">
        <p role="alert">쇼핑몰별 템플릿을 불러오지 못했습니다.</p>
        <Button variant="outline" size="sm" onClick={() => { setShops("loading"); setAttempt((n) => n + 1) }}>다시 불러오기</Button>
      </div>}
      {Array.isArray(shops) && !list.length && <EmptyMessage className="py-12">쇼핑몰 상품을 선택한 뒤 다시 열어 주세요.</EmptyMessage>}
      {list.length > 0 && <>
        <div className="flex shrink-0 items-center gap-2 px-5 pb-3">
          <References source={source} shops={list} disabled={saving} onPick={bring} />
          {sameCount > 0 && <Button variant="outline" size="sm" disabled={saving} onClick={() => change({ ...picks, ...same }, `같은 이름의 템플릿을 쇼핑몰 ${sameCount}곳에 넣었습니다.`)}>
            다른 쇼핑몰 {sameCount}곳에도 같은 이름으로 넣기
          </Button>}
          <p role="status" className="min-w-0 flex-1 truncate text-label text-muted-foreground" title={note}>{note}</p>
          {picked > 0 && <Button variant="ghost" size="sm" disabled={saving} onClick={() => { setLast(""); change({}) }}>모두 되돌리기</Button>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          {/* 스크롤한 줄이 머리칸의 둥근 귀퉁이 뒤로 비치지 않게 바탕을 깐다. */}
          <div aria-hidden className="sticky top-0 z-10 bg-background">
            <div className={cn(COLUMNS, "h-9 rounded-md bg-muted text-label font-medium text-muted-foreground")}>
              <span>쇼핑몰(계정)</span><span>지금 템플릿</span><span /><span>바꿀 템플릿</span>
            </div>
          </div>
          <ul aria-label="쇼핑몰별 템플릿">
            {list.map((s) => <ShopRow key={s.key} shop={s} picked={picks[s.key]} disabled={saving} others={list.flatMap((o) => o.key === s.key ? [] : o.templates.find((t) => t.no === picks[o.key])?.name ?? [])} onPick={(no) => pick(s, no)} />)}
          </ul>
        </div>
      </>}
      <footer className="face-panel flex shrink-0 flex-col gap-3 rounded-b-lg bg-background px-5 py-3">
        {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
          : (sum.replaced > 0 || sum.selling > 0) && <Alert variant="warning"><AlertDescription>
            {sum.replaced > 0 && `이미 지정한 템플릿 ${formatCount(sum.replaced)}개가 새 템플릿으로 바뀝니다. `}
            {sum.selling > 0 && `판매중인 상품 ${formatCount(sum.selling)}개는 수정대기로 바뀝니다.`}
          </AlertDescription></Alert>}
        <div className="flex items-center gap-2">
          <p className="mr-auto min-w-0 text-label text-muted-foreground">{!list.length ? "" : saving ? "저장하고 결과를 확인하는 중…"
            : !picked ? "바꿀 템플릿을 골라 주세요." : !sum.changed ? "고른 템플릿이 지금과 같아 바뀌는 상품이 없습니다."
            : "플토에만 저장합니다. 쇼핑몰에는 상품전송을 해야 반영됩니다."}</p>
          <Button variant="outline" disabled={saving} onClick={leave}>취소</Button>
          <Button disabled={!sum.changed || saving} aria-busy={saving || undefined} onClick={save}>
            {saving && <Loader2 className="motion-safe:animate-spin" />}{error ? "다시 시도" : sum.changed ? `상품 ${formatCount(sum.changed)}개 저장` : "저장"}
          </Button>
        </div>
      </footer>
    </div>
    {leaving && <LeaveDialog onStay={() => setLeaving(false)} onLeave={close} />}
  </DialogFrame>
}

const COLUMNS = "grid grid-cols-[232px_minmax(0,1fr)_16px_minmax(0,1fr)] items-center gap-x-3 px-2"

type RowProps = {
  shop: TemplateShop
  picked?: number
  /** 다른 쇼핑몰에 고른 템플릿 이름. 추천 순서에 쓴다. */
  others: string[]
  disabled: boolean
  onPick: (no: number | null) => void
}

/** 이름 앞의 브랜드와 품목을 배지로 보인다. */
function TemplateName({ name }: { name: string }) {
  const read = parseTemplateName(name)
  if (!read) return name
  const label = `${read.brand}>${read.items.join("/")}`
  return <>
    <Badge title={label} className="mr-2 max-w-full bg-neutral-fill align-[1px] text-neutral-fg"><span className="truncate">{label}</span></Badge>
    {read.rest}
  </>
}

function ShopRow({ shop, picked, others, disabled, onPick }: RowProps) {
  const { corp, alias } = parseNick(shop.nick)
  const now = currentTemplates(shop)
  const label = [corp, shop.shop, alias].filter(Boolean).join(" ")
  return <li aria-label={label} className={cn(COLUMNS, "min-h-12 border-b border-table-line py-2")}>
    <div className="min-w-0">
      <p className="flex min-w-0 items-center gap-2">
        {corp && <CorpChip corp={corp} />}
        <span className="min-w-0 truncate" title={shop.shop}>{shop.shop}</span>
        <span className="shrink-0 text-label text-muted-foreground tabular-nums">{formatCount(shop.products.length)}개</span>
      </p>
      {alias && <p className="truncate text-label text-muted-foreground" title={alias}>{alias}</p>}
    </div>
    <ul aria-label="지금 템플릿" className="min-w-0">
      {now.map(({ name, count }, i) => <li key={i} className={cn("break-words", name === null && "text-muted-foreground")}>
        {name === null ? "미지정" : <TemplateName name={name} />}{now.length > 1 && <span className="text-label text-muted-foreground tabular-nums"> {formatCount(count)}개</span>}
      </li>)}
    </ul>
    <ArrowRight aria-hidden className={cn("size-4", picked === undefined ? "invisible" : "text-muted-foreground")} />
    {shop.templates.length ? <TemplatePicker label={label} shop={shop} picked={picked} others={others} disabled={disabled} onPick={onPick} />
      : <p className="text-muted-foreground">이 계정에 만든 템플릿이 없습니다.</p>}
  </li>
}

/** ↑↓로 찾기 칸과 목록을 옮겨 다닌다. */
function moveRow(e: KeyboardEvent<HTMLElement>) {
  if (e.nativeEvent.isComposing || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return
  const stops = [...e.currentTarget.querySelectorAll<HTMLElement>("input,[data-row]")]
  const next = stops[stops.indexOf(e.target as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1)]
  e.preventDefault()
  next?.focus()
}

function SearchPopover({ trigger, search, placeholder, disabled, className, children }: {
  trigger: ReactNode
  /** 찾기 칸의 이름 */
  search: string
  placeholder: string
  disabled?: boolean
  className: string
  children: (query: string, close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const input = useRef<HTMLInputElement>(null)
  return <Popover open={open} onOpenChange={(next) => { setOpen(next); setQuery("") }}>
    <PopoverTrigger asChild disabled={disabled}>{trigger}</PopoverTrigger>
    <PopoverContent className={cn("flex max-h-80 flex-col p-0", className)} onKeyDown={moveRow}
      onOpenAutoFocus={(e) => { e.preventDefault(); input.current?.focus() }}>
      <div className="shrink-0 p-2">
        <Input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} aria-label={search} autoComplete="off" spellCheck={false} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">{children(query, () => setOpen(false))}</div>
    </PopoverContent>
  </Popover>
}

function TemplatePicker({ label, shop, picked, others, disabled, onPick }: RowProps & { label: string }) {
  const chosen = shop.templates.find((t) => t.no === picked)
  const same = chosen && shop.products.every((p) => p.template?.no === chosen.no)
  return <div className="min-w-0">
    <SearchPopover search="템플릿 찾기" placeholder="템플릿 이름이나 코드" disabled={disabled} className="w-[max(320px,var(--radix-popover-trigger-width))]"
      trigger={<FieldTrigger data-edited={chosen && !same ? true : undefined} aria-label={`${label} 바꿀 템플릿`} className="h-auto min-h-8 w-full py-1 text-left text-table">
        <span className={cn("min-w-0 flex-1 break-words", !chosen && "text-muted-foreground")}>{chosen ? <TemplateName name={chosen.name} /> : "그대로 두기"}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </FieldTrigger>}>
      {(query, close) => {
        const found = findShopTemplates(shop.templates, query)
        const choose = (no: number | null) => { close(); onPick(no) }
        const recommended = recommendTemplates(found, shop.products.map((p) => p.match), others)
        const rest = found.filter((t) => !recommended.includes(t))
        const row = (t: ShopTemplate) => <ListButton key={t.no} data-row="" picked={t.no === picked} aria-pressed={t.no === picked} className="w-full whitespace-normal" onClick={() => choose(t.no)}>
          <span className="min-w-0 flex-1 break-words"><TemplateName name={t.name} /></span>
          <span className="shrink-0 text-label text-muted-foreground tabular-nums">{t.no}</span>
        </ListButton>
        const group = (title: string, list: ShopTemplate[]) => list.length > 0 && <section aria-label={title}>
          <h3 className="px-2 pt-2 pb-1 text-label font-medium text-muted-foreground">{title}</h3>
          {list.map(row)}
        </section>
        return <>
          {!query.trim() && <ListButton data-row="" className="w-full text-muted-foreground" onClick={() => choose(null)}>그대로 두기</ListButton>}
          {recommended.length ? <>{group("상품에 맞는 템플릿", recommended)}{group("다른 템플릿", rest)}</> : found.map(row)}
          {!found.length && <EmptyMessage>맞는 템플릿이 없습니다.</EmptyMessage>}
        </>
      }}
    </SearchPopover>
    {same && <p className="mt-1 text-label text-muted-foreground">지금과 같은 템플릿입니다.</p>}
  </div>
}

function References({ source, shops, disabled, onPick }: { source: ShopTemplateSource; shops: TemplateShop[]; disabled: boolean; onPick: (reference: TemplateReference) => void }) {
  return <SearchPopover search="템플릿을 가져올 상품 찾기" placeholder="상품명이나 관리코드" disabled={disabled} className="w-100"
    trigger={<Button variant="outline" size="sm"><Copy />다른 상품에서 가져오기</Button>}>
    {(query, close) => <ReferenceList source={source} word={query.trim()} shops={shops} onPick={(r) => { close(); onPick(r) }} />}
  </SearchPopover>
}

function ReferenceList({ source, word, shops, onPick }: { source: ShopTemplateSource; word: string; shops: TemplateShop[]; onPick: (reference: TemplateReference) => void }) {
  const [found, setFound] = useState<TemplateReference[] | "loading" | "failed">("loading")
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    setFound("loading")
    const timer = window.setTimeout(() => {
      source.references(word).then((list) => { if (live) setFound(list) }, () => { if (live) setFound("failed") })
    }, word ? 300 : 0)
    return () => { live = false; window.clearTimeout(timer) }
  }, [source, word, attempt])
  if (found === "loading") return <p role="status" className="flex items-center justify-center gap-2 py-3 text-muted-foreground"><Loader2 className="size-4 motion-safe:animate-spin" />상품을 찾는 중…</p>
  if (found === "failed") return <div className="flex items-center justify-center gap-3 py-3">
    <p role="alert">상품을 불러오지 못했습니다.</p>
    <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>다시 불러오기</Button>
  </div>
  if (!found.length) return <EmptyMessage>템플릿이 지정된 상품을 찾지 못했습니다.</EmptyMessage>
  return found.map((r) => {
    const count = shops.filter((s) => s.templates.some((t) => t.no === r.templates[s.key])).length
    return <ListButton key={r.id} data-row="" disabled={!count} className="w-full whitespace-normal" onClick={() => onPick(r)}>
      <span className="min-w-0 flex-1">
        <span className="block break-words">{r.name}</span>
        <span className="block break-words text-label text-muted-foreground">{r.code}</span>
      </span>
      <span className="shrink-0 text-label text-muted-foreground tabular-nums">{count ? `쇼핑몰 ${count}곳` : "맞는 쇼핑몰 없음"}</span>
    </ListButton>
  })
}
