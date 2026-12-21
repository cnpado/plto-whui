/*
 * 보류 사유 메모 자동 고정·완료.
 *
 * 플레이오토 보류 창은 입력한 사유를 그대로(머리말 없이) 주문 메모로 저장한다.
 * 그래서 보류 저장이 성공하는 순간을 잡아, 그 주문의 등록 상태 메모 중 내용이 사유와 같은 최신 메모를 고정한다.
 * 고정된 보류 메모의 주문이 발송된 상태가 되면 메모를 완료한다. 어느 화면에서 발송했는지와 관계없다.
 */
import { injector } from "./erp-shell"
import { htmlToText } from "./template"
import { loadErpMemos, type ErpMemo } from "./erp-grid"
import { loadLog, orderStatuses, type LogMemo } from "./memo-log"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

/** 발송된 것으로 보는 주문 상태 */
export const SHIPPED = new Set(["출고완료", "배송중", "배송완료", "구매결정"])

const normalize = (s: string) => s.replace(/\s+/g, " ").trim()

/** 보류 사유로 저장된 메모: 등록 상태이고 내용이 사유와 같은 것 중 가장 최근 메모 */
export function holdMemo(memos: ErpMemo[], reason: string) {
  const want = normalize(reason)
  if (!want) return
  return memos.filter(m => m.status === "등록" && normalize(htmlToText(m.content)) === want).sort((a, b) => b.no - a.no)[0]
}

export type Hold = { uniqs: string[]; reason: string }

/** 플레이오토 보류 저장이 성공하면 알린다. 돌려준 함수로 원래대로 되돌린다. */
export function watchOrderHold(onHold: (hold: Hold) => void) {
  let model: Any
  let original: Any
  let wrapped: Any
  const install = () => {
    if (wrapped) return
    try { model = injector()?.get("shipmentModel") } catch { return }
    if (typeof model?.orderHold !== "function") return
    original = model.orderHold
    wrapped = function (this: Any, params: Any, done: Any, ...rest: unknown[]) {
      const reason = String(params?.holdReason ?? "").trim()
      const uniqs: string[] = Array.isArray(params?.uniqList)
        ? [...new Set(params.uniqList.map(String))].filter((u): u is string => /^[1-9]\d*$/.test(String(u))) : []
      const callback = typeof done === "function" && reason && uniqs.length
        ? function (this: Any, state: unknown, data: unknown, ...more: unknown[]) {
          try { if (data === "success") onHold({ uniqs, reason }) } catch { /* 고정은 건너뛴다 */ }
          return done.call(this, state, data, ...more)
        }
        : done
      return original.call(this, params, callback, ...rest)
    }
    model.orderHold = wrapped
  }
  install()
  const timer = window.setInterval(install, 5000)
  return () => {
    clearInterval(timer)
    if (model?.orderHold === wrapped) model.orderHold = original
  }
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms))

/** 보류한 주문에서 사유 메모를 찾는다. 서버가 메모를 늦게 만들 수 있어 몇 번 다시 읽는다. */
export async function findHoldMemo(uniq: string, reason: string) {
  const services = injector()
  if (!services) return
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await wait(1500)
    try {
      const memo = holdMemo(await loadErpMemos(services, uniq, "uniq"), reason)
      if (memo) return memo
    } catch { /* 다시 시도 */ }
  }
}

export type HoldFlag = { memo: string; target: string }

/** 고정된 보류 메모 중 주문이 발송된 것. 이미 완료된 메모는 뺀다. */
export function shippedHolds(holds: HoldFlag[], logs: Map<string, LogMemo>, statuses: Map<string, string>) {
  return holds.filter(h => {
    const log = logs.get("erp-" + h.memo)
    return !!log && log.status !== "완료" && log.uniq === h.target && SHIPPED.has(statuses.get(h.target) ?? "")
  })
}

/** 발송된 주문의 보류 메모를 완료한다. 완료한 메모 번호를 돌려준다. */
export async function completeShippedHolds(account: string, holds: HoldFlag[], signal: AbortSignal) {
  if (!holds.length) return []
  // 메모 목록은 최신순이다. 보류 메모를 모두 찾거나 10쪽까지만 읽는다.
  const want = new Set(holds.map(h => "erp-" + h.memo))
  const logs = new Map<string, LogMemo>()
  for (let start = 0, page = 0; page < 10 && [...want].some(id => !logs.has(id)); page++) {
    if (signal.aborted) return []
    const result = await loadLog(account, start)
    for (const item of result.items) if (want.has(item.id)) logs.set(item.id, item)
    if (!result.more) break
    start += result.items.length
  }
  const numbers = [...new Set([...logs.values()].map(l => l.number).filter(n => !!n && !/[\r\n]/.test(n)))]
  const statuses = await orderStatuses(account, numbers, signal)
  const services = injector()
  const model = services?.get("memoModel")
  if (signal.aborted || typeof model?.end !== "function") return []
  const done: string[] = []
  for (const hold of shippedHolds(holds, logs, statuses)) {
    if (signal.aborted) break
    try {
      // 다른 PC가 먼저 완료했을 수 있어 다시 읽고, 되돌리지 않도록 상태를 '완료'로 정해서 보낸다.
      const current = (await loadErpMemos(services, hold.target, "uniq")).find(m => String(m.no) === hold.memo)
      if (current?.status !== "등록") continue
      const res = await model.end({ memo_no: [current.no], memo_status: "완료" })
      if (res && !res.data?.error && (!res.status || res.status === 200)) done.push(hold.memo)
    } catch { /* 다음 확인 때 다시 시도 */ }
  }
  return done
}
