/*
 * 표에서 고친 주문 정보 저장: 저장 직전 확인 → 보내기 → 다시 불러와 주문별 확인.
 *
 * ERP 저장 함수는 일부 주문을 반영하지 않아도(그사이 상태가 바뀐 주문 등) success를 돌려준다.
 * 그래서 success만 믿고 초안을 지우지 않는다. 저장 뒤 목록을 다시 불러와 고친 칸이 보낸 값과 같은 주문만 완료로 보고 초안을 지운다.
 * ERP와 닿는 부분(다시 불러오기·지금 값 읽기·보내기)은 deps로 받아, ERP 없이 모의로 시험할 수 있다.
 */
import { RequestError } from "@/lib/submission"
import { type Draft, type DraftError, type EditStore, type SaveOutcome, verifySaved } from "./order-edit"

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
export async function saveDrafts(store: EditStore, deps: SaveDeps, reviewed?: ReadonlySet<string>): Promise<SaveReport> {
  const version = store.getVersion()
  deps.onPhase?.("checking")
  try {
    await deps.reload()
  } catch (e) {
    throw new Error(`저장 전에 플토 목록을 다시 불러오지 못해 저장하지 않았습니다. (${msg(e)})`)
  }
  if (store.getVersion() !== version) throw new Error("검토한 내용이 바뀌어 저장하지 않았습니다. 수정 내역을 다시 확인하세요.")
  const before = deps.current()
  const errors = store.errors(before)
  if (errors.length) return { kind: "blocked", errors }

  // 통합 출고의 재조회에는 다른 페이지 주문도 들어온다. 검토 화면에서 뺀 주문은 그대로 둔다.
  const plan = store.plan(before, reviewed)
  const held: SaveOutcome[] = plan.held.map((h) => ({ ...h, status: "held" }))
  if (!plan.send.length) return { kind: "done", outcomes: held }

  deps.onPhase?.("sending")
  const sent = plan.send.map((s) => s.draft)
  try {
    await deps.send(plan.send.map((s) => s.row))
  } catch (error) {
    if (!(error instanceof RequestError) || error.result === "rejected") throw error
    const outcomes = unknownResults(sent, msg(error))
    store.settle(sent, outcomes, new Map())
    return { kind: "done", outcomes: [...outcomes, ...held] }
  }

  const outcomes = await checkOrders(store, sent, deps)
  return { kind: "done", outcomes: [...outcomes, ...held] }
}

function unknownResults(sent: Draft[], reason: string): SaveOutcome[] {
  return sent.map(({uniq, title}) => ({
    uniq, title, status: "unverified", reason,
  }))
}

type OrderReader = Pick<SaveDeps, "reload" | "current" | "onPhase">

/** 결과 창이나 표에서 다시 확인할 때는 저장 함수를 받지 않는다. */
export function recheckDrafts(store: EditStore, deps: OrderReader) {
  return checkOrders(store, store.list().filter(d => d.pending), deps)
}

async function checkOrders(store: EditStore, sent: Draft[], deps: OrderReader) {
  deps.onPhase?.("verifying")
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
    : unknownResults(sent, "주문 목록을 다시 불러오지 못했습니다. " + why)
  store.settle(sent, outcomes, fresh ?? new Map())
  return outcomes
}
