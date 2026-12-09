/*
 * 표에서 고친 주문 정보 저장: 저장 직전 확인 → 보내기 → 다시 불러와 주문별 확인.
 *
 * ERP 저장 함수는 일부 주문을 반영하지 않아도(그사이 상태가 바뀐 주문 등) success를 돌려준다.
 * 그래서 success만 믿고 초안을 지우지 않는다. 저장 뒤 목록을 다시 불러와 고친 칸이 보낸 값과 같은 주문만 완료로 보고 초안을 지운다.
 * ERP와 닿는 부분(다시 불러오기·지금 값 읽기·보내기)은 deps로 받아, ERP 없이 모의로 시험할 수 있다.
 */
import { type DraftError, type EditStore, type SaveOutcome, verifySaved } from "./order-edit"

type Entity = Record<string, unknown>

export interface SaveDeps {
  /** ERP가 지금 검색 조건 그대로 목록을 다시 불러오고, 다 불러오면 끝난다. */
  reload(): Promise<void>
  /** 지금 ERP 목록의 주문(uniq → ERP 값) */
  current(): Map<string, Entity>
  /** ERP 「주문 정보 저장」 호출. ERP가 success가 아니면 실패한다. */
  send(rows: Record<string, unknown>[]): Promise<void>
  onPhase?(phase: SavePhase): void
}

export type SavePhase = "checking" | "sending" | "verifying"

export type SaveReport =
  /** 저장 직전에 다시 보니 고칠 곳이 있어 아무것도 보내지 않았다. */
  | { kind: "blocked"; errors: DraftError[] }
  | { kind: "done"; outcomes: SaveOutcome[] }

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))

/**
 * 저장한다. 보내기 전 단계에서 실패하면 아무것도 보내지 않고 오류를 던진다.
 * 보내기가 실패하면 오류를 던지고 초안은 그대로 둔다. 보낸 뒤에는 주문별 결과를 돌려주고, 확인된 주문의 초안만 지운다.
 */
export async function saveDrafts(store: EditStore, deps: SaveDeps): Promise<SaveReport> {
  deps.onPhase?.("checking")
  try {
    await deps.reload()
  } catch (e) {
    throw new Error(`저장 전에 ERP 목록을 다시 불러오지 못해 저장하지 않았습니다. (${msg(e)})`)
  }
  const before = deps.current()
  const errors = store.errors(before)
  if (errors.length) return { kind: "blocked", errors }

  const plan = store.plan(before)
  const held: SaveOutcome[] = plan.held.map((h) => ({ ...h, status: "held" }))
  if (!plan.send.length) return { kind: "done", outcomes: held }

  deps.onPhase?.("sending")
  await deps.send(plan.send.map((s) => s.row))

  deps.onPhase?.("verifying")
  const sent = plan.send.map((s) => s.draft)
  let fresh: Map<string, Entity> | null = null
  let why = ""
  try {
    await deps.reload()
    fresh = deps.current()
  } catch (e) {
    why = msg(e)
  }
  const outcomes: SaveOutcome[] = fresh
    ? verifySaved(sent, fresh)
    : sent.map((d) => ({
        uniq: d.uniq,
        title: d.title,
        status: "unverified",
        reason: `ERP는 저장했다고 했지만 다시 불러오지 못해 반영 여부를 확인하지 못했습니다. (${why}) 목록에서 확인한 뒤 되돌리거나 다시 저장해 주세요.`,
      }))
  store.settle(sent, outcomes, fresh ?? new Map())
  return { kind: "done", outcomes: [...outcomes, ...held] }
}
