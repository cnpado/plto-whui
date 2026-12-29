/*
 * 가격 일괄 조정: 대상과 쇼핑몰을 고르고 할인율로 역산한 새 가격을 한 창에서 확인한 뒤 플토에 저장한다.
 * 쇼핑몰에는 전송하지 않는다. 계산은 lib/price-adjust.ts, 조회와 저장은 bridge/price-products.ts.
 */
import { useEffect, useRef, useState } from "react"
import { Loader2, RotateCcw } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { SimpleSelect } from "@/components/ui/select"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { PriceProduct, PriceReport, PriceScope, PriceSelection } from "@/bridge/price-products"
import { priceWarning } from "@/bridge/product-fields"
import { saleStatus } from "@/bridge/sale-status"
import { adjustPrice, defaultRounding, parseRate, type PriceDirection, type PriceRounding } from "@/lib/price-adjust"
import { categoryIds, categoryPath, type ProductCategory } from "@/lib/product-category"
import { confirmFocus } from "./confirm-focus"
import { DialogFrame } from "./DialogFrame"
import { StatusBadge } from "./StatusBadge"

/** 쿠폰이 걸릴 수 있거나 이미 팔고 있는 상태. 나머지는 목록에 두되 고르지 않은 채로 시작한다. */
const LIVE = new Set(["판매중", "수정대기", "종료대기"])
/** 끝수 규칙이 정해진 옥션과 지마켓을 처음부터 골라 둔다. */
const FIRST_SHOPS = new Set(["A001", "A006"])
const shopKey = (p: PriceProduct) => p.shopCode + "|" + p.account
const won = (n: number) => n.toLocaleString("ko-KR")

type Loaded = { status: "idle" | "loading" } | { status: "failed"; message: string } | { status: "ready"; products: PriceProduct[] }
type Target = "selected" | "category"

export function PriceAdjustDialog({ selection, categories, category, load, save, onClose }: {
  /** 표에서 고른 상품 */
  selection: PriceSelection
  categories: ProductCategory[]
  /** 지금 표에 걸린 분류 */
  category: number | null
  load: (scope: PriceScope) => Promise<PriceProduct[]>
  save: (items: { product: PriceProduct; price: number }[], hooks: { signal: AbortSignal; onProgress: (sent: number) => void }) => Promise<PriceReport>
  onClose: () => void
}) {
  const picked = selection.masters.length + selection.items.length
  const [target, setTarget] = useState<Target>(picked ? "selected" : "category")
  const [cate, setCate] = useState(category)
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<Loaded>({ status: "idle" })
  const [shops, setShops] = useState<ReadonlySet<string>>(new Set())
  const [roundings, setRoundings] = useState<Record<string, PriceRounding>>({})
  const [direction, setDirection] = useState<PriceDirection>("raise")
  const [rateText, setRateText] = useState("")
  /** 처음 선택과 다르게 직접 켜거나 끈 상품 */
  const [choices, setChoices] = useState<ReadonlyMap<string, boolean>>(new Map())
  const [confirmed, setConfirmed] = useState(false)
  const [sent, setSent] = useState<number | null>(null)
  const [stopping, setStopping] = useState(false)
  const [result, setResult] = useState<(PriceReport & { total: number }) | null>(null)
  const stop = useRef<AbortController | null>(null)
  const saving = sent !== null

  useEffect(() => {
    setChoices(new Map())
    setConfirmed(false)
    if (target === "category" && cate == null) return setLoaded({ status: "idle" })
    let live = true
    setLoaded({ status: "loading" })
    load(target === "selected" ? selection : { categories: categoryIds(categories, cate!) }).then(products => {
      if (!live) return
      setLoaded({ status: "ready", products })
      setShops(new Set(products.filter(p => FIRST_SHOPS.has(p.shopCode)).map(shopKey)))
    }, error => {
      if (live) setLoaded({ status: "failed", message: error instanceof Error ? error.message : "상품 조회에 실패했습니다." })
    })
    return () => { live = false }
    // 분류 목록은 창을 연 때의 것을 쓴다. 표가 다시 조회돼도 고른 내용을 지우지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, cate, attempt])

  useEffect(() => {
    if (!saving) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [saving])

  const products = loaded.status === "ready" ? loaded.products : []
  const byShop = new Map<string, { key: string; code: string; name: string; account: string; count: number }>()
  for (const p of products) {
    const key = shopKey(p)
    const shop = byShop.get(key) ?? { key, code: p.shopCode, name: p.shop, account: p.account, count: 0 }
    byShop.set(key, { ...shop, count: shop.count + 1 })
  }
  const shopList = [...byShop.values()].sort((a, b) => a.code.localeCompare(b.code) || a.account.localeCompare(b.account))
  const roundingOf = (code: string) => roundings[code] ?? defaultRounding(code)
  const rate = parseRate(rateText)
  const rows = products.filter(p => shops.has(shopKey(p))).map(product => {
    const price = rate == null ? null : adjustPrice(product.price, rate, direction, roundingOf(product.shopCode))
    return { product, price, on: choices.get(product.id) ?? LIVE.has(product.status),
      warning: price != null && priceWarning("sale_price", String(product.price), String(price)) }
  })
  const chosen = rows.filter(r => r.on)
  const items = chosen.flatMap(({ product, price }) => price == null || price === product.price ? [] : [{ product, price }])
  const warnings = chosen.filter(r => r.warning).length
  const live = items.filter(i => i.product.status === "판매중" || i.product.status === "종료대기").length
  const skipped = rows.filter(r => !r.on && !LIVE.has(r.product.status)).length
  const canSave = items.length > 0 && (!warnings || confirmed) && !saving

  const run = async () => {
    if (!canSave || stop.current) return
    const control = stop.current = new AbortController()
    setSent(0)
    setStopping(false)
    let report: PriceReport
    try {
      report = await save(items, { signal: control.signal, onProgress: setSent })
    } catch (error) {
      report = { verified: new Set(), issues: [error instanceof Error ? error.message : "저장 결과를 확인할 수 없습니다."] }
    }
    stop.current = null
    setSent(null)
    setResult({ ...report, total: items.length })
  }

  if (result) return <PriceResult result={result} onClose={onClose} />

  const toggleAll = (on: boolean) => {
    setConfirmed(false)
    setChoices(prev => new Map([...prev, ...rows.map(r => [r.product.id, on] as const)]))
  }

  return <DialogFrame label="가격 일괄 조정" onClose={saving ? undefined : onClose} className="w-[1120px]">
    <div className="flex h-[720px] max-h-[calc(100vh-32px)] flex-col">
      <header className="shrink-0 px-5 py-4">
        <h2 className="text-title font-semibold">가격 일괄 조정</h2>
        <p className="mt-1 text-label text-muted-foreground">할인율을 역산해 쇼핑몰 상품의 판매가를 고칩니다. 플토에만 저장하고 쇼핑몰에는 전송하지 않습니다. 마스터상품 가격은 그대로 둡니다.</p>
      </header>
      <div className="flex min-h-0 flex-1 gap-4 px-5 max-md:flex-col">
        <fieldset disabled={saving} className="flex w-80 shrink-0 flex-col gap-5 overflow-y-auto pb-4 max-md:max-h-60 max-md:w-full">
          <section className="space-y-2">
            <h3 className="text-label font-semibold">대상</h3>
            <ToggleGroup type="single" aria-label="대상" className="w-full" value={target} disabled={saving} onValueChange={v => { if (v) setTarget(v as Target) }}>
              <ToggleGroupItem value="selected" disabled={!picked} className="flex-1">선택한 상품 {picked}</ToggleGroupItem>
              <ToggleGroupItem value="category" disabled={!categories.length} className="flex-1">분류 전체</ToggleGroupItem>
            </ToggleGroup>
            {target === "category"
              ? <SimpleSelect aria-label="상품 분류" className="w-full" value={cate == null ? "" : String(cate)}
                  options={[...(cate == null ? [{ value: "", label: "분류를 고르세요" }] : []),
                    ...categories.map(c => ({ value: String(c.id), label: categoryPath(categories, c.id).map(p => p.name).join(" > ") }))]}
                  onChange={v => setCate(v ? Number(v) : null)} />
              : selection.masters.length > 0 && <p className="text-label text-muted-foreground">마스터상품을 고르면 연결된 쇼핑몰 상품(일반·단일)이 모두 나옵니다.</p>}
          </section>
          <section className="space-y-2">
            <h3 className="text-label font-semibold">쇼핑몰</h3>
            {!shopList.length ? <p className="text-label text-muted-foreground">대상 상품이 있는 쇼핑몰이 여기에 나옵니다.</p> : <ul className="space-y-1">
              {shopList.map((s, i) => <li key={s.key} className="flex min-h-8 items-center gap-2">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                  <Checkbox checked={shops.has(s.key)} disabled={saving} onCheckedChange={on => {
                    setConfirmed(false)
                    setShops(prev => { const next = new Set(prev); if (on === true) next.add(s.key); else next.delete(s.key); return next })
                  }} />
                  <span className="truncate" title={s.name + " · " + s.account}>{s.name} <span className="text-muted-foreground">{s.account}</span></span>
                  <span className="ml-auto shrink-0 text-muted-foreground tabular-nums">{s.count}</span>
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
          <section className="space-y-2">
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
                : "쿠폰이 끝나면 인상 때와 같은 할인율로 내립니다. 끝수를 반대로 맞춰, 10원 단위였던 가격은 인상 전으로 돌아갑니다."}</p>
          </section>
        </fieldset>
        <div className="face-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg bg-background">
          {loaded.status === "loading" ? <p role="status" className="m-auto flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" />상품을 불러오는 중…</p>
          : loaded.status === "failed" ? <div className="m-auto flex flex-col items-center gap-3 p-4">
              <p role="alert" className="text-danger-fg">{loaded.message}</p>
              <Button variant="outline" size="sm" onClick={() => setAttempt(n => n + 1)}><RotateCcw />다시 불러오기</Button>
            </div>
          : !rows.length ? <EmptyMessage className="m-auto">{loaded.status === "idle" ? "상품 분류를 고르세요." : products.length ? "가격을 고칠 쇼핑몰을 고르세요." : "가격을 고칠 수 있는 쇼핑몰 상품이 없습니다."}</EmptyMessage>
          : <div className="min-h-0 flex-1 overflow-y-auto">
              <table className="w-full table-fixed text-table">
                <TableHeader className="sticky top-0 z-10 bg-background">
                  <TableRow>
                    <TableHead className="w-10 pl-3"><Checkbox aria-label="보이는 상품 모두 선택" disabled={saving}
                      checked={chosen.length === rows.length ? true : chosen.length ? "indeterminate" : false} onCheckedChange={on => toggleAll(on === true)} /></TableHead>
                    <TableHead>상품</TableHead>
                    <TableHead className="w-40">쇼핑몰</TableHead>
                    <TableHead className="w-24">상태</TableHead>
                    <TableHead className="w-24 text-right">현재가</TableHead>
                    <TableHead className="w-28 pr-3 text-right">새 가격</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ product: p, price, on, warning }) => <TableRow key={p.id} className={on ? undefined : "text-muted-foreground"}>
                    <TableCell className="pl-3"><Checkbox aria-label={p.shop + " " + p.name} checked={on} disabled={saving} onCheckedChange={v => {
                      setConfirmed(false)
                      setChoices(prev => new Map(prev).set(p.id, v === true))
                    }} /></TableCell>
                    <TableCell><p className="truncate" title={p.name}>{p.name}</p><p className="truncate text-label text-muted-foreground">{p.code}</p></TableCell>
                    <TableCell><p className="truncate">{p.shop}</p><p className="truncate text-label text-muted-foreground">{p.account}</p></TableCell>
                    <TableCell><StatusBadge tone={saleStatus(p.status)?.tone ?? null}>{p.status || "-"}</StatusBadge></TableCell>
                    <TableCell className="text-right tabular-nums">{won(p.price)}</TableCell>
                    <TableCell className="pr-3 text-right tabular-nums">{!on || price == null ? "-" : price === p.price ? "변동 없음"
                      : <><p className={warning ? "font-semibold text-danger-fg" : "font-semibold"}>{won(price)}</p>
                        <p className="text-label text-muted-foreground">{price > p.price ? "+" : "-"}{won(Math.abs(price - p.price))}</p></>}</TableCell>
                  </TableRow>)}
                </TableBody>
              </table>
            </div>}
        </div>
      </div>
      <footer className="shrink-0 space-y-3 px-5 py-4">
        {warnings > 0 && <label className="flex items-center gap-2 text-danger-fg">
          <Checkbox checked={confirmed} disabled={saving} onCheckedChange={v => setConfirmed(v === true)} />
          판매가가 0원이 되거나 50% 이상 바뀌는 상품 {warnings}개를 확인했습니다.
        </label>}
        <div className="flex items-center gap-2">
          <p role="status" className="min-w-0 flex-1 text-label text-muted-foreground">{saving
            ? stopping ? "멈추는 중입니다. 보낸 상품은 저장됐는지 확인합니다." : sent === items.length ? "저장된 가격을 확인하는 중…" : `저장하는 중 ${sent} / ${items.length}`
            : [live > 0 && `판매중·종료대기 ${live}개는 저장하면 수정대기로 바뀔 수 있습니다.`, skipped > 0 && `팔고 있지 않은 상품 ${skipped}개는 빼 두었습니다.`].filter(Boolean).join(" ")}</p>
          {saving
            ? <Button variant="outline" size="sm" disabled={stopping || sent === items.length} onClick={() => { stop.current?.abort(); setStopping(true) }}>멈추기</Button>
            : <Button variant="outline" size="sm" onClick={onClose}>취소</Button>}
          <Button size="sm" disabled={!canSave} onClick={run}>{saving && <Loader2 className="animate-spin" />}상품 {items.length}개 가격 저장</Button>
        </div>
      </footer>
    </div>
  </DialogFrame>
}

function PriceResult({ result, onClose }: { result: PriceReport & { total: number }; onClose: () => void }) {
  const done = result.verified.size, left = result.total - done
  return <DialogFrame label="가격 저장 결과" onClose={onClose} className="w-[560px]">
    <div className="flex max-h-[80vh] flex-col gap-4 p-5">
      <h2 className="text-title font-semibold">가격 저장 결과</h2>
      {done > 0 && <Alert variant="success">
        <AlertTitle>상품 {done}개의 새 가격이 플토에 저장된 것을 확인했습니다.</AlertTitle>
        <AlertDescription>쇼핑몰에는 아직 반영되지 않았습니다. 상품 목록에서 상태가 수정대기인 상품을 골라 상품전송하세요.</AlertDescription>
      </Alert>}
      {left > 0 && <Alert variant="destructive" className="min-h-0 overflow-y-auto">
        <AlertTitle>상품 {left}개는 저장을 확인하지 못했거나 보내지 않았습니다.</AlertTitle>
        <AlertDescription>{result.issues.map((text, i) => <p key={i}>{text}</p>)}</AlertDescription>
      </Alert>}
      <Button {...confirmFocus} size="sm" className="self-end" onClick={onClose}>닫기</Button>
    </div>
  </DialogFrame>
}
