import { useEffect, useId, useRef, useState, useSyncExternalStore, type ComponentProps } from "react"
import { SupportPanel } from "@/components/ui/panel"
import { SheetEditBar } from "./SheetEditBar"
import { formatCount } from "@/lib/utils"
import { PriceAdjustDialog } from "./PriceAdjustDialog"
import { ProductSaveDialog } from "./ProductSaveDialog"
import { productScope, submitProducts, type ProductAction } from "./product-submission"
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
import { productMemoCode } from "@/bridge/grid-memo"
import { activitySource } from "@/bridge/grid-activity"
import { Memos } from "./ActivityPanel"
import type { ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { useSheetSave } from "./sheet-save"

type Props = ComponentProps<typeof OrderTable>
type Outcome = { done: number; issues: string[]; pending: Set<string> }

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
  const code = productMemoCode(grid)
  const snap = grid.snapshot()
  const active = snap.rows.includes(row) && !snap.loading
  useEffect(() => { if (!active) close() }, [active, close])
  if (!active) return null
  return <SupportPanel layout="list" className="ml-2 w-96 max-w-[40%] shrink-0 p-2">
    <div className="face-card h-full overflow-hidden rounded-lg bg-background">
      <Memos log={log} setLog={setLog} source={activitySource(grid, row, code)} close={close}/>
    </div>
  </SupportPanel>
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
  // 탭을 옮겨도 확인이 필요한 저장은 원래 초안과 같은 범위에 남긴다.
  const [outcomes, setOutcomes] = useState(new Map<string, Outcome>())
  const outcome = scope ? outcomes.get(scope) : undefined
  const pending = outcome?.pending.size ? outcome.pending : undefined
  function setOutcome(value: Outcome | null) {
    if (!scope) return
    setOutcomes(prev => {
      const next = new Map(prev)
      if (value) next.set(scope, value)
      else next.delete(scope)
      return next
    })
  }
  const [reviewing, setReviewing] = useState<string | null>(null)
  const open = !!scope && reviewing === scope
  const [operation, setOperation] = useState<ProductAction | null>(null)
  const saving = operation !== null
  const sheet = useRef<HTMLDivElement>(null)
  const review = useRef<HTMLButtonElement>(null)
  const busy = useRef(false)
  const prices = usePriceFeed()
  // 창을 연 때 서버를 쓸 수 있었는지로 정한다. 쓰는 도중에 기록 방식이 바뀌지 않게 한다.
  const [adjust, setAdjust] = useState<{ picked: PriceSelection; book: PriceBook | null } | null>(null)
  const batch = productScope(drafts, pending)
  const groups = productGroups(batch.editable)
  const first = batch.waiting.values().next().value
  const pendingLabel = first && pending
    ? `${first.account} · ID ${first.id} · ${first.name}${pending.size > 1 ? " 외 " + formatCount(pending.size - 1) + "개" : ""}`
    : undefined
  const clearResult = () => setOutcome(pending ? { done: 0, issues: [], pending } : null)
  useSheetSave(sheet, review, !!ctx, open || saving)

  useEffect(() => {
    if (!byScope.size) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [byScope.size])

  useEffect(() => {
    setReviewing(null)
  }, [scope])

  const cellDraft: NonNullable<Props["cellDraft"]> = (row, key) => {
    const e = row.entity
    if (!ctx || saving || !editableProduct(e, ctx, key)) return null
    const id = productId(e, ctx)
    if (pending?.has(id)) return null
    const item = batch.editable.get(id + ":" + key)
    const original = productText(e, key)
    if (item && (item.identity !== identity(e, ctx) || original !== item.original)) return null
    return {
      original, value: item?.value ?? original,
      validate: text => validateField(key, text),
      commit: text => {
        if (busy.current || grid.productEditScope() !== scope) return
        clearResult()
        setDrafts(prev => changeProduct(prev, e, ctx, key, text))
      },
    }
  }

  const submit = async (action: ProductAction) => {
    if (!ctx || !scope || grid.productEditScope() !== scope || busy.current) return
    if (action === "check" ? !batch.waiting.size : !open || !groups.length) return
    busy.current = true
    setOperation(action)
    const earlier = action === "check" ? outcome?.done ?? 0 : 0
    try {
      const report = await submitProducts(batch, action, grid)
      setDrafts(prev => new Map([...prev].filter(([, c]) => !report.verified.has(c.id))))
      setOutcome({ done: earlier + report.verified.size, issues: report.issues, pending: report.pending })
    } finally {
      busy.current = false
      setOperation(null)
      setReviewing(null)
    }
  }

  // 가격 조정은 저장한 뒤 표를 다시 불러온다. 표에서 고치던 초안이 있으면 먼저 정리하게 한다.
  const editing = byScope.size > 0 || saving
  const priceHint = useId()
  const canAdjust = ctx && !ctx.sku && ctx.prices
  const other = byScope.size > (drafts.size ? 1 : 0)
  const otherPending = other && [...outcomes].some(([key, result]) => key !== scope && result.pending.size > 0)
  const priceTools = canAdjust && <Button variant="outline" size="sm" disabled={editing}
    aria-describedby={editing ? priceHint : undefined}
    title="상품을 찾아 고르고 판매가를 할인율로 역산해 고칩니다."
    onClick={() => setAdjust({ picked: grid.priceSelection(), book: prices.ready ? priceBook(() => grid.reloadData()) : null })}>가격 일괄 조정
    {prices.alert > 0 ? <span className="text-danger-fg tabular-nums">확인 {prices.alert}</span> : prices.active > 0 && <span className="text-muted-foreground tabular-nums">{prices.active}</span>}</Button>
  const categories = adjust ? search?.categories() : null

  return <div ref={sheet} className="flex h-full min-h-0 flex-col">
    <div className="flex min-h-0 flex-1">
      <div className="min-w-0 flex-1">
        <OrderTable key={scope} {...props} tools={priceTools} pendingEdits={editing} cellDraft={cellDraft}
          renderBar={position => (editing || outcome) && <SheetEditBar {...position} kind="상품"
            result={outcome && (outcome.done || outcome.issues.length) ? { ...outcome, close: clearResult } : null}
            actions={drafts.size ? {
              cells: batch.editable.size, items: groups.length, busy: saving, blocked: !ctx, review,
              check: pending ? { count: pending.size, detail: pendingLabel, busy: operation === "check", reload: () => void submit("check") } : undefined,
              revert: () => { setDrafts(batch.waiting); clearResult() }, open: () => setReviewing(scope),
            } : undefined}>
            {other && <p className="text-table">{otherPending
              ? "다른 상품 탭에 저장 미확인 상품이 있습니다. 편집한 탭에서 ‘저장 결과 확인’을 누르세요."
              : "다른 상품 탭에 저장하지 않은 수정이 있습니다. 편집한 탭에서 확인하세요."}</p>}
            {canAdjust && editing && <p className="text-table" id={priceHint}>{pending || otherPending
              ? "가격 일괄 조정은 저장 결과를 확인하고 남은 초안을 정리한 뒤 사용할 수 있습니다."
              : "가격 일괄 조정은 표에서 고친 내용을 모두 저장하거나 되돌린 뒤 사용할 수 있습니다."}</p>}
          </SheetEditBar>}
          onActivate={(row, section) => {
            if (section === "memo") setLog(false)
            if (section === "memo" || panelRow) setPanelRow(row)
          }}/>
      </div>
      {panelRow && <ProductPanel log={log} setLog={setLog} grid={grid} row={panelRow} close={() => setPanelRow(undefined)}/>}
    </div>
    {adjust && <PriceAdjustDialog selection={adjust.picked} book={adjust.book} categories={categories?.categories ?? []} category={categories?.picked ?? null}
      load={picked => loadPriceProducts(priceIO, picked)}
      find={query => findPriceProducts(priceIO, query)}
      save={async (items, plan, hooks) => {
        try { return await (adjust.book ? applyPriceRun(priceRequest, priceIO, items, plan, hooks) : savePriceProducts(priceIO, items, hooks)) } finally { grid.reloadData() }
      }}
      onClose={() => setAdjust(null)}/>}
    {open && groups.length > 0 && <ProductSaveDialog groups={groups} sku={!!grid.skuProduct}
      enabled={!!ctx} saving={saving} save={() => void submit("save")} close={() => { if (!busy.current) setReviewing(null) }}
      revert={id => {
        setDrafts(prev => new Map([...prev].filter(([, item]) => item.id !== id)))
        if (groups.length === 1) setReviewing(null)
      }}/>}
  </div>
}
