/*
 * 업무 탭 줄의 「클레임」 버튼과 목록, 새 클레임 알림. 어느 화면에서 일하든 같은 자리에 있다.
 * 값만 받아 그린다. 조회와 이동은 shell/ClaimCenter가 맡는다.
 */
import { PackageX, TriangleAlert } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { ListButton } from "@/components/ui/list-button"
import { Notice } from "@/components/ui/notice"
import { Popover, PopoverContent, PopoverFooter, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { claimCounts, daysLabel, groupClaims, isFresh, LATE_DAYS, type Claim, type SeenClaims } from "@/lib/claims"
import type { Recheck } from "@/lib/recheck"
import { cn } from "@/lib/utils"
import { RecheckRow } from "./Recheck"
import { StatusBadge } from "./StatusBadge"
import { FreshMark, WorkCount, workLabel } from "./WorkCount"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { LoadFailed } from "@/components/ui/load-failed"
import { Loading } from "@/components/ui/loading"

/** 새 클레임 알림이 떠 있는 시간 */
export const NOTICE_MS = 8000

export function ClaimMenu({ claims, seen, fresh, failed, open, onOpenChange, onPick, onScreen, alerts, onAlerts, rechecks, onRecheck }: {
  /** 첫 조회 전이면 null */
  claims: Claim[] | null
  /** 목록을 여는 순간의 「새」 표시. 열려 있는 동안 남겨 둔다 */
  seen: SeenClaims | null
  /** 아직 열어 보지 않은 새 클레임 수 */
  fresh: number
  failed: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (claim: Claim) => void
  onScreen: () => void
  alerts: boolean
  onAlerts: (on: boolean) => void
  /** 넘기면 주문재확인을 따로 세고 담당자를 보인다. 메모 서버가 이전 버전이면 넘기지 않는다. */
  rechecks?: Recheck[]
  onRecheck?: (item: Recheck) => void
}) {
  const { urgent, open: rest, recheck } = groupClaims(claims ?? [])
  const count = urgent.length + rest.length
  const work = { count, urgent: urgent.length > 0, fresh: fresh > 0 }
  const sections: [string, string | null, Claim[]][] = [
    ["먼저 확인", `출고 전 취소, 지연·보류, ${LATE_DAYS}일 이상`, urgent],
    ["처리할 클레임", null, rest],
    ["주문재확인", "건수에 넣지 않음", rechecks ? [] : recheck],
  ]
  return <Popover open={open} onOpenChange={onOpenChange}>
    <PopoverTrigger asChild>
      <Button variant="ghost" size="sm" aria-label={(claims ? workLabel("클레임", work) : "클레임") + (rechecks?.length ? `, 주문재확인 ${rechecks.length}건` : "") + (failed ? ", 조회 실패" : "")}
        className="h-full rounded-none px-4 text-inherit hover:bg-field-hover hover:text-foreground focus-visible:ring-inset aria-expanded:bg-background aria-expanded:text-foreground has-[>svg]:px-4">
        <PackageX className="size-4" />클레임
        <WorkCount {...work} />
        {!!rechecks?.length && <span aria-hidden className="text-label">재확인 <b className="font-semibold text-foreground tabular-nums">{rechecks.length}</b></span>}
        {failed && <TriangleAlert className="size-4 text-warning-fg" />}
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" sideOffset={0} aria-label="처리할 클레임" className="flex max-h-[min(640px,calc(100vh-56px))] w-[360px] flex-col p-0 text-table">
      <p className="panel-heading shrink-0 px-4 pt-4 pb-2">처리할 클레임 <span className="tabular-nums">{claims && (count || !rechecks?.length) ? count : ""}</span></p>
      {failed && claims && <div className="shrink-0 px-4 pb-2"><Alert variant="warning"><AlertTitle>최근 상태를 확인하지 못했습니다</AlertTitle><AlertDescription>이전 목록을 보여 줍니다.</AlertDescription></Alert></div>}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2 pb-3">
        {!claims && (failed ? <LoadFailed className="px-2 py-3">클레임을 불러오지 못했습니다. 잠시 뒤 다시 확인합니다.</LoadFailed> : <Loading className="py-3">클레임을 불러오는 중…</Loading>)}
        {claims && !count && !rechecks?.length && <EmptyMessage>처리할 클레임이 없습니다.</EmptyMessage>}
        {!!rechecks?.length && <section aria-label="주문재확인 처리">
          <p className="flex items-baseline gap-2 px-2 py-1 text-label font-medium">주문재확인 <span className="text-muted-foreground tabular-nums">{rechecks.length}</span>
            <span className="ml-auto text-caption font-normal text-muted-foreground">쇼핑몰 상태 확인 필요</span></p>
          {rechecks.map(r => <RecheckRow key={r.id} item={r} onPick={() => onRecheck?.(r)} />)}
        </section>}
        {sections.map(([name, note, list]) => list.length > 0 && <section key={name} aria-label={name}>
          <p className="flex items-baseline gap-2 px-2 py-1 text-label font-medium">
            {name} <span className="text-muted-foreground tabular-nums">{list.length}</span>
            {note && <span className="ml-auto text-caption font-normal text-muted-foreground">{note}</span>}
          </p>
          {list.map(c => <ListButton key={c.id} className="w-full" onClick={() => onPick(c)}>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-medium">{c.product}</span>
                {isFresh(c, seen) && <FreshMark urgent={c.urgent} />}
              </span>
              <span className="flex items-center gap-2 text-label text-muted-foreground">
                <StatusBadge tone={c.urgent ? "danger" : c.kind === "재확인" ? null : "warning"}>{c.status}</StatusBadge>
                <span className="truncate">{c.shop}</span>
              </span>
            </span>
            <span className={cn("shrink-0 text-label tabular-nums", c.urgent && c.days >= LATE_DAYS ? "font-semibold text-danger-fg" : "text-muted-foreground")}>{daysLabel(c.days)}</span>
          </ListButton>)}
        </section>)}
      </div>
      <PopoverFooter className="justify-between pl-4">
        <label className="flex cursor-pointer items-center gap-2 text-label">
          <Switch checked={alerts} onCheckedChange={onAlerts} aria-label="새 클레임이 들어오면 알림" />새 클레임 알림
        </label>
        <Button variant="outline" size="sm" onClick={onScreen}>클레임주문 관리</Button>
      </PopoverFooter>
    </PopoverContent>
  </Popover>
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
