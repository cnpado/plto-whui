export type JobOrder = { id:string; bundle:string }
export type Entity = Record<string,unknown>
export const stages = ["신규주문","주문보류","출고대기","출고보류","운송장출력","출고완료"] as const
export type Stage = typeof stages[number]

/** 머리말 전체 건수와 선택 범위의 건수를 같은 순서로 센다. */
export function stageCounts(rows: readonly Entity[]) {
  const counts = new Map<unknown, number>()
  for (const { ord_status } of rows) counts.set(ord_status, (counts.get(ord_status) ?? 0) + 1)
  return stages.map(stage => ({ stage, count: counts.get(stage) ?? 0 }))
}

const actions = {
  "주문보류": ["신규주문"],
  "주문보류 해제": ["주문보류"],
  "출고지시": ["신규주문"],
  "출고보류": ["출고대기","운송장출력"],
  "출고보류 해제": ["출고보류"],
  "엑셀 다운로드": ["출고대기"],
  "송장 등록": ["출고대기"],
  "출고완료": ["운송장출력"],
  "운송장 전송": ["출고완료"],
} satisfies Record<string,Stage[]>
export type DispatchAction = keyof typeof actions
export function actionsFor(rows:Entity[]) {
  if (!rows.length) return []
  return (Object.keys(actions) as DispatchAction[]).filter(action =>
    rows.every(row => actions[action].some(status => row.ord_status === status)))
}

/** 처리 버튼에 미리 보이는 제한과 실행 직전의 검사를 같은 선택으로 계산한다. */
export function dispatchLimits(rows: Entity[], submitted: ReadonlySet<string>) {
  let mixed = 0, pending = 0
  for (const row of rows) {
    if (row.dispatch_mixed) mixed++
    if (submitted.has(String(row.uniq))) pending++
  }
  const blocks = (action: DispatchAction) =>
    (mixed > 0 && !action.includes("보류")) || (pending > 0 && action === "운송장 전송")
  return { mixed, pending, blocks }
}

/** 선택한 주문을 다시 읽은 뒤 순서가 달라져도 같은 주문끼리 비교한다. */
export function changedStages(before: Entity[], fresh: { entity: Entity }[]) {
  const original = new Map(before.map(row => [String(row.uniq), row.ord_status]))
  return fresh.filter(({ entity }) => original.has(String(entity.uniq)) && original.get(String(entity.uniq)) !== entity.ord_status).length
}

export function isDispatchOrder(row: {entity:Entity}) {
  return stages.some(stage => stage === row.entity.ord_status)
}

export function targets(rows:Entity[]) {
  const orders = rows.map(r => ({id:String(r.uniq ?? ""),bundle:String(r.bundle_no ?? "")}))
  if (!orders.length || orders.some(o => !/^[1-9]\d*$/.test(o.id) || !/^\d{16}$/.test(o.bundle)) ||
      new Set(orders.map(o => o.id)).size !== orders.length) throw Error("선택한 주문의 관리번호와 묶음번호를 확인하세요.")
  return orders
}

export function verifyOrders(orders:JobOrder[], rows:Entity[]) {
  const fresh = targets(rows)
  const expected = new Map(orders.map(o => [o.id,o.bundle]))
  if (fresh.length !== expected.size || fresh.some(o => expected.get(o.id) !== o.bundle))
    throw Error("묶음 구성이 달라졌거나 일부 주문만 선택됐습니다. 전체 주문에서 묶음을 확인하세요.")
}

export function prepare(rows:Entity[], stage:Stage) {
  targets(rows)
  if (rows.some(r => r.ord_status !== stage || r.gift_dist_seq || r.dispatch_suspicious))
    throw Error("주문 상태가 바뀌었거나 사은품·중복의심 주문이 있습니다. 기존 화면에서 확인하세요.")
  if (stage === "신규주문" && rows.some(r => !r.depot_no || Number(r.ship_avail_yn) !== 1))
    throw Error("배송처가 없거나 출고 불가 상태인 주문이 있습니다.")
  if (stage === "운송장출력" || stage === "출고완료") {
    if (rows.some(r => ![4,7].includes(Number(r.carr_no)) || !String(r.invoice_no ?? "").trim() ||
      (stage === "운송장출력" && Number(r.ship_avail_yn) !== 1)))
      throw Error("택배사, 송장번호와 출고 가능 여부를 확인하세요.")
    if (stage === "출고완료" && rows.some(r => !r.shop_cd || r.shop_cd === "A000" || String(r.shop_cd).startsWith("U") ||
        r.ori_uniq || String(r.shop_ord_no).includes("_copy") || r.invoice_send_time ||
        (r.shop_cd === "A524" && (r.exchange_yn || r.exchange_ord_yn)) ||
        (Number(r.sol_no) === 2747 && r.shop_cd === "1009" && r.etc2 === "1") ||
        (Array.isArray(r.misc_etc) && r.misc_etc[0]?.is_addOpt_order)))
      throw Error("이미 전송했거나 별도 확인이 필요한 주문이 있습니다. 배송관리에서 확인하세요.")
  }
}

export function validateAction(before:Entity[], fresh:Entity[], action:DispatchAction) {
  verifyOrders(targets(before),fresh)
  const previous = new Map(before.map(r=>[String(r.uniq),r]))
  if (!actionsFor(fresh).includes(action) || fresh.some(r => {
    const old = previous.get(String(r.uniq))
    return !old || old.ord_status !== r.ord_status || old.invoice_no !== r.invoice_no || old.carr_no !== r.carr_no
  })) throw Error("주문 상태 또는 송장 정보가 변경됐습니다. 다시 조회하세요.")
  if (fresh.some(r => r.gift_dist_seq)) throw Error("사은품 주문은 기존 화면에서 확인하세요.")
  if (!action.includes("보류")) prepare(fresh,fresh[0].ord_status as Stage)
}

export function verifySend(ids:unknown[], data:{sendable?:unknown[];unsendable?:unknown[]}) {
  const allowed = new Set(data?.sendable?.map(String))
  if (!ids.length || data?.unsendable?.length || allowed.size !== ids.length ||
      data?.sendable?.length !== ids.length || ids.some(id => !allowed.has(String(id))))
    throw Error("전송 가능한 주문이 달라졌습니다. 전송하지 않았습니다. 상태를 다시 확인하세요.")
}
