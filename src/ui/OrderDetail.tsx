/*
 * 주문 상세 보기 창. ERP 상세 창 대신 뜬다(content/takeover-dialogs).
 * 값이 있는 항목만 보이고, 탭은 처음 열 때 조회한다. 메모·로그는 오른쪽 패널과 같은 화면을 받아 넣는다.
 * 표에서 고칠 수 있는 값은 여기서도 고친다. 고친 값의 보관과 저장은 표와 같은 것(EditStore, EditBar)을 쓴다.
 * 이전 주문의 상세는 같은 창 안에서 열고, 보던 주문은 그대로 둔다(작성 중인 메모 보존).
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { ArrowLeft, Loader2, SquareArrowOutUpRight, X } from "lucide-react"

import type { ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { COLUMN_EDITS, type EditStore } from "@/bridge/order-edit"
import type { ExtraGroup, Inquiry, OrderDetail, OrderDetailSource, OrderSku, PreviousOrder } from "@/bridge/order-detail"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { CellEditor, applyEdit, makeEditRequest, type EditRequest } from "./CellEditor"
import { PhoneLink } from "./ContactActions"
import { CopyButton } from "./CopyButton"
import { DialogFrame } from "./DialogFrame"
import { EditBar } from "./EditBar"
import { SumRow, type EditCtx } from "./EditRow"
import { LeaveDialog } from "./LeaveDialog"
import { OrderStatus } from "./StatusBadge"

type Loaded<T> = { data?: T; error?: string }

/** 화면에 처음 보일 때 한 번 조회한다. ERP가 직접 안내하는 실패(notice null)는 창을 닫는다. */
function useLoad<T>(active: boolean, run: () => Promise<T>, close: () => void) {
  const [state, setState] = useState<Loaded<T>>({})
  const [attempt, setAttempt] = useState(0)
  const latest = useRef({ run, close })
  latest.current = { run, close }
  const [started, setStarted] = useState(active)
  if (active && !started) setStarted(true)
  useEffect(() => {
    if (!started) return
    let live = true
    setState({})
    latest.current.run().then(
      (data) => { if (live) setState({ data }) },
      (e: { notice?: string | null }) => {
        if (!live) return
        if (e?.notice === null) latest.current.close()
        else setState({ error: e?.notice ?? "불러오지 못했습니다. 다시 시도해 주세요." })
      },
    )
    return () => { live = false }
  }, [started, attempt])
  return { ...state, retry: () => setAttempt((n) => n + 1) }
}

function Loading<T>({ state, children }: { state: Loaded<T> & { retry: () => void }; children: (data: T) => ReactNode }) {
  if (state.error) return (
    <div className="flex flex-col items-start gap-3">
      <Alert variant="destructive"><AlertTitle>{state.error}</AlertTitle></Alert>
      <Button variant="outline" onClick={state.retry}>다시 불러오기</Button>
    </div>
  )
  if (state.data === undefined) return (
    <p role="status" className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
      <Loader2 aria-hidden className="size-4 motion-safe:animate-spin" /> 불러오는 중
    </p>
  )
  return children(state.data)
}

function Row({ label, copy, children }: { label: string; copy?: boolean; children?: ReactNode }) {
  if (children == null || children === "" || children === false) return null
  return (
    <div className="grid grid-cols-[104px_1fr] gap-x-3 py-1">
      <dt className="text-label leading-5 text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-start gap-1 [overflow-wrap:anywhere]">
        <span className="min-w-0">{children}</span>
        {copy && <CopyButton text={String(children)} />}
      </dd>
    </div>
  )
}

type Editing = { ctx: EditCtx; row: ErpRow }

/** 표에서도 고칠 수 있는 값. 표의 행과 이어져 있지 않으면(이전 주문) 보기만 한다. */
function EditableRow({ label, copy, strong, column, edit, value, children }: {
  label?: string; copy?: boolean; strong?: boolean; column: string; edit?: Editing; value: string; children?: ReactNode
}) {
  return <SumRow wide label={label} strong={strong} value={value && (children ?? value)} copy={copy ? value || undefined : undefined}
    edit={edit && { ...edit, colKey: column }} />
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="face-panel rounded-lg bg-background p-4">
      <h3 className="panel-heading mb-2">{title}</h3>
      {children}
    </section>
  )
}

const amount = (n: number) => n.toLocaleString("ko-KR")
function money(n: number, currency: string) {
  if (currency === "KRW") return `${n.toLocaleString("ko-KR", { maximumFractionDigits: 0 })}원`
  return `${n.toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`
}

function SkuRows({ sku }: { sku: OrderSku }) {
  return <>
    <Row label={sku.set ? "세트 상품" : "SKU 상품"}>{sku.name}</Row>
    <Row label={sku.set ? "세트 코드" : "SKU 코드"} copy>{sku.code}</Row>
    {sku.members.length > 0 && <Row label={sku.set ? "세트 구성" : "매칭한 SKU"}>{sku.members.join(", ")}</Row>}
    <Row label="속성">{sku.attribute}</Row>
    <Row label="모델명">{sku.model}</Row>
    <Row label="재고관리 코드">{sku.stockCode}</Row>
    <Row label="바코드">{sku.barcode}</Row>
    <Row label="출고수량">
      <span className="tabular-nums">{amount(sku.total)}개{sku.perOrder > 1 && ` (주문 1개당 ${amount(sku.perOrder)}개)`}</span>
    </Row>
  </>
}

function Info({ detail: d, edit }: { detail: OrderDetail; edit?: Editing }) {
  const { product: p, receiver: r, buyer: b, delivery: v } = d
  const won = (n: number) => <span className="tabular-nums">{money(n, d.currency)}</span>
  return (
    <div className="grid grid-cols-2 items-start gap-3 max-[960px]:grid-cols-1">
      <div className="flex min-w-0 flex-col gap-3">
        <Section title="상품">
          <dl>
            <EditableRow strong column="shop_sale_name" edit={edit} value={p.name || "상품명 없음"} />
            <EditableRow label="옵션" column="shop_opt_name" edit={edit} value={p.option} />
            <Row label="수량"><span className="tabular-nums">{amount(p.count)}개</span></Row>
            <Row label="사은품">{p.gift}</Row>
            <Row label="쇼핑몰 상품코드" copy>{p.code}</Row>
            <Row label="판매자관리코드" copy>{p.sellerCode}</Row>
            <Row label="옵션관리코드" copy>{p.optionCode}</Row>
          </dl>
        </Section>
        {d.sku !== undefined && <Section title="매칭한 SKU상품">
          {d.sku ? <dl><SkuRows sku={d.sku} /></dl> : <p className="text-warning-fg">SKU상품을 매칭하지 않았습니다.</p>}
        </Section>}
        {d.options.length > 0 && <Section title="추가구매 옵션">
          {d.options.map((o, i) => (
            <dl key={i} className={cn(i > 0 && "mt-2 border-t pt-2")}>
              <Row label="옵션">{o.name}</Row>
              <Row label="수량"><span className="tabular-nums">{amount(o.count)}개</span></Row>
              {o.sku && <SkuRows sku={o.sku} />}
            </dl>
          ))}
        </Section>}
        {(d.price || d.cost) && <Section title="금액">
          <dl>
            {d.price && <>
              <Row label="주문금액"><b className="font-semibold">{won(d.price.sales)}</b></Row>
              <Row label="실결제금액">{won(d.price.paid)}</Row>
              <Row label="할인금액">{won(d.price.discount)}</Row>
              {d.sku !== null && <Row label="판매가">{won(d.price.sale)}</Row>}
            </>}
            {d.cost && <>
              <Row label="원가">{won(d.cost.cost)}</Row>
              <Row label="공급가">{won(d.cost.supply)}</Row>
            </>}
          </dl>
        </Section>}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <Section title="받는 사람">
          <dl>
            <EditableRow label="이름" column="to_name" edit={edit} value={[r.name, r.english].filter(Boolean).join(" · ")} />
            <EditableRow label="휴대폰" column="to_htel" edit={edit} value={r.mobile}><PhoneLink value={r.mobile} /></EditableRow>
            {(r.phone !== r.mobile || !r.phone) && <EditableRow label="전화" column="to_tel" edit={edit} value={r.phone}><PhoneLink value={r.phone} /></EditableRow>}
            <EditableRow label="주소" copy column="to_addr1" edit={edit} value={r.address} />
            <EditableRow label="배송메세지" column="ship_msg" edit={edit} value={r.message} />
            <Row label="개인통관번호" copy>{r.customs}</Row>
          </dl>
        </Section>
        <Section title="주문한 사람">
          <dl>
            <Row label="이름">{b.name}</Row>
            <Row label="쇼핑몰 ID">{b.id}</Row>
            <Row label="휴대폰">{b.mobile && <PhoneLink value={b.mobile} />}</Row>
            {b.phone !== b.mobile && <Row label="전화">{b.phone && <PhoneLink value={b.phone} />}</Row>}
          </dl>
        </Section>
        <Section title="배송">
          <dl>
            <Row label="배송방법">{v.method}</Row>
            <Row label="배송비">{won(v.cost)}</Row>
            <Row label="배송처">{v.depot}</Row>
            <Row label="택배사">{v.carrier}</Row>
            <Row label="운송장 번호" copy>{v.invoice}</Row>
            {v.delayed && <Row label="배송지연"><span className="text-warning-fg">지연</span></Row>}
            <Row label="기타메세지">{v.notice}</Row>
          </dl>
        </Section>
        {d.dates.length > 0 && <Section title="처리 일시">
          <dl>{d.dates.map(([label, value]) => <Row key={label} label={label}><span className="tabular-nums">{value}</span></Row>)}</dl>
        </Section>}
      </div>
    </div>
  )
}

function Extra({ groups }: { groups: ExtraGroup[] }) {
  if (!groups.length) return <EmptyMessage>추가 항목이 없습니다.</EmptyMessage>
  return <div className="flex flex-col gap-3">
    {groups.map((g, i) => <Section key={i} title={g.title}>
      <dl>{g.items.map(([label, value]) => <Row key={label} label={label}>{value || <span className="text-subtle-foreground">-</span>}</Row>)}</dl>
    </Section>)}
  </div>
}

const wrap = "max-w-60 whitespace-normal [overflow-wrap:anywhere]"

function Previous({ rows, price, open }: { rows: PreviousOrder[]; price: boolean; open: (uniq: string) => void }) {
  if (!rows.length) return <EmptyMessage>이전 주문이 없습니다.</EmptyMessage>
  return (
    <Table className="text-table">
      <TableHeader>
        <TableRow>
          <TableHead>상태</TableHead><TableHead>주문수집일</TableHead><TableHead>쇼핑몰(계정)</TableHead><TableHead>상품</TableHead>
          <TableHead className="text-right">수량</TableHead>{price && <TableHead className="text-right">금액</TableHead>}
          <TableHead>운송장</TableHead><TableHead><span className="sr-only">상세</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.uniq}>
            <TableCell><OrderStatus status={r.status} /></TableCell>
            <TableCell className="tabular-nums">{r.date}</TableCell>
            <TableCell className={wrap}>{r.shop}<div className="text-label text-muted-foreground">{r.number}</div></TableCell>
            <TableCell className={wrap}>{r.product}{r.option && <div className="text-label text-muted-foreground">{r.option}</div>}</TableCell>
            <TableCell className="text-right tabular-nums">{r.count}</TableCell>
            {price && <TableCell className="text-right tabular-nums">{amount(r.sales)}</TableCell>}
            <TableCell>{r.carrier}<div className="text-label text-muted-foreground tabular-nums">{r.invoice}</div></TableCell>
            <TableCell><Button variant="outline" size="sm" aria-label={`${r.number || r.product} 상세`} onClick={() => open(r.uniq)}>상세</Button></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function Inquiries({ rows }: { rows: Inquiry[] }) {
  if (!rows.length) return <EmptyMessage>문의 내역이 없습니다.</EmptyMessage>
  return (
    <Table className="text-table">
      <TableHeader>
        <TableRow>
          <TableHead>상태</TableHead><TableHead>문의 수집일</TableHead><TableHead>답변 전송일</TableHead>
          <TableHead>쇼핑몰(계정)</TableHead><TableHead>유형</TableHead><TableHead>제목</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i}>
            <TableCell><OrderStatus status={r.status} /></TableCell>
            <TableCell className="tabular-nums">{r.asked}</TableCell>
            <TableCell className="tabular-nums">{r.answered || "-"}</TableCell>
            <TableCell className={wrap}>{r.shop}<div className="text-label text-muted-foreground">{r.number}</div></TableCell>
            <TableCell>{r.type}</TableCell>
            <TableCell className={wrap}>{r.title}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

const TABS = { info: "주문 정보", extra: "추가 항목", memo: "메모", log: "로그", previous: "이전 주문", inquiries: "문의" }
type Tab = keyof typeof TABS

/** 표에서 고치는 값과 저장을 이 창에 잇는다. */
export interface DetailEdit {
  grid: ErpGrid
  row: ErpRow
  store: EditStore
  /** 고칠 수 없으면 이유 */
  unsupported: string | null
}

/** 값 아래 편집 창과 저장 안내 줄. */
function useDetailEdit({ grid, row, store, unsupported }: DetailEdit) {
  useSyncExternalStore(store.subscribe, store.getVersion)
  const [request, setRequest] = useState<EditRequest>()
  const entities = () => grid.snapshot().rows.map((r) => r.entity)
  const ctx: EditCtx = {
    store,
    unsupported,
    open: (r, column, el) => setRequest(makeEditRequest(store, entities(), r.entity, COLUMN_EDITS[column], el)),
  }
  const editor = request && <CellEditor req={request} searchAddress={(keyword, page) => grid.searchAddress(keyword, page)}
    onCancel={() => setRequest(undefined)}
    onApply={(values) => {
      applyEdit(store, entities(), row.entity, values)
      setRequest(undefined)
    }} />
  return { editing: { ctx, row }, editor }
}

function EditableInfo({ detail, edit, onSaved }: { detail: Loaded<OrderDetail> & { retry: () => void }; edit: DetailEdit; onSaved: () => void }) {
  const sheet = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState(0)
  const { editing, editor } = useDetailEdit(edit)
  return (
    <div ref={sheet} className="relative min-h-0 flex-1">
      <div className="h-full overflow-y-auto overscroll-contain p-5" style={space ? { paddingBottom: space + 12 } : undefined}>
        <Loading state={detail}>{(data) => <Info detail={data} edit={editing} />}</Loading>
      </div>
      <EditBar grid={edit.grid} store={edit.store} sheet={sheet} bottom={12} onSpace={setSpace} onSaved={onSaved}
        currentEntities={() => new Map(edit.grid.snapshot().rows.map((r) => [String(r.entity.uniq), r.entity]))} />
      {editor}
    </div>
  )
}

interface ViewProps {
  uniq: string
  source: OrderDetailSource
  activity?: (log: boolean) => ReactNode
  memoMark?: ReactNode
  edit?: DetailEdit
  /** 이전 주문을 보고 있을 때 돌아가기 */
  back?: () => void
  open?: (uniq: string) => void
  native?: () => void
  close: () => void
  quit: () => void
}

function OrderView({ uniq, source, activity, memoMark, edit, back, open, native, close, quit }: ViewProps) {
  const [tab, setTab] = useState<Tab>("info")
  const [memo, setMemo] = useState(false)
  const info = useLoad(true, () => source.load(uniq), quit)
  const extra = useLoad(tab === "extra", () => source.extra(uniq), quit)
  const previous = useLoad(tab === "previous", () => source.previous(uniq), quit)
  const inquiries = useLoad(tab === "inquiries", () => source.inquiries(uniq), quit)
  const tabs = (Object.keys(TABS) as Tab[]).filter((t) =>
    t === "extra" ? source.access.extra
      : t === "memo" ? activity
        : t === "log" ? activity && source.access.price
          : t === "previous" ? open : true)
  const d = info.data
  return <>
    <header className="flex shrink-0 items-center gap-3 py-3 pr-3 pl-5">
      {back && <Button variant="ghost" size="icon" className="-ml-2" aria-label="보던 주문으로 돌아가기" title="보던 주문으로 돌아가기" onClick={back}><ArrowLeft /></Button>}
      <h2 className="shrink-0 text-title font-semibold">{back ? "이전 주문 상세" : "주문 상세"}</h2>
      {d && <div className="flex min-w-0 items-center gap-3">
        <OrderStatus status={d.status} />
        <span className="truncate text-muted-foreground">{d.shop}</span>
        {d.number && <span className="flex min-w-0 items-center gap-1"><span className="truncate tabular-nums">{d.number}</span><CopyButton text={d.number} /></span>}
      </div>}
      <Button variant="ghost" size="icon" className="ml-auto" aria-label="닫기" onClick={close}><X /></Button>
    </header>
    <ToggleGroup type="single" variant="line" aria-label="주문 상세 보기" className="px-2 border-b" value={tab}
      onValueChange={(v) => {
        if (!v) return
        setTab(v as Tab)
        if (v === "memo" || v === "log") setMemo(true)
      }}>
      {tabs.map((t) => <ToggleGroupItem key={t} value={t}>{TABS[t]}{t === "memo" && memoMark}</ToggleGroupItem>)}
    </ToggleGroup>
    {/* 탭마다 스크롤 위치를 따로 둔다. */}
    {tab === "info" && edit && <EditableInfo detail={info} edit={edit} onSaved={info.retry} />}
    {tab !== "memo" && tab !== "log" && !(tab === "info" && edit) && <div key={tab} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
      {tab === "info" && <Loading state={info}>{(data) => <Info detail={data} />}</Loading>}
      {tab === "extra" && <Loading state={extra}>{(data) => <Extra groups={data} />}</Loading>}
      {tab === "previous" && <Loading state={previous}>{(data) => <Previous rows={data} price={source.access.price} open={open!} />}</Loading>}
      {tab === "inquiries" && <Loading state={inquiries}>{(data) => <Inquiries rows={data} />}</Loading>}
    </div>}
    {memo && activity && <div className={cn("min-h-0 flex-1 overflow-hidden", tab !== "memo" && tab !== "log" && "hidden")}>{activity(tab === "log")}</div>}
    <footer className="flex shrink-0 items-center justify-end gap-2 border-t px-5 py-3">
      {native && <Button variant="outline" onClick={native}>
        <SquareArrowOutUpRight />플토 창 열기
      </Button>}
      <Button onClick={close}>닫기</Button>
    </footer>
  </>
}

export function OrderDetailDialog({ uniq, source, activity, memoMark, edit, native, close }: {
  uniq: string
  source: OrderDetailSource
  /** 메모·로그 화면. 표의 행과 이어져 있을 때만 있다. */
  activity?: (log: boolean) => ReactNode
  memoMark?: ReactNode
  edit?: DetailEdit
  native: () => void
  close: () => void
}) {
  const [other, setOther] = useState<string>()
  const [leaving, setLeaving] = useState<() => void>()
  const body = useRef<HTMLDivElement>(null)
  // 작성 중인 메모는 창과 함께 사라지므로 먼저 묻는다.
  const guard = (next: () => void) => () => {
    if ([...(body.current?.querySelectorAll("textarea") ?? [])].some((el) => el.value.trim())) setLeaving(() => next)
    else next()
  }
  const leave = guard(close)
  return (
    <DialogFrame label="주문 상세" onClose={leave} outside className="h-[min(880px,calc(100vh-32px))] w-[1120px]">
      {/* 빈 곳을 눌러도 포커스가 창 안에 남아 Ctrl+S가 이 창에 닿는다. */}
      <div ref={body} tabIndex={-1} className="h-full outline-none">
        <div className={cn("h-full flex-col", other ? "hidden" : "flex")}>
          <OrderView {...{ uniq, source, activity, memoMark, edit }} open={setOther} native={guard(native)} close={leave} quit={close} />
        </div>
        {other && <div className="flex h-full flex-col">
          <OrderView key={other} uniq={other} source={source} back={() => setOther(undefined)} close={leave} quit={close} />
        </div>}
      </div>
      {leaving && <LeaveDialog onStay={() => setLeaving(undefined)} onLeave={leaving} />}
    </DialogFrame>
  )
}
