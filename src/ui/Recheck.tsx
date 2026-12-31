import { SupportPanel } from "@/components/ui/panel"
import { orderStatusValue } from "@/bridge/order-status"
/*
 * 주문재확인 처리: 먼저 맡은 사람이 쇼핑몰에서 상태를 확인하고 플토를 같은 상태로 맞춘다.
 * 값과 동작만 받아 그린다. 플토와 메모 서버 연결은 shell/RecheckFlow가 맡는다.
 * 완료 버튼은 없다. 플토를 다시 조회해 상태가 바뀐 것을 확인해야 끝난다.
 */
import { useState, type ReactNode } from "react"
import { Clock3, ExternalLink, Loader2, TriangleAlert, UserRound } from "@/components/icons"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ListButton } from "@/components/ui/list-button"
import { Notice } from "@/components/ui/notice"
import { RadioGroup, RadioItem } from "@/components/ui/radio-item"
import { SimpleSelect } from "@/components/ui/select"
import { daysLabel } from "@/lib/claims"
import { isRepeat, LATER_REASONS, mine, returned, statusChoices, statusEffect, unowned, type Recheck } from "@/lib/recheck"
import { confirmFocus } from "./confirm-focus"
import { CopyButton } from "./CopyButton"
import { DialogBody, WorkDialog } from "./DialogFrame"
import { StatusBadge } from "./StatusBadge"
import { DialogFooter } from "./DialogFooter"

const Product = ({ item }: { item: Recheck }) => <><span className="line-clamp-2 text-foreground">{item.product}</span>{item.shop} · {daysLabel(item.days)}</>

/** 아무도 맡지 않은 건. 맡을 때까지 닫을 수 없고, 여러 건이면 오래된 것부터 하나씩 맡는다. */
export function RecheckNotice({ items, busy, onTake }: {
  items: Recheck[]
  busy?: boolean
  onTake: (item: Recheck) => void
}) {
  const [first, ...rest] = unowned(items)
  if (!first) return null
  return <Notice icon={TriangleAlert} tone="warning" title={first.released ? "담당이 풀린 주문재확인" : `주문재확인 ${rest.length + 1}건`}
    actions={<Button disabled={busy} onClick={() => onTake(first)}>{busy && <Loader2 aria-hidden className="motion-safe:animate-spin" />}처리하기</Button>}>
    <Product item={first} />
    <span className="mt-2 block text-foreground">쇼핑몰에서 직접 주문 상태를 확인하세요.</span>
  </Notice>
}

/** 다른 직원이 먼저 맡았을 때 잠깐 보인다. */
export function RecheckTakenNotice({ item, duration = 8000, onClose }: { item: Recheck; duration?: number; onClose: () => void }) {
  if (!item.owner) return null
  return <Notice icon={UserRound} title={`${item.owner.name} 님이 확인 중`} duration={duration} onClose={onClose}><Product item={item} /></Notice>
}

/** 처리 창을 닫아도 내가 맡은 건은 끝날 때까지 남는다. */
export function RecheckMineNotice({ items, busy, onOpen }: { items: Recheck[]; busy?: boolean; onOpen: (item: Recheck) => void }) {
  const [first, ...rest] = mine(items)
  if (!first) return null
  return <Notice icon={Clock3} title={first.owner?.from ? `${first.owner.from} 님이 넘긴 주문재확인` : `내가 확인 중 ${rest.length + 1}건`}
    actions={<Button variant="outline" disabled={busy} onClick={() => onOpen(first)}>{first.owner?.from ? "처리하기" : "이어서 확인"}</Button>}>
    <Product item={first} />
  </Notice>
}

/** 클레임 목록 안의 한 줄. 누가 맡았는지, 왜 남았는지 보인다. */
export function RecheckRow({ item, onPick }: { item: Recheck; onPick: () => void }) {
  const state = item.later ?? (item.owner ? item.owner.mine ? "내가 확인 중" : `${item.owner.name} 님이 확인 중` : "담당 없음")
  return <ListButton className="w-full" onClick={onPick}>
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-2">
        <span className="truncate font-medium">{item.product}</span>
        {returned(item) && <span className="shrink-0 text-label font-semibold text-warning-fg">다시 돌아옴</span>}
      </span>
      <span className="flex items-center gap-2 type-help">
        <StatusBadge tone={item.owner || item.later ? null : "warning"}>{state}</StatusBadge>
        <span className="truncate">{item.shop}</span>
      </span>
    </span>
    <span className="shrink-0 type-help tabular-nums">{daysLabel(item.days)}</span>
  </ListButton>
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return <section aria-label={title} className="flex flex-col gap-2">
    <h3 className="type-section"><span className="mr-2 text-muted-foreground tabular-nums">{number}</span>{title}</h3>
    {children}
  </section>
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-1"><dt className="type-help">{label}</dt><dd className="min-w-0 break-words">{children}</dd></div>
}

/** 값이 없는 항목은 자리를 만들지 않는다. */
const Fact = ({ label, value, copy }: { label: string; value?: string; copy?: boolean }) => !value ? null
  : <Info label={label}>{copy ? <span className="inline-flex max-w-full items-center gap-1 tabular-nums"><span className="min-w-0 break-all">{value}</span><CopyButton text={value} /></span> : value}</Info>

function Facts({ title, children }: { title: string; children: ReactNode }) {
  return <section aria-label={title} className="flex flex-col gap-3">
    <h3 className="type-section">{title}</h3>
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-1">{children}</dl>
  </section>
}

const person = (p?: { name: string; phone: string }) => [p?.name, p?.phone].filter(Boolean).join(" · ")

/** 읽기만 하는 정보. 조작하는 오른쪽 흰 면과 회색 면으로 나눈다. */
function OrderInfo({ item, status }: { item: Recheck; status: string }) {
  const { order } = item
  const orderer = person(order?.orderer), receiver = person(order?.receiver)
  const same = !!orderer && orderer === receiver
  return <SupportPanel layout="info" aria-label="주문 정보" className="flex shrink-0 flex-col gap-group sm:w-64 sm:overflow-y-auto">
    <div className="flex flex-col gap-1">
      <strong className="type-section break-keep">{item.product}</strong>
      {order?.option && <span className="break-words">{order.option}</span>}
      {order && <span className="tabular-nums">{[order.count && order.count + "개", order.price].filter(Boolean).join(" · ")}</span>}
    </div>
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-1">
      <Info label="플토 상태"><StatusBadge {...orderStatusValue(status)} /></Info>
      <Info label="쇼핑몰 계정">{item.shop} · {item.account}</Info>
      <Info label="주문번호"><span className="inline-flex items-center gap-1 tabular-nums">{item.number}<CopyButton text={item.number} /></span></Info>
      {status === "주문재확인" && <Info label="주문재확인이 된 지">{daysLabel(item.days)}</Info>}
      <Fact label="주문수집일" value={order?.collected} />
    </dl>
    {returned(item) && <Alert variant="warning" aria-label="이전 변경 기록">
      <AlertTitle>다시 돌아온 주문</AlertTitle>
      <AlertDescription><ul className="flex flex-col gap-2">{item.changes.map((c, i) => <li key={i}>
        <span className="block type-help">{c.day} · {c.by}</span>{c.from} → {c.to}</li>)}</ul></AlertDescription>
    </Alert>}
    {order && <>
      {!item.noShip && <Facts title="배송">
        <Info label="출고일">{order.shipped || "출고 전"}</Info>
        <Fact label="택배사" value={order.carrier} />
        <Fact label="운송장 번호" value={order.invoice} copy />
        <Fact label="반송장 번호" value={order.returnInvoice} copy />
      </Facts>}
      {(orderer || receiver || order.address) && <Facts title="주문자와 수령자">
        <Fact label={same ? "주문자·수령자" : "주문자"} value={orderer} />
        {!same && <Fact label="수령자" value={receiver} />}
        <Fact label="주소" value={order.address} />
        <Fact label="배송메시지" value={order.message} />
      </Facts>}
    </>}
  </SupportPanel>
}

export type RecheckView = "check" | "confirm" | "applying" | "done" | "later" | "hand"

export function RecheckDialog({ item, staff, seller, apply, onSeller, onRepeat, onLater, onHand, onClose, start }: {
  item: Recheck
  /** 담당을 넘길 수 있는 직원 */
  staff: string[]
  /** 판매자센터 계정을 찾았는지 */
  seller: boolean
  /** 플토 상태를 바꾸고 다시 조회한다. 바뀐 것을 확인하지 못하면 보일 글을 담은 Error를 던진다. */
  apply: (status: string) => Promise<void>
  /** 판매자센터를 열었는지 돌려준다 */
  onSeller: () => boolean
  /** 저장하지 못하면 보일 글을 담은 Error를 던진다. 저장하면 부르는 쪽이 창을 닫는다. */
  onRepeat: (status: string) => Promise<void>
  onLater: (reason: string) => Promise<void>
  onHand: (name: string) => Promise<void>
  onClose: () => void
  /** 미리보기에서 처음 보일 단계 */
  start?: { view?: RecheckView; seen?: boolean; status?: string; error?: string }
}) {
  const [view, setView] = useState<RecheckView>(start?.view ?? "check")
  const [seen, setSeen] = useState(start?.seen ?? false)
  const [status, setStatus] = useState(start?.status ?? "")
  const [error, setError] = useState(start?.error ?? "")
  const [reason, setReason] = useState("")
  const [name, setName] = useState("")
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState("")
  const effect = statusEffect(item, status)
  const repeat = isRepeat(item, status)
  const busy = view === "applying"

  async function submit() {
    setError("")
    setView("applying")
    try {
      await apply(status)
      setView("done")
    } catch (e) {
      setError(e instanceof Error ? e.message : "플토 상태를 확인하지 못했습니다. 다시 시도하세요.")
      setView("check")
    }
  }

  async function save(work: () => Promise<void>) {
    setFailure("")
    setSaving(true)
    try { await work() } catch (e) {
      setFailure(e instanceof Error ? e.message : "메모 서버에 저장하지 못했습니다. 다시 시도하세요.")
      setSaving(false)
    }
  }

  const back = <Button variant="outline" disabled={saving} onClick={() => { setFailure(""); setView("check") }}>돌아가기</Button>
  return <WorkDialog title="주문재확인 처리" onClose={onClose} disabled={busy || saving} size="task"
    side={<OrderInfo item={item} status={view === "done" ? status : "주문재확인"} />}>
    <DialogBody sections>
      {view === "check" && <>
        <Step number={1} title="쇼핑몰에서 실제 상태를 확인하세요">
          {seller
            ? <div className="flex flex-wrap gap-2">
              <Button variant={seen ? "outline" : "default"} onClick={() => { if (onSeller()) setSeen(true) }}>판매자센터 열기<ExternalLink /></Button>
              {!seen && <Button variant="ghost" onClick={() => setSeen(true)}>이미 확인했습니다</Button>}
            </div>
            : <div className="flex flex-col items-start gap-3">
              <Alert><AlertTitle>연결된 판매자센터 계정을 찾지 못했습니다</AlertTitle>
                <AlertDescription>상단 판매자센터에서 계정을 골라 확인하세요.</AlertDescription></Alert>
              {!seen && <Button onClick={() => setSeen(true)}>쇼핑몰에서 확인했습니다</Button>}
            </div>}
        </Step>
        <Step number={2} title="쇼핑몰에서 본 상태를 고르세요">
          {seen
            ? <RadioGroup aria-label="쇼핑몰에서 본 상태" className="-mx-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {statusChoices(item).map(([group, list]) => <div key={group} role="group" aria-label={group}>
                <p className="px-2 py-1 type-help">{group}</p>
                {list.map(s => <RadioItem key={s} checked={status === s} onSelect={() => { setStatus(s); setError("") }}>{s}</RadioItem>)}
              </div>)}
            </RadioGroup>
            : <p className="text-muted-foreground">쇼핑몰을 확인하면 고를 수 있습니다.</p>}
          {seen && <p className="type-help">부분취소처럼 맞는 상태가 없으면 「나중에」를 눌러 사유를 남기세요.</p>}
        </Step>
      </>}

      {view === "confirm" && <div className="flex flex-col gap-3">
        <p className="text-body">이 주문을 <b className="font-semibold">{status}</b> 상태로 바꿀까요?</p>
        <p className="flex items-center gap-3"><StatusBadge {...orderStatusValue("주문재확인")} /><span aria-hidden className="text-muted-foreground">→</span><StatusBadge {...orderStatusValue(status)} /></p>
        <p className="text-muted-foreground">쇼핑몰에서 본 상태와 같은지 한 번 더 확인하세요. 바꾼 사람과 시간이 기록됩니다.</p>
      </div>}

      {busy && <p role="status" className="flex items-center gap-2 text-body"><Loader2 aria-hidden className="size-4 motion-safe:animate-spin" />{status} 상태로 바꾸고 플토에서 다시 확인하는 중입니다.</p>}

      {view === "done" && <Alert variant="success"><AlertTitle>플토에서 {status} 상태를 확인했습니다</AlertTitle>
        <AlertDescription>동기화 뒤 다시 주문재확인이 되면 이전 기록과 함께 알립니다.</AlertDescription></Alert>}

      {view === "later" && <div className="flex flex-col gap-2">
        <p id="recheck-later" className="type-section">지금 처리할 수 없는 이유</p>
        <RadioGroup aria-labelledby="recheck-later" className="-mx-2">
          {LATER_REASONS.map(r => <RadioItem key={r} checked={reason === r} onSelect={() => setReason(r)}>{r}</RadioItem>)}
        </RadioGroup>
        <p className="type-help">클레임 목록에 사유와 함께 남고, 내일 다시 알립니다.</p>
      </div>}

      {view === "hand" && <div className="flex flex-col gap-2">
        <p className="type-section">담당을 넘길 직원</p>
        <SimpleSelect aria-label="담당을 넘길 직원" className="w-60" value={name} onChange={setName}
          options={[{ label: "직원 선택", value: "" }, ...staff.map(s => ({ label: s, value: s }))]} />
        <p className="type-help">받는 직원에게 알리고, 넘긴 기록을 남깁니다.</p>
      </div>}
    </DialogBody>

    {/* 누르기 전에 읽어야 하는 안내는 본문과 함께 밀려나지 않게 버튼 바로 위에 둔다. */}
    {!busy && <DialogFooter panels notice={<>
      {view === "check" && repeat && <Alert variant="warning"><AlertTitle>지난번에 바꾼 상태와 같습니다</AlertTitle>
        <AlertDescription>다시 바꿔도 동기화 뒤 되돌아올 수 있습니다. 반복 건으로 남기고 플토에 문의하세요.</AlertDescription></Alert>}
      {view === "confirm" && effect && <Alert variant="warning"><AlertTitle>{effect}</AlertTitle></Alert>}
      {failure && <Alert variant="destructive"><AlertTitle>저장하지 못했습니다</AlertTitle><AlertDescription>{failure}</AlertDescription></Alert>}
      {view === "check" && error && <Alert variant="destructive"><AlertTitle>상태가 바뀐 것을 확인하지 못했습니다</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
    </>}>
        {view === "check" && <>
          <div className="mr-auto flex gap-2">
            <Button variant="outline" onClick={() => setView("later")}>나중에</Button>
            <Button variant="outline" onClick={() => setView("hand")}>담당 넘기기</Button>
          </div>
          {repeat && <Button variant="outline" onClick={() => setView("confirm")}>그래도 바꾸기</Button>}
          {repeat ? <Button disabled={saving} onClick={() => void save(() => onRepeat(status))}>반복 건으로 남기기</Button>
            : <Button disabled={!seen || !status} onClick={() => setView("confirm")}>플토에 반영</Button>}
        </>}
        {view === "confirm" && <>{back}<Button {...confirmFocus} onClick={() => void submit()}>{status} 상태로 변경</Button></>}
        {view === "later" && <>{back}<Button disabled={!reason || saving} onClick={() => void save(() => onLater(reason))}>나중에 처리</Button></>}
        {view === "hand" && <>{back}<Button disabled={!name || saving} onClick={() => void save(() => onHand(name))}>담당 넘기기</Button></>}
        {view === "done" && <Button {...confirmFocus} onClick={onClose}>닫기</Button>}
    </DialogFooter>}
  </WorkDialog>
}
