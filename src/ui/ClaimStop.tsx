/*
 * 출고 전 취소요청을 지금 다루는 주문 위에 보인다. 표를 다시 조회하지 않아도 줄에 나타난다.
 * 목록은 shell/ClaimCenter가 3분마다 넣고, 주문 표와 주문 상세는 읽기만 한다.
 */
import { useSyncExternalStore } from "react"
import { OctagonAlert } from "@/components/icons"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Notice } from "@/components/ui/notice"
import type { Claim, StopMark } from "@/lib/claims"
import { cn } from "@/lib/utils"
import { toneBadge } from "./tone"

const NONE: Claim[] = []
let stops = NONE
const listeners = new Set<() => void>()

export function setClaimStops(next: Claim[]) {
  const key = (list: Claim[]) => list.map(c => c.id + ":" + c.bundle).join()
  // 3분마다 같은 목록이 새로 온다. 바뀌지 않았으면 표를 다시 그리지 않는다.
  if (key(next) === key(stops)) return
  stops = next.length ? next : NONE
  listeners.forEach(l => l())
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export const useClaimStops = () => useSyncExternalStore(subscribe, () => stops)

const TEXT = {
  self: ["취소요청", "취소요청이 들어온 주문입니다", "출고하지 말고 클레임주문 관리에서 먼저 처리해 주세요."],
  mate: ["묶음 취소", "같은 묶음에 취소요청이 있습니다", "함께 포장하기 전에 취소할 상품을 빼 주세요."],
} as const

/** 주문상태 칸. 조회한 뒤 들어온 취소요청이므로 표에 남은 이전 상태 대신 보이고, 이전 상태는 올려서 본다. */
export function StopBadge({ mark, status }: { mark: StopMark; status: string }) {
  const [label, title] = TEXT[mark]
  return <Badge className={cn("align-middle", toneBadge.danger)} title={`${title}\n조회할 때 상태: ${status}`}>{label}</Badge>
}

export function StopAlert({ mark }: { mark: StopMark }) {
  const [, title, body] = TEXT[mark]
  return <Alert variant="destructive" icon={<OctagonAlert aria-hidden />}><AlertTitle>{title}</AlertTitle><AlertDescription>{body}</AlertDescription></Alert>
}

/** 물건이 나가기 전에 멈춰야 하므로 확인할 때까지 남는다. */
export function StopNotice({ claims, onOpen, onConfirm }: { claims: Claim[]; onOpen: () => void; onConfirm: () => void }) {
  const [first] = claims
  if (!first) return null
  return <Notice icon={OctagonAlert} tone="danger" onClose={onConfirm} closeLabel="확인하고 닫기"
    title={`출고 전 취소요청 ${claims.length}건`}
    actions={<><Button onClick={onOpen}>목록 보기</Button><Button variant="outline" onClick={onConfirm}>확인했습니다</Button></>}>
    <span className="line-clamp-2 text-foreground">{first.product}{claims.length > 1 && ` 외 ${claims.length - 1}건`}</span>
    출고하지 말고 먼저 확인해 주세요.
  </Notice>
}
