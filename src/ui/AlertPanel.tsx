/*
 * 클레임과 메모를 모은 「알림」 버튼과 패널의 공통 모양(2026-12-31 사용자 요청). 상태는 alert-state가 맡는다.
 * 두 탭 모두 위쪽에 고정 영역을 두고 같은 줄 모양을 쓴다. 붉은 면은 출고 전 취소요청(ClaimPanel)에만 쓴다.
 */
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react"
import { Bell, ChevronDown, ChevronUp, RefreshCw, TriangleAlert, WifiOff, X } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Callout } from "@/components/ui/callout"
import { ListButton } from "@/components/ui/list-button"
import { cn } from "@/lib/utils"
import { closeAlerts, openAlerts, shownTab, useAlerts } from "./alert-state"
import { MemoHeader, MemoSheet } from "./MemoSheet"
import { PanelTabs } from "./PanelHeader"
import { NewsDot, WorkButton, WorkCount, workLabel } from "./WorkCount"

const ClaimMark = () => <TriangleAlert role="img" aria-label="클레임 조회 실패" className="size-4 text-warning-fg" />
const MemoMark = () => <WifiOff role="img" aria-label="메모 서버 연결 문제" className="size-4 text-warning-fg" />

/** 업무 탭 줄 오른쪽 끝의 버튼. 숫자는 두 탭의 합이고, 멈춰야 할 주문이 있을 때만 빨강이다. */
export function AlertButton() {
  const { open, claim, memo } = useAlerts()
  if (!claim && !memo) return null
  const work = { count: (claim?.count ?? 0) + (memo?.count ?? 0), urgent: !!claim?.urgent, fresh: !open && (!!claim?.fresh || !!memo?.fresh) }
  return <div className="relative flex h-full items-center">
    <WorkButton label="알림" icon={<Bell className="size-4" />} {...work} aria-expanded={open}
      aria-label={workLabel("알림", work) + (claim?.failed ? ", 클레임 조회 실패" : "") + (memo?.alert ? ", 메모 서버 연결 문제" : "")}
      onClick={() => open ? closeAlerts() : openAlerts()}>
      {claim?.failed && <ClaimMark />}{memo?.alert && <MemoMark />}
    </WorkButton>
    {!!memo?.tagged && !open && <Callout onClick={() => openAlerts("memo")} onClose={memo.dismiss}>
      {memo.tagged > 1 ? `확인할 메모 ${memo.tagged}건이 있습니다` : "확인할 메모가 있습니다"}</Callout>}
  </div>
}

export function AlertSheet(props: ComponentProps<"aside">) {
  const { switched } = useAlerts()
  const [still] = useState(switched)
  const ref = useRef<HTMLElement>(null)
  // 탭마다 패널을 따로 그리므로, 탭을 바꾸면 새로 그린 패널의 같은 탭으로 포커스를 옮긴다.
  useEffect(() => { if (still) ref.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus() }, [still])
  return <MemoSheet {...props} ref={ref} still={still} onKeyDown={e => {
    e.stopPropagation()
    if (e.key === "Escape") closeAlerts()
  }} />
}

export function AlertClose() {
  return <Button variant="ghost" size="icon-sm" aria-label="닫기" onClick={closeAlerts}><X /></Button>
}

/** 탭 숫자는 고정 영역의 건수이고, 점은 보고 있지 않은 탭의 새 소식이다. */
export function AlertHeader({ onRefresh }: { onRefresh?: () => void }) {
  const state = useAlerts()
  const { claim, memo } = state, tab = shownTab(state)
  return <>
    <MemoHeader>
      <strong className="type-section flex-1">{claim && memo ? "알림" : claim ? "클레임" : "메모"}</strong>
      {onRefresh && <Button variant="ghost" size="icon-sm" aria-label="새로고침" title="새로고침" onClick={onRefresh}><RefreshCw /></Button>}
      <AlertClose />
    </MemoHeader>
    {claim && memo && <div className="flex h-9 shrink-0 px-4">
      <PanelTabs title="알림" value={tab} onChange={openAlerts} tabs={[
        { id: "claim", label: "클레임", indicator: <><WorkCount count={claim.count} urgent={claim.urgent} />{tab !== "claim" && claim.fresh && <NewsDot />}{claim.failed && <ClaimMark />}</> },
        { id: "memo", label: "메모", indicator: <><WorkCount count={memo.count} urgent={false} />{tab !== "memo" && memo.fresh && <NewsDot />}{memo.alert && <MemoMark />}</> },
      ]} />
    </div>}
  </>
}

/** 목록을 스크롤해도 남는 위쪽 자리. 많이 펼쳐도 목록이 보이게 절반을 조금 넘는 데서 멈춘다. */
export function AlertTop({ children }: { children: ReactNode }) {
  return <div className="flex max-h-[60%] shrink-0 flex-col gap-2 overflow-y-auto overscroll-contain px-2 pt-2 pb-1 empty:hidden">{children}</div>
}
export function AlertList({ children }: { children: ReactNode }) {
  return <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-2 py-3">{children}</div>
}

/** 클레임과 메모가 같은 줄을 쓴다: 아이콘, 무엇, 시각, 내용, 누구·어디. quiet는 조회할 때 볼 것과 끝난 것이다. */
export function AlertRow({ icon, title, detail, right, text, meta, fresh, quiet, onClick }: {
  icon: ReactNode; title: string; detail?: string; right?: ReactNode; text?: ReactNode; meta: ReactNode
  fresh?: boolean; quiet?: boolean; onClick: () => void
}) {
  return <ListButton className="w-full items-start gap-2 whitespace-normal hover:bg-row-hover" onClick={onClick}>
    <span className="flex h-5 shrink-0 items-center">{icon}</span>
    <span className="min-w-0 flex-1 space-y-1">
      <span className="flex h-5 items-center gap-2">
        <strong className={cn("truncate", quiet ? "font-normal" : "font-semibold")} title={title}>{title}</strong>
        {detail && <span className="min-w-0 flex-1 truncate text-table text-muted-foreground" title={detail}>{detail}</span>}
        {fresh && <NewsDot label="새로 들어옴" />}
        <span className="ml-auto shrink-0 text-label text-muted-foreground tabular-nums">{right}</span>
      </span>
      {text && <span className={cn("text-table break-words", quiet ? "line-clamp-1 text-muted-foreground" : "line-clamp-2")}>{text}</span>}
      <span className="flex items-center gap-2 type-help">{meta}</span>
    </span>
  </ListButton>
}

export function AlertGroup({ title, note, count, children }: { title: string; note?: string; count: number; children: ReactNode }) {
  if (!count) return null
  return <section aria-label={title}>
    <p className="flex items-baseline gap-2 px-2 pb-1 text-label font-medium">{title}
      <span className="text-muted-foreground tabular-nums">{count}</span>
      {note && <span className="ml-auto text-caption font-normal text-muted-foreground">{note}</span>}</p>
    {children}
  </section>
}

/** 접어 두고 건수만 보인다. forced면 찾은 결과가 가려지지 않게 펼친다. */
export function AlertLater({ title, count, forced, children }: { title: string; count: number; forced?: boolean; children: ReactNode }) {
  const [on, show] = useState(false), open = on || !!forced
  if (!count) return null
  return <section aria-label={title}>
    <ListButton className="w-full text-label text-muted-foreground" aria-expanded={open} disabled={forced} onClick={() => show(!on)}>
      {title} <span className="tabular-nums">{count}</span><span className="ml-auto">{open ? <ChevronUp /> : <ChevronDown />}</span></ListButton>
    {open && children}
  </section>
}

/** 고정한 줄. 왜 고정됐는지를 이름 앞에 두고, 끝내는 버튼은 둘째 줄 오른쪽에 둔다. */
export function PinRow({ icon, why, title, detail, right, text, fresh, help, action, onClick }: {
  icon: ReactNode; why: string; title: string; detail?: string; right?: string; text: ReactNode; fresh?: boolean
  /** 언제까지 고정되는지 */
  help?: string; action?: ReactNode; onClick: () => void
}) {
  return <div className="relative rounded-md hover:bg-field-hover">
    <ListButton className="block w-full space-y-1 whitespace-normal hover:bg-transparent" title={help} onClick={onClick}>
      <span className="flex h-5 items-center gap-2">
        {icon}<span className="shrink-0 text-label font-semibold">{why}</span>
        <strong className={cn("truncate font-semibold", detail && "max-w-[45%] shrink-0")}>{title}</strong>
        {fresh && <NewsDot label="새로 들어옴" />}
        {detail && <span className="min-w-0 flex-1 truncate type-help">{detail}</span>}
        {right && <span className="ml-auto shrink-0 text-label tabular-nums">{right}</span>}
      </span>
      <span className={cn("block h-6 truncate pl-6 text-table leading-6 text-muted-foreground", action && "pr-24")}>{text}</span>
    </ListButton>
    {action && <div className="absolute right-2 bottom-2">{action}</div>}
  </div>
}

const PIN_ROWS = 3
/** 두 탭에서 같은 자리(탭 바로 아래)에 둔다. 많으면 셋만 보이고 펼친다. */
export function Pins({ children }: { children: ReactNode[] }) {
  const [all, show] = useState(false)
  const more = children.length - PIN_ROWS
  if (!children.length) return null
  return <section aria-label={`고정 ${children.length}건`} className="face-panel shrink-0 rounded-lg bg-background p-1">
    <p className="flex items-baseline gap-2 px-2 py-1 text-label font-semibold">고정 <span className="text-muted-foreground tabular-nums">{children.length}</span></p>
    {all ? children : children.slice(0, PIN_ROWS)}
    {more > 0 && <ListButton className="w-full justify-center text-label text-muted-foreground hover:bg-field-hover" aria-expanded={all} onClick={() => show(!all)}>
      {all ? "접기" : `${more}건 더 보기`}{all ? <ChevronUp /> : <ChevronDown />}</ListButton>}
  </section>
}
