/*
 * 「알림」의 클레임 탭과 새 클레임 알림. 값만 받아 그린다. 조회와 이동은 shell/ClaimCenter가 맡는다.
 */
import { ChevronRight, OctagonAlert, PackageX } from "@/components/icons"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { ListButton } from "@/components/ui/list-button"
import { LoadFailed } from "@/components/ui/load-failed"
import { Loading } from "@/components/ui/loading"
import { Notice } from "@/components/ui/notice"
import { Switch } from "@/components/ui/switch"
import { orderStatusValue } from "@/bridge/order-status"
import { claimCounts, daysLabel, groupClaims, isFresh, LATE_DAYS, type Claim, type SeenClaims } from "@/lib/claims"
import type { Recheck } from "@/lib/recheck"
import { cn } from "@/lib/utils"
import { AlertGroup, AlertHeader, AlertLater, AlertList, AlertRow, AlertSheet, AlertTop, PinRow, Pins } from "./AlertPanel"
import { MemoFooter } from "./MemoSheet"
import { RecheckRow } from "./Recheck"
import { StatusBadge } from "./StatusBadge"

/** 새 클레임 알림이 떠 있는 시간 */
export const NOTICE_MS = 8000

/** 붉은 면과 채운 버튼은 여기에만 쓴다. 여러 건이면 줄마다 고른다. */
function StopCard({ claims, onPick }: { claims: Claim[]; onPick: (claim: Claim) => void }) {
  const [first] = claims
  if (!first) return null
  const one = claims.length === 1
  const where = (c: Claim) => [c.status, c.shop, daysLabel(c.days)].filter(Boolean).join(" · ")
  return <section aria-label="지금 멈출 주문" className="shrink-0 space-y-3 rounded-lg bg-danger-bg p-4">
    <div className="flex gap-2">
      <OctagonAlert aria-hidden className="size-5 shrink-0 text-danger-fg" />
      <div className="min-w-0 flex-1 space-y-1">
        <strong className="type-section block">출고하지 말고 먼저 확인하세요{!one && <span className="ml-2 tabular-nums">{claims.length}</span>}</strong>
        {one && <><span className="line-clamp-2">{first.product}</span><span className="block text-table">{where(first)}</span></>}
      </div>
    </div>
    {one ? <Button className="w-full" onClick={() => onPick(first)}>취소요청 확인</Button> : <div className="-mx-2 -mb-2">
      {claims.map(c => <ListButton key={c.id} className="w-full whitespace-normal hover:bg-danger-bg-hover focus-visible:bg-danger-bg-hover" onClick={() => onPick(c)}>
        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.product}</span><span className="block truncate text-table">{where(c)}</span></span>
        <ChevronRight className="size-4 shrink-0" />
      </ListButton>)}
    </div>}
  </section>
}

export function ClaimPanel({ claims, seen, failed, onRefresh, onPick, onScreen, alerts, onAlerts, rechecks, onRecheck }: {
  /** 첫 조회 전이면 null */
  claims: Claim[] | null
  /** 이 탭을 볼 때 새로 들어온 건. 패널을 닫을 때까지 점을 남긴다 */
  seen: SeenClaims | null
  failed: boolean
  onRefresh?: () => void
  onPick: (claim: Claim) => void
  onScreen: () => void
  alerts: boolean
  onAlerts: (on: boolean) => void
  /** 넘기면 주문재확인을 누를 때 바로 처리 창을 연다. 메모 서버가 이전 버전이면 넘기지 않는다. */
  rechecks?: Recheck[]
  onRecheck?: (item: Recheck) => void
}) {
  const { stop, pinned, open, recheck, waiting } = groupClaims(claims ?? [])
  const row = (c: Claim, quiet?: boolean) => <AlertRow key={c.id} quiet={quiet} icon={<PackageX className="size-4 text-muted-foreground" />}
    title={c.product} right={<span className={cn(c.kind !== "재확인" && c.days >= LATE_DAYS && "font-semibold text-foreground")}>{daysLabel(c.days)}</span>}
    fresh={isFresh(c, seen)} onClick={() => onPick(c)}
    meta={<><StatusBadge {...orderStatusValue(c.status)} /><span className="truncate">{c.shop}</span></>} />
  return <AlertSheet aria-label="알림 · 클레임" data-whui-area="클레임">
    <AlertHeader onRefresh={onRefresh} />
    <AlertTop>
      {failed && claims && <Alert variant="warning"><AlertDescription>최근 상태를 확인하지 못해 이전 목록을 보여 줍니다.</AlertDescription></Alert>}
      {stop.length > 0 && <StopCard claims={stop} onPick={onPick} />}
      {pinned.length > 0 && <Pins>{pinned.map(c => <PinRow key={c.id} icon={<PackageX aria-hidden className="size-4 shrink-0" />}
        why={/지연|보류/.test(c.status) ? c.status.slice(-2) : `${LATE_DAYS}일 이상`} title={c.product} right={daysLabel(c.days)}
        text={[c.status, c.shop].filter(Boolean).join(" · ")} fresh={isFresh(c, seen)} onClick={() => onPick(c)} />)}</Pins>}
    </AlertTop>
    <AlertList>
      {!claims && (failed ? <LoadFailed className="px-2 py-3" reload={onRefresh}>클레임을 불러오지 못했습니다. 잠시 뒤 다시 확인합니다.</LoadFailed> : <Loading className="py-3">클레임을 불러오는 중…</Loading>)}
      {claims && !claims.length && !rechecks?.length && <EmptyMessage>처리할 클레임이 없습니다.</EmptyMessage>}
      <AlertGroup title="처리할 클레임" count={open.length}>{open.map(c => row(c))}</AlertGroup>
      <AlertGroup title="주문재확인" note="쇼핑몰 상태 확인 필요" count={(rechecks ?? recheck).length}>
        {rechecks ? rechecks.map(r => <RecheckRow key={r.id} item={r} onPick={() => onRecheck?.(r)} />) : recheck.map(c => row(c))}
      </AlertGroup>
      <AlertLater title="회수를 기다리는 중" count={waiting.length}>{waiting.map(c => row(c, true))}</AlertLater>
    </AlertList>
    <MemoFooter><div className="flex h-8 items-center justify-between">
      <label className="flex cursor-pointer items-center gap-2 text-label">
        <Switch checked={alerts} onCheckedChange={onAlerts} aria-label="새 클레임이 들어오면 알림" />새 클레임 알림
      </label>
      <Button variant="outline" size="sm" onClick={onScreen}>클레임주문 관리</Button>
    </div></MemoFooter>
  </AlertSheet>
}

/** 새 클레임은 한 번만, 여러 건이면 하나로 묶어 알린다. */
export function ClaimNotice({ claims, onOpen, onClose, duration = NOTICE_MS }: {
  claims: Claim[]
  onOpen: () => void
  onClose: () => void
  /** 미리보기에서만 0으로 두어 계속 보인다 */
  duration?: number
}) {
  const [first] = claims
  if (!first) return null
  const one = claims.length === 1
  return <Notice icon={PackageX} tone={claims.some(c => c.urgent) ? "danger" : "warning"} duration={duration} onClose={onClose} closeLabel="클레임 알림 닫기"
    title={one ? `새 ${first.status} 1건` : `새 클레임 ${claims.length}건`}
    actions={<Button size="sm" onClick={onOpen}>목록 보기</Button>}>
    {one ? <><span className="line-clamp-2 text-foreground">{first.product}</span>{first.shop}</>
      : claimCounts(claims).map(c => `${c.kind} ${c.count}건`).join(" · ")}
  </Notice>
}
