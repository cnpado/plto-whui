/*
 * 가격 일괄 조정: 창 안에서 상품을 찾아 고르고, 할인율로 역산한 새 가격을 확인한 뒤 플토에 저장한다.
 * 고른 상품은 검색어나 분류를 바꿔도 남는다. 쇼핑몰을 끄면 그 쇼핑몰의 상품만 저장에서 빠진다.
 * 저장하기 전에 원래 가격을 사내 메모 서버에 남기고, 「진행 중」에서 원복하거나 정한 날에 자동으로 원복한다.
 * 쇼핑몰에는 전송하지 않는다. 계산은 lib/price-adjust.ts, 조회와 저장은 bridge/price-products.ts, 기록과 원복은 bridge/price-runs.ts.
 */
import { Fragment, useEffect, useRef, useState } from "react"
import { Loader2, RotateCcw, Search } from "@/components/icons"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { SimpleSelect } from "@/components/ui/select"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { PriceFound, PriceProduct, PriceReport, PriceSearch, PriceSelection } from "@/bridge/price-products"
import type { PriceHooks, PricePlan } from "@/bridge/price-runs"
import { priceWarning } from "@/bridge/product-fields"
import { saleStatus } from "@/bridge/sale-status"
import { adjustPrice, defaultRounding, parseRate, type PriceDirection, type PriceRounding } from "@/lib/price-adjust"
import { dayText, type PriceRun } from "@/lib/price-run"
import { categoryIds, categoryPath, type ProductCategory } from "@/lib/product-category"
import { confirmFocus } from "./confirm-focus"
import { DialogFrame } from "./DialogFrame"
import { PriceRuns, type PriceBook } from "./PriceRuns"
import { RestoreDate } from "./RestoreDate"
import { StatusBadge } from "./StatusBadge"

/** 상품을 통째로 고르면 팔고 있는 것만 고른다. 나머지는 줄마다 직접 고를 수 있다. */
const LIVE = new Set(["판매중", "수정대기", "종료대기"])
/** 끝수 규칙이 정해진 옥션과 지마켓을 처음부터 켜 둔다. */
const FIRST_SHOPS = new Set(["A001", "A006"])
const shopKey = (p: PriceProduct) => p.shopCode + "|" + p.account
const won = (n: number) => n.toLocaleString("ko-KR")
const message = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback

type Tab = "new" | "active" | "done"
type Shop = { key: string; code: string; name: string; account: string; on: boolean }
type Group = { product: number; title: string; code: string; all: PriceProduct[]; shown: PriceProduct[] }

export function PriceAdjustDialog({ selection, categories, category, load, find, save, book, start = "new", onClose }: {
  /** 표에서 미리 고른 상품. 있으면 고른 채로 시작한다. */
  selection: PriceSelection
  categories: ProductCategory[]
  /** 지금 표에 걸린 분류 */
  category: number | null
  load: (selection: PriceSelection) => Promise<PriceProduct[]>
  find: (query: PriceSearch) => Promise<PriceFound>
  save: (items: { product: PriceProduct; price: number }[], plan: PricePlan, hooks: PriceHooks) => Promise<PriceReport>
  /** 기록과 원복. 메모 서버가 없거나 이전 버전이면 비워 두고, 그때는 기록 없이 가격만 저장한다. */
  book: PriceBook | null
  start?: Tab
  onClose: () => void
}) {
  const preset = selection.masters.length + selection.items.length > 0
  const [tab, setTab] = useState<Tab>(book ? start : "new")
  const [runs, setRuns] = useState<PriceRun[] | null>(null)
  const [runsFailed, setRunsFailed] = useState("")
  const [held, setHeld] = useState<ReadonlyMap<string, number | null>>(new Map())
  const [running, setRunning] = useState(false)
  const [until, setUntil] = useState<"hand" | "date">("hand")
  const [due, setDue] = useState<number | null>(null)
  const [view, setView] = useState<"find" | "chosen">(preset ? "chosen" : "find")
  const [presetState, setPresetState] = useState<"loading" | "ready" | { failed: string }>(preset ? "loading" : "ready")
  const [cate, setCate] = useState(category)
  const [word, setWord] = useState("")
  const [query, setQuery] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [found, setFound] = useState<PriceFound>({ products: [], total: 0, next: null })
  const [searching, setSearching] = useState<"new" | "more" | null>("new")
  const [failed, setFailed] = useState("")
  const [chosen, setChosen] = useState<ReadonlyMap<string, PriceProduct>>(new Map())
  const [shops, setShops] = useState<ReadonlyMap<string, Shop>>(new Map())
  const [roundings, setRoundings] = useState<Record<string, PriceRounding>>({})
  const [direction, setDirection] = useState<PriceDirection>("raise")
  const [rateText, setRateText] = useState("")
  const [confirmed, setConfirmed] = useState(false)
  const [sent, setSent] = useState<number | null>(null)
  const [stopping, setStopping] = useState(false)
  const [result, setResult] = useState<(PriceReport & { total: number }) | null>(null)
  const stop = useRef<AbortController | null>(null)
  const latest = useRef(0)
  const saving = sent !== null

  const readRuns = async () => {
    if (!book) return
    try {
      const [list, busy] = await Promise.all([book.list(), book.held()])
      setRuns(list)
      setHeld(new Map(busy.map(h => [h.id, h.due])))
      setRunsFailed("")
    } catch (error) { setRunsFailed(message(error, "가격 조정 기록을 불러오지 못했습니다.")) }
  }
  useEffect(() => {
    void readRuns()
    // 다른 직원이 저장하거나 자동으로 원복한 것을 창을 닫지 않고도 본다.
    const timer = window.setInterval(() => { if (!document.hidden && !stop.current) void readRuns() }, 15000)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** 새로 나온 쇼핑몰을 목록에 더한다. 이미 켜거나 끈 쇼핑몰은 그대로 둔다. */
  const addShops = (products: PriceProduct[], force = false) => setShops(prev => {
    const next = new Map(prev)
    for (const p of products) {
      const key = shopKey(p), known = next.get(key)
      if (!known || (force && !known.on)) next.set(key, { key, code: p.shopCode, name: p.shop, account: p.account, on: force || FIRST_SHOPS.has(p.shopCode) })
    }
    return next
  })

  useEffect(() => {
    if (!preset) return
    let live = true
    setPresetState("loading")
    load(selection).then(products => {
      if (!live) return
      const ids = new Set(selection.items.map(i => i.id))
      // 쇼핑몰 상품을 직접 골랐으면 그 쇼핑몰을 켠다. 마스터상품으로 고른 것은 옥션과 지마켓부터 본다.
      addShops(products.filter(p => ids.has(p.id)), true)
      addShops(products)
      setChosen(prev => new Map([...products.filter(p => ids.has(p.id) || LIVE.has(p.status)).map(p => [p.id, p] as const), ...prev]))
      setPresetState("ready")
    }, error => { if (live) setPresetState({ failed: message(error, "상품 조회에 실패했습니다.") }) })
    return () => { live = false }
    // 창을 연 때 고른 상품만 한 번 불러온다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 입력을 잠시 멈추면 찾는다. Enter는 바로 찾는다.
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(word.trim()), 500)
    return () => window.clearTimeout(timer)
  }, [word])

  const search = async (start: number) => {
    const ticket = ++latest.current
    setSearching(start ? "more" : "new")
    setFailed("")
    try {
      const page = await find({ word: query, categories: cate == null ? [] : categoryIds(categories, cate), start })
      if (ticket !== latest.current) return
      addShops(page.products)
      setFound(prev => {
        const seen = new Set(start ? prev.products.map(p => p.id) : [])
        return { ...page, products: [...(start ? prev.products : []), ...page.products.filter(p => !seen.has(p.id))] }
      })
    } catch (error) {
      if (ticket === latest.current) {
        setFailed(message(error, "상품 조회에 실패했습니다."))
        // 새로 찾다가 실패하면 이전 조건의 상품을 결과처럼 남기지 않는다.
        if (!start) setFound({ products: [], total: 0, next: null })
      }
    }
    if (ticket === latest.current) setSearching(null)
  }
  useEffect(() => {
    void search(0)
    return () => { latest.current++ }
    // 분류 목록은 창을 연 때의 것을 쓴다. 표가 다시 조회돼도 결과를 지우지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, cate, attempt])

  useEffect(() => {
    if (!saving) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [saving])

  const shopList = [...shops.values()].sort((a, b) => a.code.localeCompare(b.code) || a.account.localeCompare(b.account))
  const shopOn = (p: PriceProduct) => !!shops.get(shopKey(p))?.on
  const anyShop = shopList.some(s => s.on)
  const roundingOf = (code: string) => roundings[code] ?? defaultRounding(code)
  const rate = parseRate(rateText)
  const priceOf = (p: PriceProduct) => rate == null ? null : adjustPrice(p.price, rate, direction, roundingOf(p.shopCode))
  const warns = (p: PriceProduct) => { const price = priceOf(p); return price != null && priceWarning("sale_price", String(p.price), String(price)) }

  const byProduct = new Map<number, Group>()
  for (const p of view === "find" ? found.products : chosen.values()) {
    const group = byProduct.get(p.product) ?? { product: p.product, title: p.title, code: p.masterCode, all: [], shown: [] }
    group.all.push(p)
    if (shopOn(p)) group.shown.push(p)
    byProduct.set(p.product, group)
  }
  const groups = [...byProduct.values()].filter(g => g.shown.length)
  const hidden = byProduct.size - groups.length

  const targets = [...chosen.values()].filter(p => shopOn(p) && !held.has(p.id))
  const targetProducts = new Set(targets.map(p => p.product)).size
  const items = targets.flatMap(product => {
    const price = priceOf(product)
    return !price || price === product.price ? [] : [{ product, price }]
  })
  const warnings = targets.filter(warns).length
  const live = items.filter(i => i.product.status === "판매중" || i.product.status === "종료대기").length
  const canSave = items.length > 0 && (!warnings || confirmed) && !saving && presetState !== "loading" && (!book || until === "hand" || due != null)

  /** 이 상품을 통째로 고를 때의 대상. 꺼 둔 쇼핑몰도 함께 골라, 나중에 켜면 바로 들어간다. */
  const wholeOf = (g: Group) => {
    const free = g.all.filter(p => !held.has(p.id))
    const selling = free.filter(p => LIVE.has(p.status))
    return selling.some(shopOn) ? selling : [...selling, ...free.filter(shopOn)]
  }
  const stateOf = (list: Group[]) => {
    const whole = list.flatMap(wholeOf).filter(shopOn)
    if (whole.length && whole.every(p => chosen.has(p.id))) return true
    return list.some(g => g.shown.some(p => chosen.has(p.id) && !held.has(p.id))) ? "indeterminate" : false
  }
  const pick = (list: PriceProduct[], on: boolean) => {
    setConfirmed(false)
    setChosen(prev => {
      const next = new Map(prev)
      for (const p of list) if (on) next.set(p.id, p); else next.delete(p.id)
      return next
    })
  }
  const pickGroups = (list: Group[], on: boolean) => pick(list.flatMap(on ? wholeOf : g => g.all), on)

  const run = async () => {
    if (!canSave || stop.current) return
    const control = stop.current = new AbortController()
    setSent(0)
    setStopping(false)
    let report: PriceReport
    try {
      report = await save(items, { direction, rate: rate!, due: book && until === "date" ? due : null }, { signal: control.signal, onProgress: setSent })
    } catch (error) {
      report = { verified: new Set(), issues: [message(error, "저장 결과를 확인할 수 없습니다.")] }
    }
    stop.current = null
    setSent(null)
    setResult({ ...report, total: items.length })
    void readRuns()
  }

  if (result) return <PriceResult result={result} plan={!book ? null : until === "date" && due != null ? dayText(due) + "에 자동으로 원복합니다." : "‘진행 중’에서 원복할 때까지 유지합니다."}
    onRuns={book ? () => {
      setResult(null)
      setChosen(new Map())
      setRateText("")
      setConfirmed(false)
      setAttempt(n => n + 1)
      setTab("active")
    } : undefined} onClose={onClose} />

  // 원복했지만 상품전송을 확인하지 않은 조정도 할 일이 남았으므로 진행 중에 둔다.
  const going = (r: PriceRun) => r.state !== "done" || !!r.transfer
  const shownRuns = runs && runs.filter(r => going(r) === (tab === "active"))
  const finding = view === "find"
  const failure = finding ? failed : typeof presetState === "object" ? presetState.failed : ""
  const loading = finding ? searching === "new" : presetState === "loading"
  const empty = !anyShop && shopList.length ? "가격을 고칠 쇼핑몰을 고르세요."
    : hidden ? "고른 쇼핑몰에 있는 상품이 없습니다. 왼쪽에서 다른 쇼핑몰을 켜 보세요."
    : finding ? "조건에 맞는 쇼핑몰 상품이 없습니다." : "아직 고른 상품이 없습니다. ‘상품 찾기’에서 고르세요."

  return <DialogFrame label="가격 일괄 조정" onClose={saving || running ? undefined : onClose} className="w-[1200px]">
    <div className="flex h-[760px] max-h-[calc(100vh-32px)] flex-col">
      <header className="shrink-0 px-5 pt-4 pb-3">
        <h2 className="text-title font-semibold">가격 일괄 조정</h2>
        <p className="mt-1 text-label text-muted-foreground">할인율을 역산해 고른 상품의 판매가를 고치고, 정한 날이나 원할 때 되돌립니다. 플토에만 저장하므로 쇼핑몰에는 상품전송을 해야 반영됩니다.</p>
        {book && <ToggleGroup type="single" aria-label="가격 조정" className="mt-3" value={tab} disabled={saving || running} onValueChange={v => { if (v) setTab(v as Tab) }}>
          <ToggleGroupItem value="new">새 조정</ToggleGroupItem>
          <ToggleGroupItem value="active">진행 중{runs && " " + runs.filter(going).length}</ToggleGroupItem>
          <ToggleGroupItem value="done">지난 기록</ToggleGroupItem>
        </ToggleGroup>}
      </header>
      {book && tab !== "new" ? <>
        <div className="flex min-h-0 flex-1 flex-col px-5 pb-4">
          <PriceRuns key={tab} book={book} runs={shownRuns} failed={runsFailed} done={tab === "done"} onRuns={readRuns} onBusy={setRunning} />
        </div>
      </> : <>
      <div className="flex min-h-0 flex-1 gap-4 px-5 max-md:flex-col">
        <fieldset disabled={saving} className="flex w-80 shrink-0 flex-col gap-4 max-md:max-h-60 max-md:w-full max-md:overflow-y-auto">
          <section className="shrink-0 space-y-2">
            <h3 className="text-label font-semibold">조정</h3>
            <div className="flex items-center gap-2">
              <ToggleGroup type="single" aria-label="조정 방향" value={direction} disabled={saving} onValueChange={v => { if (v) { setConfirmed(false); setDirection(v as PriceDirection) } }}>
                <ToggleGroupItem value="raise">인상</ToggleGroupItem>
                <ToggleGroupItem value="lower">인하</ToggleGroupItem>
              </ToggleGroup>
              <label className="flex flex-1 items-center gap-2">
                <span className="shrink-0 text-muted-foreground">할인율</span>
                <Input inputMode="decimal" autoComplete="off" className="text-right tabular-nums" value={rateText} aria-invalid={!!rateText.trim() && rate == null}
                  onChange={e => { setConfirmed(false); setRateText(e.target.value) }} />
                <span>%</span>
              </label>
            </div>
            <p className="text-label text-muted-foreground">{rateText.trim() && rate == null
              ? <span className="text-danger-fg">0보다 크고 100보다 작은 값을 소수 둘째 자리까지 입력하세요.</span>
              : direction === "raise"
                ? "쿠폰이 적용된 뒤 지금 판매가가 되도록 올립니다. 판매가 ÷ (1 - 할인율), 10원 단위."
                : "지금 판매가에서 할인율만큼 내립니다. 판매가 × (1 - 할인율), 10원 단위."}</p>
          </section>
          <section className="shrink-0 space-y-2">
            <h3 className="text-label font-semibold">원복</h3>
            {book ? <>
              <ToggleGroup type="single" aria-label="원복 방법" className="flex" value={until} disabled={saving} onValueChange={v => { if (v) setUntil(v as typeof until) }}>
                <ToggleGroupItem value="hand" className="flex-1">직접 원복</ToggleGroupItem>
                <ToggleGroupItem value="date" className="flex-1">날짜에 자동 원복</ToggleGroupItem>
              </ToggleGroup>
              {until === "date" && <RestoreDate field due={due} label="원복일을 고르세요" disabled={saving} onChange={setDue} />}
              <p className="text-label text-muted-foreground">{until === "hand" ? "‘진행 중’에서 원복을 누를 때까지 바꾼 가격을 유지합니다."
                : "이날 0시가 지나면 플토를 열어 둔 직원의 화면에서 원래 가격을 저장합니다. 열린 화면이 없으면 다음에 플토를 열 때 원복합니다."}</p>
            </> : <Alert variant="warning"><AlertTitle>기록과 원복을 쓸 수 없습니다.</AlertTitle>
              <AlertDescription>메모 서버에 연결되지 않았거나 이전 버전입니다. 지금 저장하면 원래 가격이 남지 않습니다.</AlertDescription></Alert>}
          </section>
          <section className="flex min-h-0 flex-1 flex-col gap-2 max-md:flex-none">
            <h3 className="shrink-0 text-label font-semibold">쇼핑몰{shopList.length > 0 && <span className="font-normal text-muted-foreground"> {shopList.filter(s => s.on).length} / {shopList.length}</span>}</h3>
            {!shopList.length ? <p className="text-label text-muted-foreground">찾은 상품이 있는 쇼핑몰이 여기에 나옵니다.</p>
            : <ul aria-label="쇼핑몰" className="face-panel min-h-0 flex-1 space-y-1 overflow-y-auto rounded-lg bg-background p-2 max-md:flex-none">
              {shopList.map((s, i) => <li key={s.key} className="flex min-h-8 items-center gap-2 pl-1">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                  <Checkbox checked={s.on} disabled={saving} onCheckedChange={on => {
                    setConfirmed(false)
                    setShops(prev => new Map(prev).set(s.key, { ...s, on: on === true }))
                  }} />
                  <span className="truncate" title={s.name + " · " + s.account}>{s.name} <span className="text-muted-foreground">{s.account}</span></span>
                </label>
                {/* 끝수는 쇼핑몰마다 하나다. 계정이 여럿이면 첫 줄에서만 고른다. */}
                {shopList.findIndex(x => x.code === s.code) === i
                  ? <SimpleSelect aria-label={s.name + " 인상 끝수"} className="h-7 w-20 px-2" value={roundingOf(s.code)}
                      options={[{ value: "up", label: "올림" }, { value: "down", label: "내림" }]}
                      onChange={v => { setConfirmed(false); setRoundings(prev => ({ ...prev, [s.code]: v as PriceRounding })) }} />
                  : <span className="w-20 shrink-0" />}
              </li>)}
            </ul>}
          </section>
        </fieldset>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ToggleGroup type="single" aria-label="상품 목록" value={view} disabled={saving} onValueChange={v => { if (v) setView(v as typeof view) }}>
              <ToggleGroupItem value="find">상품 찾기</ToggleGroupItem>
              <ToggleGroupItem value="chosen">고른 상품 {targetProducts}</ToggleGroupItem>
            </ToggleGroup>
            {finding ? <>
              {categories.length > 0 && <SimpleSelect aria-label="상품 분류" className="w-52" value={cate == null ? "" : String(cate)}
                options={[{ value: "", label: "전체 분류" },
                  ...categories.map(c => ({ value: String(c.id), label: categoryPath(categories, c.id).map(p => p.name).join(" > ") }))]}
                onChange={v => { if (!saving) setCate(v ? Number(v) : null) }} />}
              <div className="relative min-w-48 flex-1">
                <Search aria-hidden className="pointer-events-none absolute top-2 left-2 size-4 text-muted-foreground" />
                <Input type="search" aria-label="상품 찾기" placeholder="상품명, 판매자관리코드, 쇼핑몰 상품코드" className="pl-8" disabled={saving} value={word}
                  onChange={e => setWord(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) setQuery(word.trim()) }} />
              </div>
            </> : chosen.size > 0 && <Button variant="ghost" size="sm" className="ml-auto text-muted-foreground" disabled={saving} onClick={() => pick([...chosen.values()], false)}>모두 빼기</Button>}
          </div>
          <div className="face-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-background">
            {loading ? <p role="status" className="m-auto flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" />상품을 불러오는 중…</p>
            : failure && !(finding && groups.length) ? <div className="m-auto flex flex-col items-center gap-3 p-4">
                <p role="alert" className="text-danger-fg">{failure}</p>
                {finding ? <Button variant="outline" size="sm" onClick={() => setAttempt(n => n + 1)}><RotateCcw />다시 불러오기</Button>
                  : <Button variant="outline" size="sm" onClick={() => { setPresetState("ready"); setView("find") }}>창에서 직접 고르기</Button>}
              </div>
            : <div className="min-h-0 flex-1 overflow-y-auto">
                {!groups.length ? <EmptyMessage className="py-12">{empty}</EmptyMessage> : <table className="w-full table-fixed text-table">
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead className="w-10 pl-3"><Checkbox aria-label="보이는 상품 모두 선택" disabled={saving || groups.every(g => g.shown.every(p => held.has(p.id)))}
                        checked={stateOf(groups)} onCheckedChange={on => pickGroups(groups, on === true)} /></TableHead>
                      <TableHead>상품</TableHead>
                      <TableHead className="w-24">상태</TableHead>
                      <TableHead className="w-24 text-right">현재가</TableHead>
                      <TableHead className="w-28 pr-3 text-right">새 가격</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {groups.map(g => <Fragment key={g.product}>
                      <TableRow className="bg-muted">
                        <TableCell className="pl-3"><Checkbox aria-label={g.title + " 선택"} checked={stateOf([g])} disabled={saving || g.shown.every(p => held.has(p.id))} onCheckedChange={on => pickGroups([g], on === true)} /></TableCell>
                        <TableCell colSpan={4} className="pr-3"><p className="truncate" title={g.title}><b className="font-semibold">{g.title}</b> <span className="text-label text-muted-foreground">{g.code}</span></p></TableCell>
                      </TableRow>
                      {g.shown.map(p => {
                        const taken = held.has(p.id), until = held.get(p.id), on = chosen.has(p.id) && !taken, price = priceOf(p)
                        return <TableRow key={p.id}>
                          <TableCell className="pl-3"><Checkbox aria-label={[p.shop, p.account, p.name].join(" ")} checked={on} disabled={saving || taken} onCheckedChange={v => pick([p], v === true)} /></TableCell>
                          <TableCell><p className="truncate" title={p.name}>{p.shop} <span className="text-muted-foreground">{p.account} · {p.code}</span></p></TableCell>
                          <TableCell><StatusBadge tone={saleStatus(p.status)?.tone ?? null}>{p.status || "-"}</StatusBadge></TableCell>
                          <TableCell className="text-right tabular-nums">{won(p.price)}</TableCell>
                          <TableCell className="pr-3 text-right tabular-nums">{taken ? <span className="text-label text-muted-foreground" title="진행 중인 조정에 들어 있습니다. 먼저 원복하거나 끝내면 다시 고를 수 있습니다.">{until == null ? "조정 중" : `${new Date(until).getMonth() + 1}/${new Date(until).getDate()} 원복 예정`}</span>
                            : !on || price == null ? "-" : !price ? "0원 · 제외" : price === p.price ? "변동 없음"
                            : <span className={warns(p) ? "font-semibold text-danger-fg" : "font-semibold"} title={(price > p.price ? "+" : "-") + won(Math.abs(price - p.price))}>{won(price)}</span>}</TableCell>
                        </TableRow>
                      })}
                    </Fragment>)}
                  </TableBody>
                </table>}
                {finding && found.next != null && <div className="flex flex-col items-center gap-2 p-3">
                  {failed && <p role="alert" className="text-danger-fg">{failed}</p>}
                  <Button variant="outline" size="sm" disabled={searching != null || saving} onClick={() => search(found.next!)}>
                    {searching === "more" && <Loader2 className="animate-spin" />}더 보기 ({won(found.next)} / {won(found.total)})
                  </Button>
                </div>}
              </div>}
          </div>
          {!loading && hidden > 0 && groups.length > 0 && <p className="shrink-0 text-label text-muted-foreground">켜 둔 쇼핑몰에 없는 상품 {hidden}개는 숨겼습니다.</p>}
        </div>
      </div>
      <footer className="shrink-0 space-y-3 px-5 py-4">
        {warnings > 0 && <label className="flex items-center gap-2 text-danger-fg">
          <Checkbox checked={confirmed} disabled={saving} onCheckedChange={v => setConfirmed(v === true)} />
          판매가가 50% 이상 바뀌는 쇼핑몰 상품 {warnings}개를 확인했습니다.
        </label>}
        <div className="flex items-center gap-2">
          <p role="status" className="min-w-0 flex-1 text-label text-muted-foreground">{saving
            ? stopping ? "멈추는 중입니다. 보낸 상품은 저장됐는지 확인합니다." : sent === items.length ? "저장된 가격을 확인하는 중…" : `저장하는 중 ${sent} / ${items.length}`
            : [targets.length > 0 && `상품 ${targetProducts}개 · 쇼핑몰 상품 ${targets.length}개를 골랐습니다.`,
                live > 0 && `판매중·종료대기 ${live}개는 저장하면 수정대기로 바뀔 수 있습니다.`].filter(Boolean).join(" ")}</p>
          {saving
            ? <Button variant="outline" size="sm" disabled={stopping || sent === items.length} onClick={() => { stop.current?.abort(); setStopping(true) }}>멈추기</Button>
            : <Button variant="outline" size="sm" onClick={onClose}>취소</Button>}
          <Button size="sm" disabled={!canSave} onClick={run}>{saving && <Loader2 className="animate-spin" />}쇼핑몰 상품 {items.length}개 가격 저장</Button>
        </div>
      </footer>
      </>}
    </div>
  </DialogFrame>
}

function PriceResult({ result, plan, onRuns, onClose }: { result: PriceReport & { total: number }; plan: string | null; onRuns?: () => void; onClose: () => void }) {
  const done = result.verified.size, left = result.total - done
  return <DialogFrame label="가격 저장 결과" onClose={onClose} className="w-[560px]">
    <div className="flex max-h-[80vh] flex-col gap-4 p-5">
      <h2 className="text-title font-semibold">가격 저장 결과</h2>
      {done > 0 && <Alert variant="success">
        <AlertTitle>쇼핑몰 상품 {done}개의 새 가격이 플토에 저장된 것을 확인했습니다.</AlertTitle>
        <AlertDescription>쇼핑몰에는 아직 반영되지 않았습니다. 상품 목록에서 상태가 수정대기인 상품을 골라 상품전송하세요.{plan && " " + plan}</AlertDescription>
      </Alert>}
      {left > 0 && <Alert variant="destructive" className="min-h-0 overflow-y-auto">
        <AlertTitle>쇼핑몰 상품 {left}개는 저장을 확인하지 못했거나 보내지 않았습니다.</AlertTitle>
        <AlertDescription>{result.issues.map((text, i) => <p key={i}>{text}</p>)}</AlertDescription>
      </Alert>}
      <div className="flex justify-end gap-2">
        {onRuns && <Button variant="outline" size="sm" onClick={onRuns}>기록 보기</Button>}
        <Button {...confirmFocus} size="sm" onClick={onClose}>닫기</Button>
      </div>
    </div>
  </DialogFrame>
}
