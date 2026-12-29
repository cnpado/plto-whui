import { CellIconButton, CellLink } from "@/components/ui/cell-button"
import { useEffect, useState, type ReactNode } from "react"
import { notify } from "@/lib/ask"
import { ArrowUpRight, ExternalLink, Loader2, Package, X } from "@/components/icons"
import { OrderStatus, StatusBadge } from "./StatusBadge"
import { saleStatus } from "@/bridge/sale-status"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverFooter, PopoverTrigger } from "@/components/ui/popover"
import { ProductImage, ShopAccount } from "./DetailPanel"
import { SumRow } from "./EditRow"
import type { ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { relatedNumber, type RelatedKind, type RecordData } from "@/bridge/related"

type Props = { grid: ErpGrid; row: ErpRow; kind: RelatedKind }
const text = (value: unknown) => String(value ?? "").trim()
function price(value: unknown, currency: unknown) {
  if (!text(value) || !Number.isFinite(Number(value))) return ""
  return Number(value).toLocaleString("ko-KR") + (!currency || currency === "KRW" ? "원" : " " + currency)
}

function OrderInfo({ item }: { item: RecordData }) {
  const invoice = text(item.invoice_no)
  const status = text(item.ord_status)
  return <section className="space-y-1 py-3 last:pb-0">
    <div className="flex items-center gap-2">
      {status && <OrderStatus status={status} />}
      <span className="text-label text-muted-foreground tabular-nums">{text(item.ord_time)}</span>
    </div>
    <dl>
      <SumRow value={text(item.shop_sale_name)} strong />
      <SumRow label="옵션" value={text(item.shop_opt_name)} />
      <SumRow label="추가 옵션" value={text(item.shop_add_opt_name)} />
      <SumRow label="수량" value={text(item.sale_cnt)} />
      <SumRow label="주문자" value={text(item.order_name)} />
      <SumRow label="수령자" value={text(item.to_name)} />
      <SumRow label="택배사" value={text(item.carr_name)} />
      <SumRow label="운송장" value={invoice} copy={invoice} />
      {Number(item.multi_bundle_yn) === 1 && <SumRow label="합포장" value="합포장 주문" />}
      {Number(item.memo_yn) > 0 && <SumRow label="메모" value={Number(item.memo_complete_yn) ? "완료" : "미완료"} />}
    </dl>
  </section>
}

function ProductInfo({ item, grid, row }: { item: RecordData; grid: ErpGrid; row: ErpRow }) {
  const src = text(item.sale_img_url || item.sale_img1)
  const original = row.entity
  const name = text(item.shop_sale_name)
  const code = text(item.c_sale_cd)
  const status = text(item.sale_status)
  return <section className="py-3 last:pb-0">
    <div className="mb-2 flex items-center gap-3">
      <ProductImage src={/^https:\/\//i.test(src) ? src : ""} />
      <div className="min-w-0">
        {status && <StatusBadge tone={saleStatus(status)?.tone ?? null}>{status}</StatusBadge>}
        <p className="panel-heading mt-1">{name}</p>
      </div>
    </div>
    <dl>
      {grid.canSeePrice() && <SumRow label="현재 판매가" value={price(item.sale_price, item.curr_cd)} />}
      <SumRow label="판매자관리코드" value={code} copy={code} />
      <SumRow label="모델명" value={text(item.model_no)} />
      <SumRow label="옵션 유형" value={text(item.opt_type)} />
      <SumRow label="배송비 유형" value={text(item.ship_price_type)} />
      {grid.isOrderList && <>
        {name !== text(original.shop_sale_name) && <SumRow label="주문 당시 상품명" value={text(original.shop_sale_name)} />}
        <SumRow label="주문 옵션" value={text(original.shop_opt_name)} />
        {grid.canSeePrice() && <SumRow label="주문금액" value={price(original.sales, original.ord_curr_cd)} />}
      </>}
    </dl>
  </section>
}

function Lookup({ grid, row, kind, close, navigate }: Props & { close: () => void; navigate: () => void }) {
  const [extended, extend] = useState(false)
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<Awaited<ReturnType<ErpGrid["related"]>>>()
  const [error, setError] = useState("")
  const order = kind === "order"
  const number = relatedNumber(row.entity, kind)
  const external = !order && grid.findAction(row, /\.shopDetailView\(/)
  useEffect(() => {
    let active = true
    setError("")
    setResult(undefined)
    grid.related(row, kind, extended).then(data => {
      if (active) setResult(data)
    }, err => {
      if (active) setError(err instanceof Error ? err.message : "조회에 실패했습니다.")
    })
    return () => { active = false }
  }, [grid, row, kind, extended, attempt])
  return <>
    <header className="flex shrink-0 items-center gap-2 px-4 py-3">
      <strong className="panel-heading">{order ? "주문 정보" : "상품 정보"}</strong>
      {order && <span className="text-label text-muted-foreground">수집일 기준 최근 {extended ? "1년" : "90일"}</span>}
      <Button variant="ghost" size="icon-xs" className="ml-auto" aria-label="닫기" onClick={close}><X /></Button>
    </header>
    <div className="min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pb-3 [overflow-wrap:anywhere]">
      <dl className="face-panel rounded-lg bg-background px-3 py-2">
        <SumRow label="쇼핑몰" value={<ShopAccount e={row.entity} />} />
        <SumRow label={order ? "주문번호" : "상품번호"} value={number} copy={number} />
      </dl>
      {error ? <p role="alert" className="py-3 text-danger-fg">{error}</p> :
        !result ? <p role="status" className="flex items-center gap-2 py-4 text-muted-foreground"><Loader2 className="size-4 motion-safe:animate-spin" />{order ? "주문을" : "상품을"} 불러오는 중…</p> :
        !result.rows.length ? <p className="py-3 text-muted-foreground">해당 계정과 번호가 일치하는 {order ? "주문을" : "상품을"} 찾지 못했습니다.</p> :
        <div className="divide-y divide-table-line">{result.rows.map((item, index) => order ? <OrderInfo key={index} item={item} /> :
          <ProductInfo key={index} item={item} row={row} grid={grid} />)}</div>}
      {result?.partial && <p className="text-label text-muted-foreground">검색 결과 중 처음 100건에서 확인했습니다.</p>}
    </div>
    <PopoverFooter className="flex-wrap px-3">
      {error && <Button size="sm" variant="ghost" onClick={() => retry(n => n + 1)}>다시 불러오기</Button>}
      {order && !extended && result && !result.rows.length &&
        <Button size="sm" variant="ghost" onClick={() => extend(true)}>최근 1년 조회</Button>}
      {external && <Button size="sm" variant="ghost" onClick={e => grid.run(external, row, e.nativeEvent)}>쇼핑몰 상품 보기<ExternalLink /></Button>}
      <Button size="sm" variant="outline" className="ml-auto" onClick={navigate}>
        {order ? "전체 주문 조회" : "상품 관리 열기"}<ArrowUpRight />
      </Button>
    </PopoverFooter>
  </>
}

export function RelatedPopover({ grid, row, kind, children }: Props & { children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const Trigger = children ? CellLink : CellIconButton
  const label = kind === "order" ? "주문 정보" : "상품 정보"
  const navigate = () => {
    try {
      grid.openRelated(row, kind)
      setOpen(false)
    } catch {
      notify("화면을 열지 못했습니다", "연결할 화면의 권한과 현재 계정을 확인하세요.")
    }
  }
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Trigger title={label + " 보기 · Ctrl+클릭으로 이동"}
        aria-label={label + " " + relatedNumber(row.entity, kind)}
        className={children ? "inline-block truncate" : undefined}
        onDoubleClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
        onClick={e => {
          e.stopPropagation()
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault()
            navigate()
          }
        }}>
        {children ?? <Package className="size-4" />}
      </Trigger>
    </PopoverTrigger>
    {open && <PopoverContent align="start" sideOffset={6} collisionPadding={12} aria-label={label}
      className="flex max-h-[min(540px,var(--radix-popover-content-available-height))] w-96 max-w-[calc(100vw-24px)] flex-col p-0 text-left text-table font-normal whitespace-normal"
      onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      <Lookup grid={grid} row={row} kind={kind} close={() => setOpen(false)} navigate={navigate} />
    </PopoverContent>}
  </Popover>
}
