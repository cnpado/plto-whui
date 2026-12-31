/*
 * 표에서 고친 주문 저장의 모의 시험. 실제 ERP에는 닿지 않는다.
 * 가짜 ERP(메모리 안의 주문 목록)가 ERP처럼 success를 돌려주면서 일부만 반영하는 경우 등을 흉내 낸다.
 * 주문 값은 모두 지어낸 값이다.
 */
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ErpColumn, ErpGrid, ErpSnapshot } from "./erp-grid"
import { gridEditor, gridEditRestriction } from "./grid-editing"
import { beforeRefresh } from "./table-refresh"
import { applyEdit, editedText, makeEditRequest } from "./grid-edit"
import { COLUMN_EDITS, EditStore, PAYLOAD_KEYS, validate } from "./order-edit"
import { RequestError } from "@/lib/submission"
import { recheckDrafts, saveDrafts, type SaveDeps, type SaveReport } from "./order-save"

type Entity = Record<string, unknown>

function order(uniq: string, extra: Entity = {}): Entity {
  const e: Entity = {}
  for (const k of PAYLOAD_KEYS) e[k] = ""
  return {
    ...e,
    uniq,
    bundle_no: `B-${uniq}`,
    shop_ord_no: `TEST-${uniq}`,
    ord_status: "신규주문",
    shop_sale_name: `시험 상품 ${uniq}`,
    shop_opt_name: "기본",
    to_name: "시험수령자",
    to_htel: "010-0000-0000",
    to_addr1: "시험시 시험구 1",
    to_addr2: "101호",
    ...extra,
  }
}

/** 가짜 ERP. db는 서버의 값, page는 지금 화면에 불러 둔 주문 uniq. apply로 저장 요청 한 줄을 어떻게 반영할지 정한다. */
function fakeErp(orders: Entity[], opts: { page?: string[]; apply?: (row: Entity, db: Map<string, Entity>) => void } = {}) {
  const db = new Map(orders.map((o) => [String(o.uniq), { ...o }]))
  let page = new Set(opts.page ?? [...db.keys()])
  let loaded = new Map<string, Entity>()
  const sent: Entity[][] = []
  const load = () => {
    loaded = new Map([...db].filter(([u]) => page.has(u)).map(([u, e]) => [u, { ...e }]))
  }
  load()
  const apply =
    opts.apply ??
    ((row: Entity, d: Map<string, Entity>) => {
      Object.assign(d.get(String(row.uniq))!, row)
    })
  const deps: SaveDeps = {
    reload: async () => load(),
    current: () => loaded,
    send: async (rows) => {
      sent.push(rows.map((r) => ({ ...r })))
      for (const r of rows) apply(r, db)
      // ERP updateOrder: 일부를 반영하지 않아도 success
    },
  }
  return {
    db,
    deps,
    sent,
    entity: (u: string) => loaded.get(u)!,
    setPage: (u: string[]) => {
      page = new Set(u)
    },
  }
}

const store = () => new EditStore("test")

test("출고대기 주문을 저장하고 업체·묶음 변경과 필수 필드 누락을 차단한다", async () => {
  const erp = fakeErp([order("1", { sol_no: 1, ord_status: "출고대기" })])
  const s = store()
  s.set([erp.entity("1")], "shop_sale_name", "수정 상품")
  const base = erp.entity("1")
  for (const patch of [{ sol_no: 2 }, { bundle_no: "other" }, { shop_ord_no: "other" }, { ord_status: "배송완료" }]) {
    assert(s.errors(new Map([["1", { ...base, ...patch }]])).length)
  }
  const partial = { ...base }
  delete partial.to_zipcd
  assert(s.errors(new Map([["1", partial]])).length)
  assert.equal(outcomesOf(await saveDrafts(s, erp.deps))[0].status, "saved")
})

/** 보낸 뒤의 주문별 결과. 저장 직전에 막혔으면 시험 실패. */
function outcomesOf(report: SaveReport) {
  if (report.kind !== "done") return assert.fail(`저장 직전에 막힘: ${report.errors.map((e) => e.message).join(", ")}`)
  return report.outcomes
}

test("ERP가 success를 돌려줘도 반영되지 않은 주문은 초안을 남기고 반영 안 됨으로 표시한다", async () => {
  const erp = fakeErp([order("1"), order("2")], {
    // 주문 2는 그사이 상태가 바뀌었다며 ERP가 조용히 건너뛴다
    apply: (row, db) => {
      if (row.uniq !== "2") Object.assign(db.get(String(row.uniq))!, row)
    },
  })
  const s = store()
  s.set([erp.entity("1")], "shop_sale_name", "새 상품명 1")
  s.set([erp.entity("2")], "shop_sale_name", "새 상품명 2")

  const report = await saveDrafts(s, erp.deps)

  const by = new Map(outcomesOf(report).map((o) => [o.uniq, o]))
  assert.equal(by.get("1")?.status, "saved")
  const o2 = by.get("2")
  assert.equal(o2?.status, "mismatch")
  if (o2?.status === "mismatch") assert.deepEqual(o2.fields, [{ key: "shop_sale_name", expected: "새 상품명 2", actual: "시험 상품 2" }])
  assert.deepEqual(
    s.list().map((d) => d.uniq),
    ["2"],
  )
  assert.equal(s.list()[0].changes.shop_sale_name, "새 상품명 2")
})

test("한 주문 안에서 일부 칸만 반영되면 반영된 칸은 지우고 안 된 칸만 남긴다", async () => {
  const erp = fakeErp([order("1")], {
    apply: (row, db) => {
      db.get(String(row.uniq))!.to_addr1 = row.to_addr1 // 상세주소는 반영하지 않음
    },
  })
  const s = store()
  s.set([erp.entity("1")], "to_addr1", "새시 새구 2")
  s.set([erp.entity("1")], "to_addr2", "202호")

  outcomesOf(await saveDrafts(s, erp.deps))
  const d = s.list()[0]
  assert.deepEqual(d.changes, { to_addr2: "202호" })
  // 남은 초안의 「전」 값은 다시 불러온 ERP 값(주소는 이미 새 값)
  assert.equal(d.base.to_addr1, "새시 새구 2")
  // 다시 저장할 때 반영된 칸을 그사이 바뀐 값으로 오해하지 않는다
  assert.deepEqual(s.errors(new Map([["1", erp.entity("1")]])), [])
})

test("요청에는 저장 직전 ERP 값을 쓰고, 이 페이지에 없는 주문은 옛 값으로 보내지 않는다", async () => {
  const erp = fakeErp([order("1"), order("2")])
  const s = store()
  s.set([erp.entity("1")], "shop_sale_name", "새 상품명 1")
  s.set([erp.entity("2")], "shop_opt_name", "새 옵션 2")
  // 고친 뒤 다른 사람이 주문 1의 주소를 바꿨고, 주문 2는 다른 페이지로 넘어갔다
  erp.db.get("1")!.to_addr1 = "다른 사람이 바꾼 주소"
  erp.setPage(["1"])

  const report = await saveDrafts(s, erp.deps)

  assert.equal(erp.sent.length, 1)
  assert.equal(erp.sent[0].length, 1)
  assert.equal(erp.sent[0][0].uniq, "1")
  assert.equal(erp.sent[0][0].to_addr1, "다른 사람이 바꾼 주소")
  assert.equal(erp.sent[0][0].shop_sale_name, "새 상품명 1")
  assert.equal(erp.db.get("2")!.shop_opt_name, "기본")
  assert.equal(outcomesOf(report).find((o) => o.uniq === "2")?.status, "held")
  assert.deepEqual(
    s.list().map((d) => d.uniq),
    ["2"],
  )
})

test("저장 뒤 목록에서 사라진 주문은 확인 못 함으로 두고 초안을 남긴다", async () => {
  const erp = fakeErp([order("1"), order("2")], {
    apply: (row, db) => {
      Object.assign(db.get(String(row.uniq))!, row)
      if (row.uniq === "2") erp.setPage(["1"]) // 저장 뒤 주문 2가 목록에서 빠짐
    },
  })
  const s = store()
  s.set([erp.entity("1")], "shop_sale_name", "새 상품명 1")
  s.set([erp.entity("2")], "shop_sale_name", "새 상품명 2")

  const report = await saveDrafts(s, erp.deps)

  const outcomes = outcomesOf(report)
  assert.equal(outcomes.find((o) => o.uniq === "1")?.status, "saved")
  assert.equal(outcomes.find((o) => o.uniq === "2")?.status, "unverified")
  assert.deepEqual(
    s.list().map((d) => d.uniq),
    ["2"],
  )
})

test("저장 뒤 다시 불러오지 못하면 모두 확인 못 함으로 두고 초안을 하나도 지우지 않는다", async () => {
  const erp = fakeErp([order("1")])
  let calls = 0
  const deps: SaveDeps = {
    ...erp.deps,
    reload: async () => {
      if (++calls > 1) throw new Error("응답 없음")
      await erp.deps.reload()
    },
  }
  const s = store()
  s.set([erp.entity("1")], "shop_sale_name", "새 상품명 1")

  const report = await saveDrafts(s, deps)

  assert.equal(outcomesOf(report)[0].status, "unverified")
  assert.equal(s.size, 1)
})

test("고친 뒤 ERP에서 같은 칸이 바뀌었으면 아무것도 보내지 않는다", async () => {
  const erp = fakeErp([order("1"), order("2")])
  const s = store()
  s.set([erp.entity("1")], "to_htel", "010-1111-1111")
  s.set([erp.entity("2")], "shop_sale_name", "새 상품명 2")
  erp.db.get("1")!.to_htel = "010-2222-2222"

  const report = await saveDrafts(s, erp.deps)

  assert.equal(report.kind, "blocked")
  assert.equal(erp.sent.length, 0)
  assert.equal(s.size, 2)
})

test("저장 직전 다시 불러오기에 실패하면 보내지 않는다", async () => {
  const erp = fakeErp([order("1")])
  const s = store()
  s.set([erp.entity("1")], "shop_sale_name", "새 상품명 1")

  await assert.rejects(saveDrafts(s, { ...erp.deps, reload: async () => Promise.reject(new Error("응답 없음")) }))
  assert.equal(erp.sent.length, 0)
  assert.equal(s.size, 1)
})

test("ERP가 실패를 돌려주면 초안을 그대로 둔다", async () => {
  const erp = fakeErp([order("1")])
  const s = store()
  s.set([erp.entity("1")], "shop_sale_name", "새 상품명 1")

  await assert.rejects(saveDrafts(s, { ...erp.deps, send: async () => Promise.reject(new Error("실패")) }), /실패/)
  assert.equal(s.size, 1)
})

test("묶음 주소를 고친 주문 중 하나가 이 페이지에 없으면 묶음 전체를 이번에 빼 둔다", async () => {
  const erp = fakeErp([order("1", { bundle_no: "B-9" }), order("2", { bundle_no: "B-9" })])
  const s = store()
  s.set([erp.entity("1"), erp.entity("2")], "to_addr1", "새시 새구 3")
  erp.setPage(["1"])
  await erp.deps.reload()
  assert.deepEqual(s.plan(erp.deps.current()).held.map(h => h.cause), ["page", "bundle"])

  const report = await saveDrafts(s, erp.deps)

  assert.equal(erp.sent.length, 0)
  assert.deepEqual(
    outcomesOf(report)
      .map((o) => o.status)
      .sort(),
    ["held", "held"],
  )
  assert.equal(s.size, 2)
})

test("저장하는 사이에 같은 주문을 또 고쳤으면 그 초안은 지우지 않는다", async () => {
  const erp = fakeErp([order("1")])
  const s = store()
  s.set([erp.entity("1")], "shop_sale_name", "새 상품명 1")
  const deps: SaveDeps = {
    ...erp.deps,
    send: async (rows) => {
      await erp.deps.send(rows)
      s.set([erp.entity("1")], "shop_opt_name", "저장 중에 고친 옵션")
    },
  }

  const report = await saveDrafts(s, deps)

  assert.equal(outcomesOf(report)[0].status, "saved")
  assert.equal(s.list()[0]?.changes.shop_opt_name, "저장 중에 고친 옵션")
})

test("검색한 우편번호와 주소를 같은 묶음 전체에 맞추고 함께 저장한다", async () => {
  const bundle = { bundle_no: "B" }
  const erp = fakeErp([order("1", { ...bundle, to_zipcd: "00001" }), order("2", { ...bundle, to_zipcd: "00009" })])
  const s = store()
  const rows = [erp.entity("1"), erp.entity("2")]
  // 고친 주문의 우편번호는 그대로지만 묶음의 다른 주문은 다르다.
  applyEdit(s, rows, rows[0], { to_zipcd: "00001", to_addr1: "새시 새구 5", to_addr2: "101호" })
  assert.equal(editedText(s, rows[1], "to_addr1"), "[00001]새시 새구 5 101호")
  await saveDrafts(s, erp.deps)
  assert.deepEqual(erp.sent[0].map(r => [r.to_zipcd, r.to_addr1, r.to_addr2]), Array(2).fill(["00001", "새시 새구 5", "101호"]))
  assert.equal(s.size, 0)
})

test("수령자명은 묶음 전체에, 배송메세지는 그 주문에만 저장한다", async () => {
  const erp = fakeErp([order("1", { bundle_no: "B" }), order("2", { bundle_no: "B" })])
  const s = store()
  const rows = [erp.entity("1"), erp.entity("2")]
  applyEdit(s, rows, rows[0], { to_name: "새 수령자" })
  applyEdit(s, rows, rows[0], { ship_msg: "문 앞" })

  await saveDrafts(s, erp.deps)

  assert.deepEqual(["1", "2"].map((u) => erp.db.get(u)!.to_name), ["새 수령자", "새 수령자"])
  assert.deepEqual(["1", "2"].map((u) => erp.db.get(u)!.ship_msg), ["문 앞", ""])
  assert.equal(s.size, 0)
})

test("수령자명과 배송메세지의 입력 규칙은 플토와 같다", () => {
  assert.equal(validate("to_name", "홍길동 (주)A-1"), null)
  assert.equal(validate("to_name", ""), "수령자명을 입력하세요.")
  assert.equal(validate("to_addr1", " "), "주소를 입력하세요.")
  assert.equal(validate("to_name", "이름|"), "이름에 쓸 수 없는 글자가 있습니다.")
  assert.equal(validate("to_name", "가".repeat(30)), null)
  assert.equal(validate("to_name", "가".repeat(31)), "60바이트까지 쓸 수 있습니다. (지금 62)")
  assert.equal(validate("ship_msg", ""), null)
  assert.equal(validate("ship_msg", "가".repeat(51)), "100바이트까지 쓸 수 있습니다. (지금 102)")
})

test("응답이 끊긴 주문을 다시 보내거나 되돌리지 않고 원래 계정에서 조회만 한다",async()=>{
  const erp = fakeErp([order("1",{ sol_no: 1 }),order("2")])
  const s = store()
  s.set([erp.entity("1")],"shop_sale_name","보낸 이름")
  const first = await saveDrafts(s, { ...erp.deps, send:async rows=>{
    await erp.deps.send(rows)
    throw new RequestError("응답 없음")
  }})
  assert.equal(outcomesOf(first)[0].status,"unverified")
  assert(s.pendingReason(erp.entity("1")))
  s.set([erp.entity("1")],"shop_sale_name","다른 이름")
  s.revert("1")
  s.clear()
  assert.equal(s.list()[0].changes.shop_sale_name,"보낸 이름")
  s.set([erp.entity("2")],"shop_sale_name","다른 주문")
  await saveDrafts(s,erp.deps)
  assert.deepEqual(erp.sent.map(rows=>rows.map(row=>row.uniq)),[["1"],["2"]])
  erp.db.get("1")!.sol_no=2
  assert.equal((await recheckDrafts(s,erp.deps))[0].status,"unverified")
  erp.db.get("1")!.sol_no=1
  assert.equal((await recheckDrafts(s,erp.deps))[0].status,"saved")
  assert.equal(erp.sent.length,2)
  assert.equal(s.size,0)
})

test("재조회 실패는 잠금을 유지하고 값이 다름을 확인한 칸만 다시 편집한다", async()=>{
  const erp=fakeErp([order("1")])
  const s=store()
  s.set([erp.entity("1")],"shop_sale_name","시험")
  await saveDrafts(s,{ ...erp.deps, send: async()=>{throw new RequestError("응답 없음")} })
  const result=await recheckDrafts(s,{...erp.deps,reload:async()=>{throw Error("조회 실패")}})
  assert.equal(result[0].status,"unverified")
  assert.equal((await recheckDrafts(s,erp.deps))[0].status,"mismatch")
  assert.equal(s.pendingReason(erp.entity("1")),null)
  assert.equal(s.size,1)
  assert.equal(erp.sent.length,0)
})

test("묶음번호가 없거나 0이면 수령자와 주소를 바꿔도 그 주문 한 건만 저장한다", async () => {
  for (const bundle_no of [0, "0", null, "", " 0 "]) {
    const erp = fakeErp([order("1", {bundle_no}), order("2", {bundle_no})])
    const s = store()
    applyEdit(s, [...erp.deps.current().values()], erp.entity("1"), {to_name:"다른 이름", to_addr1:"다른 주소"})
    assert.equal(s.size, 1)
    await saveDrafts(s, erp.deps)
    assert.deepEqual(erp.sent[0].map(r => r.uniq), ["1"])
    assert.equal(erp.sent[0][0].bundle_no, bundle_no)
    assert.equal(erp.db.get("2")!.to_name, "시험수령자")
  }
})

test("단독 주문의 연락처 저장 여부를 확인하는 동안 다른 단독 주문을 고칠 수 있다", async () => {
  const erp = fakeErp([order("1", {bundle_no:"0"}), order("2", {bundle_no:0})])
  const s = store()
  s.set([erp.entity("1")], "to_tel", "000")
  await saveDrafts(s, {...erp.deps, send: async () => { throw new RequestError("응답 없음") }})
  assert(s.pendingReason(erp.entity("1")))
  assert.equal(s.pendingReason(erp.entity("2")), null)
  s.set([erp.entity("2")], "to_name", "둘째 주문")
  assert.deepEqual(s.plan(erp.deps.current()).send.map(x => x.draft.uniq), ["2"])
})

test("저장 전에 다른 페이지까지 다시 읽어도 검토한 주문만 보낸다", async () => {
  const erp = fakeErp([order("1"), order("2")])
  const s = store()
  s.set([erp.entity("1")], "shop_opt_name", "이전 페이지 수정")
  s.set([erp.entity("2")], "shop_opt_name", "지금 페이지 수정")
  const reviewed = s.plan(new Map([["2", erp.entity("2")]]))
  const report = await saveDrafts(s, erp.deps, new Set(reviewed.send.map(item => item.draft.uniq)))
  assert.deepEqual(erp.sent[0].map(row => row.uniq), ["2"])
  assert.deepEqual(s.list().map(d => d.uniq), ["1"])
  assert.equal(outcomesOf(report).find(item => item.uniq === "1")?.status, "held")
  assert.equal(erp.db.get("1")!.shop_opt_name, "기본")
})

test("검토 당시 빠진 합포장이 다시 보이더라도 한 건만 저장하지 않는다", async () => {
  const erp = fakeErp([order("1", {bundle_no:"A"}), order("2", {bundle_no:"A"}), order("3")])
  const s = store()
  s.set([erp.entity("1"), erp.entity("2")], "to_name", "수령인")
  s.set([erp.entity("3")], "shop_opt_name", "일반 수정")
  await saveDrafts(s, erp.deps, new Set(["1","3"]))
  assert.deepEqual(erp.sent[0].map(row => row.uniq), ["3"])
  assert.deepEqual(s.list().map(d => d.uniq), ["1","2"])
})

test("저장 직전 조회 도중 바뀐 초안은 다시 검토하고 보내도록 남긴다", async () => {
  const erp = fakeErp([order("1")])
  const s = store()
  s.set([erp.entity("1")], "shop_opt_name", "첫 수정")
  await assert.rejects(saveDrafts(s, { ...erp.deps, reload: async () => {
    s.set([erp.entity("1")], "shop_opt_name", "두 번째 수정")
  }}, new Set(["1"])), /검토한 내용이 바뀌어/)
  assert.equal(erp.sent.length, 0)
  assert.equal(s.list()[0].changes.shop_opt_name, "두 번째 수정")
})

test("표·검토·전송은 같은 기준으로 이번에 보낼 수 있는 주문을 센다", async () => {
  const erp = fakeErp([order("1", {bundle_no:"A"}), order("2", {bundle_no:"A"}), order("3")])
  const s = store()
  s.set([erp.entity("1"), erp.entity("2")], "to_name", "수령인")
  s.set([erp.entity("3")], "shop_opt_name", "일반 수정")
  for (const page of [["1"], ["1", "3"], ["1", "2", "3"]]) {
    erp.setPage(page)
    await erp.deps.reload()
    const current = erp.deps.current()
    const scope = s.saveScope(current)
    const plan = s.plan(current)
    assert.deepEqual(scope.eligible.map(row => row.uniq), page.length === 1 ? [] : page.length === 2 ? ["3"] : page)
    assert.deepEqual(scope.eligible.map(row => row.uniq), plan.send.map(row => row.draft.uniq))
    assert.deepEqual(scope.held, plan.held)
  }
})

test("표와 상세에서 같은 묶음의 편집 가능 건수를 알리고 검색 후 상세주소를 보존한다", () => {
  const first = order("1")
  const rows = [first, order("2", { bundle_no: "B-1" }), order("3", { bundle_no: "B-1", ord_status: "배송완료" }), order("4")]
  const store = new EditStore("test:address")
  const el = { getBoundingClientRect: () => ({ left: 0, top: 10, bottom: 46, width: 80 }) } as Element
  const req = makeEditRequest(store, rows, first, COLUMN_EDITS.to_addr1, el)
  assert.equal(req.scope, "이 주문을 포함한 합포장 2건에 함께 적용됩니다.")
  assert.deepEqual(req.fields.map(f => f.label), ["우편번호", "주소", "상세주소"])
  assert.equal(req.fields[0].lookup, "주소 검색")
  assert.equal(req.fields[2].focusAfterPick, true)
  assert.equal(req.fields[1].validate(""), validate("to_addr1", ""))
  const picked = req.pick({ postalCode: "01234", street: "새 주소", lot: "지번" })
  applyEdit(store, rows, first, { ...req.values, ...picked })
  assert.deepEqual(store.list().map(draft => draft.uniq).sort(), ["1", "2"])
  assert.equal(editedText(store, rows[1], "to_addr1"), "[01234]새 주소 101호")
  assert.equal(rows[1].to_addr1, "시험시 시험구 1")
})

test("표 편집과 복사가 같은 원본·초안·합포장 범위와 권한을 사용한다", () => {
  const rows = [
    order("1", { order_tel: "000-000-0000", order_htel: "010-1234-5678" }),
    order("2", { bundle_no: "B-1" }), order("3", { bundle_no: "B-1", ord_status: "배송완료" }), order("4"),
  ].map(entity => ({ entity, uid: String(entity.uniq), isSelected: false }))
  const grid = { isOrderList: true, orderEditUnsupported: () => null } as unknown as ErpGrid
  const snap = { rows } as ErpSnapshot
  const s = store()
  const editor = gridEditor(grid, snap, s, gridEditRestriction(grid))
  const [row, mate, locked] = rows
  const cell = editor.at(row, "to_name")
  assert.equal(cell.kind, "inline")
  assert(cell.validate(""))
  assert.equal(cell.value, "시험수령자")
  assert.equal(editor.hint(row, "to_name"), "합포장 2건에 함께 적용됩니다.")
  assert.equal(editor.hint(row, "shop_sale_name"), undefined)
  assert.equal(editor.at(locked, "to_name").kind, "blocked")
  assert.equal(editor.at(row, "to_addr1").kind, "popover")
  assert.equal(editor.at(row, "order_tel").kind, "none")
  assert.equal(editor.copy(row, { key: "order_tel" } as ErpColumn), "010-1234-5678")
  editor.commit(row, "to_name", "새 수령자")
  assert.deepEqual(editor.at(mate, "to_name").change, { original: "시험수령자", value: "새 수령자" })
  assert.equal(editor.copy(mate, { key: "to_name" } as ErpColumn), "새 수령자")
  assert.deepEqual(s.list().map(d => d.uniq).sort(), ["1", "2"])
  assert.equal(row.entity.to_name, "시험수령자")
  grid.orderEditUnsupported = () => "권한 확인"
  const blocked = gridEditor(grid, snap, s, gridEditRestriction(grid)).at(row, "to_name")
  assert.equal(blocked.kind, "blocked")
  assert.equal(blocked.reason, "권한 확인")
  assert.equal(blocked.change?.value, "새 수령자")
})

test("보이는 표에서 입력·조회 중이거나 현재 페이지에 초안이 있을 때만 갱신을 막는다", () => {
  const view = new EventTarget()
  const grid = { isOrderList: true, gridEl: { closest: () => view } } as unknown as ErpGrid
  const row = { uid: "1", entity: order("1"), isSelected: false }
  const snap = { rows: [row], loading: false } as ErpSnapshot
  const s = store()
  const editor = gridEditor(grid, snap, s, null)
  let visible = true
  let warnings = 0
  const listen = (editing: boolean) => editor.guard(() => visible, editing, () => { warnings++ })
  const refresh = () => view.dispatchEvent(new Event(beforeRefresh, { cancelable: true }))
  const stop = listen(false)
  assert(refresh())
  snap.loading = true
  assert(!refresh())
  assert.equal(warnings, 0)
  snap.loading = false
  s.set([order("2")], "shop_opt_name", "수정")
  assert(refresh())
  editor.commit(row, "shop_opt_name", "변경")
  assert(!refresh())
  visible = false
  assert(refresh())
  visible = true
  stop?.()
  assert(refresh())
  editor.commit(row, "shop_opt_name", "기본")
  const stopInput = listen(true)
  assert(!refresh())
  stopInput?.()
  assert.equal(warnings, 2)
})
