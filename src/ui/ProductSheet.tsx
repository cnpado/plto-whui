import { useEffect, useRef, useState, useSyncExternalStore, type ComponentProps } from "react"
import { ask } from "@/lib/ask"
import { formatCount } from "@/lib/utils"
import { PriceAdjustDialog } from "./PriceAdjustDialog"
import { ProductSaveDialog } from "./ProductSaveDialog"
import { Button } from "@/components/ui/button"
import { changeProduct, editableProduct, identity, productGroups, productId, productText, type ProductDrafts } from "@/bridge/product-edits"
import { priceIO, priceRequest } from "@/bridge/price-io"
import { findPriceProducts, loadPriceProducts, savePriceProducts, type PriceSelection } from "@/bridge/price-products"
import { applyPriceRun, restorePriceRun } from "@/bridge/price-runs"
import type { PriceRun, PriceRunItem } from "@/lib/price-run"
import type { PriceBook } from "./PriceRuns"
import { usePriceFeed } from "./price-feed"
import { validateField } from "@/bridge/product-fields"
import { OrderTable } from "./OrderTable"
import { Memos } from "./DetailPanel"
import type { ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { useSheetSave } from "./sheet-save"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

type Props = ComponentProps<typeof OrderTable>

const oneRun = async (op: string, run: PriceRun, data = {}) => (await priceRequest<{ run: PriceRun }>(op, { id: run.id, version: run.version, ...data })).run
const priceBook = (reload: () => void): PriceBook => ({
  list: async () => (await priceRequest<{ runs: PriceRun[] }>("price.list")).runs,
  items: id => priceRequest<{ run: PriceRun; items: PriceRunItem[] }>("price.items", { id }),
  held: async () => (await priceRequest<{ held: { id: string; due: number | null }[] }>("price.held")).held,
  current: items => loadPriceProducts(priceIO, { masters: [], items: items.map(i => ({ product: i.product, id: i.id })) }),
  restore: async (id, hooks) => { try { return await restorePriceRun(priceRequest, priceIO, id, false, hooks) } finally { reload() } },
  setDue: (run, due) => oneRun("price.due", run, { due }),
  close: run => oneRun("price.close", run),
  sent: run => oneRun("price.sent", run),
})

function ProductPanel({grid, row, log, setLog, close}: {log: boolean; setLog: (value: boolean) => void; grid: ErpGrid; row: ErpRow; close: () => void}) {
  useSyncExternalStore(grid.subscribe, grid.getVersion)
  const code = grid.skuProduct ? "prod_no" : "ol_shop_no"
  const snap = grid.snapshot()
  const active = snap.rows.includes(row) && !snap.loading
  useEffect(() => { if (!active) close() }, [active, close])
  if (!active) return null
  return <aside className="face-panel ml-2 w-96 max-w-[40%] shrink-0 rounded-lg bg-background p-2">
    <div className="face-card h-full overflow-hidden rounded-lg bg-background">
      <Memos log={log} setLog={setLog} grid={grid} row={row} code={code} close={close}/>
    </div>
  </aside>
}

export function ProductSheet(props: Props) {
  const { grid, search } = props
  const [log, setLog] = useState(false)
  const [panelRow, setPanelRow] = useState<ErpRow>()
  const scope = useSyncExternalStore(grid.subscribe, grid.productEditScope)
  const ctx = grid.productContext()
  // 동일한 마스터가 일반·단일 탭에 동시에 나타나도 초안과 저장 대상을 섞지 않는다.
  const [byScope, setByScope] = useState(new Map<string, ProductDrafts>())
  const drafts: ProductDrafts = (scope && byScope.get(scope)) || new Map()
  function setDrafts(update: ProductDrafts | ((prev: ProductDrafts) => ProductDrafts)) {
    if (!scope) return
    setByScope(prev => {
      const next = new Map(prev)
      const items = typeof update === "function" ? update(prev.get(scope) ?? new Map()) : update
      if (items.size) next.set(scope, items)
      else next.delete(scope)
      return next
    })
  }
  /** 저장한 결과. done은 확인한 상품 수, issues는 저장하지 못했거나 확인할 이유 */
  const [outcome, setOutcome] = useState<{ done: number; issues: string[] } | null>(null)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const sheet = useRef<HTMLDivElement>(null)
  const review = useRef<HTMLButtonElement>(null)
  const busy = useRef(false)
  const prices = usePriceFeed()
  // 창을 연 때 서버를 쓸 수 있었는지로 정한다. 쓰는 도중에 기록 방식이 바뀌지 않게 한다.
  const [adjust, setAdjust] = useState<{ picked: PriceSelection; book: PriceBook | null } | null>(null)
  const groups = productGroups(drafts)
  useSheetSave(sheet, review, !!ctx, open || saving)

  useEffect(() => {
    if (!byScope.size) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [byScope.size])

  useEffect(() => {
    setOpen(false)
    setOutcome(null)
  }, [scope])

  const cellDraft: NonNullable<Props["cellDraft"]> = (row, key) => {
    const e = row.entity
    if (!ctx || saving || !editableProduct(e, ctx, key)) return null
    const item = drafts.get(productId(e, ctx) + ":" + key)
    const original = productText(e, key)
    if (item && (item.identity !== identity(e, ctx) || original !== item.original)) return null
    return {
      original, value: item?.value ?? original,
      validate: text => validateField(key, text),
      commit: text => {
        setOutcome(null)
        setDrafts(prev => changeProduct(prev, e, ctx, key, text))
      },
    }
  }

  const save = async () => {
    if (!ctx || busy.current || !drafts.size) return
    busy.current = true
    setSaving(true)
    try {
      const { verified, issues } = await grid.saveProductDrafts(drafts)
      setDrafts(prev => new Map([...prev].filter(([, c]) => !verified.has(c.id))))
      setOutcome({ done: verified.size, issues })
    } catch (error) {
      setOutcome({ done: 0, issues: [error instanceof Error ? error.message : "저장 결과를 확인할 수 없습니다.",
        "초안을 유지했습니다. 다시 저장하기 전에 현재 상품 정보를 확인하세요."] })
    } finally {
      busy.current = false
      setSaving(false)
      setOpen(false)
    }
  }

  // 가격 조정은 저장한 뒤 표를 다시 불러온다. 표에서 고치던 초안이 있으면 먼저 정리하게 한다.
  const editing = byScope.size > 0 || saving
  const priceTools = ctx && !ctx.sku && ctx.prices && <Button variant="outline" size="sm" disabled={editing}
    title={editing ? "표에서 고친 내용을 먼저 저장하거나 되돌리세요." : "상품을 찾아 고르고 판매가를 할인율로 역산해 고칩니다."}
    onClick={() => setAdjust({ picked: grid.priceSelection(), book: prices.ready ? priceBook(() => grid.reloadData()) : null })}>가격 일괄 조정
    {prices.alert > 0 ? <span className="text-danger-fg tabular-nums">확인 {prices.alert}</span> : prices.active > 0 && <span className="text-muted-foreground tabular-nums">{prices.active}</span>}</Button>
  const categories = adjust ? search?.categories() : null

  return <div ref={sheet} className="flex h-full min-h-0 flex-col">
    <div className="flex min-h-0 flex-1">
      <div className="min-w-0 flex-1">
        <OrderTable key={scope} {...props} tools={priceTools} pendingEdits={!!byScope.size || saving} cellDraft={cellDraft} onActivate={(row, section) => {
          if (section === "memo") setLog(false)
          if (section === "memo" || panelRow) setPanelRow(row)
        }}/>
      </div>
      {panelRow && <ProductPanel log={log} setLog={setLog} grid={grid} row={panelRow} close={() => setPanelRow(undefined)}/>}
    </div>
    {outcome && <div className="flex shrink-0 items-start gap-2 pt-2">
      <div className="flex max-h-32 min-w-0 flex-1 flex-col gap-2 overflow-auto">
        {outcome.done > 0 && <Alert variant="success"><AlertTitle>상품 {formatCount(outcome.done)}개의 저장을 확인했습니다</AlertTitle></Alert>}
        {outcome.issues.length > 0 && <Alert variant="destructive"><AlertTitle>저장하지 못했거나 확인할 상품이 있습니다</AlertTitle>
          <AlertDescription>{outcome.issues.map((text, i) => <p key={i}>{text}</p>)}</AlertDescription></Alert>}
      </div>
      <Button size="sm" variant="ghost" onClick={() => setOutcome(null)}>닫기</Button>
    </div>}
    {byScope.size > 0 && !drafts.size && <Alert variant="warning"><AlertDescription>다른 상품 탭에 저장하지 않은 수정이 있습니다. 편집한 탭에서 확인하세요.</AlertDescription></Alert>}
    {drafts.size > 0 && <div className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-warning-bg px-3 py-2 text-warning-fg">
      <span>수정 {formatCount(drafts.size)}칸 · 상품 {formatCount(groups.length)}개</span>
      <Button variant="ghost" size="sm" disabled={saving} onClick={async () => {
        if (await ask({ title: `수정한 ${formatCount(drafts.size)}칸을 모두 되돌릴까요?`, body: "지금 탭에서 저장하지 않은 상품 수정이 지워집니다.", action: "모두 되돌리기", destructive: true })) { setDrafts(new Map()); setOutcome(null) }
      }}>모두 되돌리기</Button>
      <Button ref={review} size="sm" disabled={!ctx || saving} aria-keyshortcuts="Control+s" onClick={() => setOpen(true)}>저장 <kbd className="text-caption opacity-75">Ctrl+S</kbd></Button>
    </div>}
    {adjust && <PriceAdjustDialog selection={adjust.picked} book={adjust.book} categories={categories?.categories ?? []} category={categories?.picked ?? null}
      load={picked => loadPriceProducts(priceIO, picked)}
      find={query => findPriceProducts(priceIO, query)}
      save={async (items, plan, hooks) => {
        try { return await (adjust.book ? applyPriceRun(priceRequest, priceIO, items, plan, hooks) : savePriceProducts(priceIO, items, hooks)) } finally { grid.reloadData() }
      }}
      onClose={() => setAdjust(null)}/>}
    {open && groups.length > 0 && <ProductSaveDialog groups={groups} sku={!!grid.skuProduct}
      enabled={!!ctx} saving={saving} save={save} close={() => { if (!busy.current) setOpen(false) }}
      revert={id => {
        setDrafts(prev => new Map([...prev].filter(([, item]) => item.id !== id)))
        if (groups.length === 1) setOpen(false)
      }}/>}
  </div>
}
