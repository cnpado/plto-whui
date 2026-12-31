/*
 * 주문재확인을 플토에서 바꾸고 확인한다. 상태 변경은 클레임주문 관리의 「상태 수동변경」과 같은 플토 서비스를 쓴다.
 * 변경 요청의 응답은 믿지 않는다. 주문을 다시 조회해 상태가 바뀐 것을 보아야 처리한 것으로 적는다.
 */
import { dayOf, type RecheckChange, type RecheckRecord } from "@/lib/recheck"
import { injector, workTabKey } from "./erp-shell"
import type { PriceRequest } from "./price-runs"
import { dispatchOrders } from "./shipment-orders"

const RECHECK = "주문재확인"
type Target = { id: string; number: string }
type Found = { status: string; bundle: string }
export interface RecheckIO {
  /** 주문 하나의 지금 상태. 찾지 못하면 null */
  find: (target: Target) => Promise<Found | null>
  send: (id: string, bundle: string, status: string) => Promise<void>
  wait: () => Promise<void>
}

export async function applyRecheck(io: RecheckIO, api: PriceRequest, target: Target, status: string): Promise<RecheckRecord[] | null> {
  // 다른 직원이 먼저 바꿨을 수 있으므로 보내기 전에 지금 상태부터 본다.
  const before = await io.find(target)
  if (!before) throw new Error("플토에서 주문을 찾지 못했습니다. 클레임주문 관리에서 직접 확인하세요.")
  if (before.status !== status) {
    if (before.status !== RECHECK) throw new Error(`플토에서 이미 ${before.status} 상태로 바뀐 주문입니다. 클레임주문 관리에서 확인하세요.`)
    let refused = ""
    try { await io.send(target.id, before.bundle, status) } catch (e) { refused = e instanceof Error ? e.message : "" }
    for (let i = 0; ; i++) {
      // 요청이 반영됐는지 모르는 채로 다시 보내지 않는다. 조회만 되풀이한다.
      const now = await io.find(target).catch(() => null)
      if (now?.status === status) break
      if (i === 2) throw new Error(now
        ? `플토에 아직 ${now.status}${/[가-힣]$/.test(now.status) && (now.status.charCodeAt(now.status.length - 1) - 44032) % 28 ? "으로" : "로"} 남아 있습니다. ${refused || "잠시 뒤 다시 시도하거나 클레임주문 관리에서 직접 바꾸세요."}`
        : "바꾼 뒤의 상태를 조회하지 못했습니다. 다시 바꾸기 전에 클레임주문 관리에서 상태를 확인하세요.")
      await io.wait()
    }
  }
  // 플토는 이미 바뀌었다. 기록을 남기지 못해도 실패로 알리지 않는다. 플토의 수동변경 내역에는 남아 있다.
  return saveRecheck(api, "done", target.id, { from: RECHECK, to: status }).catch(() => null)
}

/** 처리 기록을 남긴다. 서버는 맡은 직원의 기록만 받으므로 남기기 직전에 맡는다. 맡은 상태를 화면에 보이거나 처리를 막는 데 쓰지 않는다. */
export async function saveRecheck(api: PriceRequest, op: "later" | "repeat" | "done", id: string, data: object): Promise<RecheckRecord[]> {
  await api("recheck.take", { id })
  return (await api<{ rechecks: RecheckRecord[] }>("recheck." + op, { id, ...data })).rechecks
}

/** 플토가 주문 상태를 바꾸는 방식이 아는 모양일 때만 처리 흐름을 켠다. 배송처 계정과 상태를 따로 쓰는 회사는 뺀다. */
export function canRecheck() {
  try {
    const root = injector().get("$rootScope")
    return !root.deliveryUser && !root.isClaimCstm && String(injector().get("shipmentModel").setStatus).includes("/app/order/setState")
  } catch { return false }
}

export function recheckIO(account: string): RecheckIO {
  return {
    wait: () => new Promise(resolve => window.setTimeout(resolve, 1500)),
    find: async ({ id, number }) => {
      const rows = await dispatchOrders(account, {
        page: "integrated", shopType: "domestic", status: ["__ALL__"], date_type: "wdate", sdate: "", edate: "", selectDate: "ALL",
        multi_type: "shop_ord_no", multi_search_word: number, orderby: [{ key: "wdate", sort: "desc" }],
      }, new AbortController().signal)
      const row = rows.find(r => r.id === id)
      return row ? { status: String(row.entity.ord_status ?? "").replace(/\s+/g, ""), bundle: String(row.entity.bundle_no ?? "") } : null
    },
    send: (id, bundle, status) => new Promise<void>((resolve, reject) => {
      if (account !== workTabKey() || !canRecheck()) return reject(new Error("로그인 계정이 바뀌었습니다. 새로고침하세요."))
      const timer = window.setTimeout(() => reject(new Error("플토의 응답이 없습니다.")), 30000)
      injector().get("shipmentModel").setStatus({ status, uniqList: [id], bundle_codes: [bundle] }, (state: string, result: unknown) => {
        window.clearTimeout(timer)
        if (state === "success" && result === "success") resolve()
        else reject(new Error("플토가 상태 변경을 받지 않았습니다. 클레임주문 관리에서 직접 바꾸세요."))
      })
    }),
  }
}

/** 주문별 플토 수동변경 내역. 최근 1년, 최근 것이 앞. 볼 권한이 없으면 실패한다. */
export async function recheckHistory(numbers: string[]): Promise<Map<string, RecheckChange[]>> {
  const day = (ago: number) => new Date(Date.now() + 9 * 3600000 - ago * 86400000).toISOString().slice(0, 10)
  const erp = injector()
  const response = await erp.get("commonSVC").sendUrl("POST", erp.get("settings").pa20ApiUrl + "/app/history/orderStatus", {
    start: 0, length: 500, orderby: "wdate desc", search_key: "all", search_word: "", search_type: "partial", date_type: "wdate",
    sdate: day(364), edate: day(0), shop_cd: "", shop_id: "", multi_type: "shop_ord_no", multi_search_word: numbers.join("\n"),
  })
  return historyOf(response?.data?.results)
}

export function historyOf(rows: unknown): Map<string, RecheckChange[]> {
  if (!Array.isArray(rows)) throw new Error("수동변경 내역을 조회하지 못했습니다.")
  const found = new Map<string, RecheckChange[]>()
  for (const r of [...rows].sort((a, b) => String(b.wdate).localeCompare(String(a.wdate)))) {
    const id = String(r.uniq ?? "")
    const at = Date.parse(String(r.wdate ?? "").replace(" ", "T") + "+09:00")
    found.set(id, [...(found.get(id) ?? []), { by: String(r.wm_name || "작업자 미확인"), day: at ? dayOf(at) : "", from: String(r.prev_status ?? ""), to: String(r.new_status ?? "") }])
  }
  return found
}
