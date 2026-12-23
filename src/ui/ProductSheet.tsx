import { useEffect, useRef, useState, useSyncExternalStore, type ComponentProps } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { changeProduct, editableProduct, identity, productGroups, productId, productText, type ProductDrafts } from "@/bridge/product-edits"
import { fields, priceWarning, validateField } from "@/bridge/product-fields"
import { OrderTable } from "./OrderTable"
import { Memos } from "./DetailPanel"
import type { ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { ChangeRow, ReviewItem, ReviewList } from "./SaveReview"
import { useSheetSave } from "./sheet-save"

type Props = ComponentProps<typeof OrderTable>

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
  const { grid } = props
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
  const [messages, setMessages] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const sheet = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const review = useRef<HTMLButtonElement>(null)
  const busy = useRef(false)
  const groups = productGroups(drafts)
  const warnings = [...drafts.values()].some(c => priceWarning(c.key, c.original, c.value))
  const pending = groups.filter(g => ["판매중", "종료대기"].includes(g.items[0].status)).length
  useSheetSave(sheet, review, !!ctx, open || saving)

  useEffect(() => {
    if (!byScope.size) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [byScope.size])

  useEffect(() => {
    dialog.current?.close()
    setMessages([])
    setConfirmed(false)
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
        setMessages([])
        setDrafts(prev => changeProduct(prev, e, ctx, key, text))
      },
    }
  }

  const save = async () => {
    if (!ctx || busy.current || !drafts.size || (warnings && !confirmed)) return
    busy.current = true
    setSaving(true)
    try {
      const { verified, issues } = await grid.saveProductDrafts(drafts)
      setDrafts(prev => new Map([...prev].filter(([, c]) => !verified.has(c.id))))
      setMessages([verified.size + "개 상품의 저장을 확인했습니다.", ...issues])
    } catch (error) {
      setMessages([error instanceof Error ? error.message : "저장 결과를 확인할 수 없습니다.",
        "초안을 유지했습니다. 다시 저장하기 전에 현재 상품 정보를 확인하세요."])
    } finally {
      busy.current = false
      setSaving(false)
      setOpen(false)
      dialog.current?.close()
    }
  }

  return <div ref={sheet} className="flex h-full min-h-0 flex-col">
    <div className="flex min-h-0 flex-1">
      <div className="min-w-0 flex-1">
        <OrderTable key={scope} {...props} pendingEdits={!!byScope.size || saving} cellDraft={cellDraft} onActivate={(row, section) => {
          if (section === "memo") setLog(false)
          if (section === "memo" || panelRow) setPanelRow(row)
        }}/>
      </div>
      {panelRow && <ProductPanel log={log} setLog={setLog} grid={grid} row={panelRow} close={() => setPanelRow(undefined)}/>}
    </div>
    {messages.length > 0 && <div role="status" className="flex max-h-32 items-start justify-between face-panel gap-3 overflow-auto rounded-lg bg-background px-3 py-2">
      <div>{messages.map((text, i) => <p key={i} className={i ? "text-danger-fg" : ""}>{text}</p>)}</div>
      <Button size="sm" variant="ghost" onClick={() => setMessages([])}>닫기</Button>
    </div>}
    {byScope.size > 0 && !drafts.size && <p role="status" className="rounded-lg bg-warning-bg px-3 py-2 text-center text-warning-fg">
      다른 상품 탭에 저장하지 않은 수정이 있습니다. 편집한 탭에서 확인해 주세요.
    </p>}
    {drafts.size > 0 && <div className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-warning-bg px-3 py-2 text-warning-fg">
      <span>수정 {drafts.size}칸 · 상품 {groups.length}개</span>
      <Button variant="ghost" size="sm" disabled={saving} onClick={() => {
        if (window.confirm("현재 탭의 상품 수정 초안을 모두 되돌릴까요?")) { setDrafts(new Map()); setMessages([]) }
      }}>모두 되돌리기</Button>
      <Button ref={review} size="sm" disabled={!ctx || saving} aria-keyshortcuts="Control+s" onClick={() => {
        setConfirmed(false)
        setOpen(true)
        dialog.current?.showModal()
      }}>저장… <kbd className="text-caption opacity-75">Ctrl+S</kbd></Button>
    </div>}
    <dialog ref={dialog} aria-label="상품 정보 저장" onCancel={e => { if (busy.current) e.preventDefault() }}
      onClose={() => setOpen(false)}
      className="m-auto w-[620px] max-w-[94vw] rounded-lg bg-background p-0 text-foreground shadow-elev-3 backdrop:bg-overlay">
      {open && groups.length > 0 && <div className="flex max-h-[80vh] flex-col">
        <header className="px-5 py-4">
          <h2 className="text-title font-semibold">상품 정보 저장</h2>
          <p className="mt-1 text-label text-muted-foreground">{grid.skuProduct
            ? "편집한 SKU상품만 수정합니다. 연결된 쇼핑몰 상품과 물류서비스에는 반영하지 않습니다."
            : "플레이오토에서 편집한 행만 수정합니다. 마스터 변경을 하위 상품에 복사하거나 쇼핑몰에 전송하지 않습니다."}</p>
        </header>
        <ReviewList>
          {groups.map(({ id, items }) => {
            const first = items[0]
            return <ReviewItem key={id} warning={items.some(item => priceWarning(item.key, item.original, item.value))}>
              <div className="flex items-center justify-between gap-2">
                <strong className="min-w-0 font-semibold">{first.account} · {first.name}</strong>
                <Button variant="ghost" size="xs" className="text-muted-foreground" disabled={saving} onClick={() => {
                  setDrafts(prev => new Map([...prev].filter(([, item]) => item.id !== id)))
                  setConfirmed(false)
                  if (groups.length === 1) dialog.current?.close()
                }}>되돌리기</Button>
              </div>
              <div className="text-label text-muted-foreground">{first.code} · 상품 ID {id} {first.status}</div>
              <dl>
                {items.map(item => <ChangeRow key={item.key} label={fields.get(item.key) ?? item.key}
                  before={item.original || "미입력"} after={item.value} warning={priceWarning(item.key, item.original, item.value)} />)}
              </dl>
            </ReviewItem>
          })}
        </ReviewList>
        <footer className="face-panel shrink-0 space-y-3 rounded-b-lg bg-background px-5 py-3">
          <p className="text-label text-muted-foreground">현재 목록에서 원본이 일치하는 상품만 저장합니다.{pending > 0 && ` 판매중·종료대기 ${pending}개는 수정대기로 바뀔 수 있습니다.`}</p>
          {warnings && <label className="flex items-center gap-2 text-danger-fg">
            <Checkbox checked={confirmed} disabled={saving} onCheckedChange={value => setConfirmed(value === true)} />
            판매가가 0원이거나 50% 이상 변동되는 항목을 확인했습니다.
          </label>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" disabled={saving} onClick={() => dialog.current?.close()}>취소</Button>
            <Button size="sm" disabled={!ctx || saving || (warnings && !confirmed)} onClick={save}>
              {saving ? "조회 및 저장 확인 중…" : "상품 " + groups.length + "개 저장"}
            </Button>
          </div>
        </footer>
      </div>}
    </dialog>
  </div>
}
