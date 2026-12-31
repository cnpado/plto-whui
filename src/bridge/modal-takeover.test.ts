import assert from "node:assert/strict"
import { test } from "node:test"
import { holdOrders, installTakeover, instructOrders, readRequest, type HoldRequest, type InstructRequest, type Takeover } from "./modal-takeover"

const failure = (promise: Promise<unknown>): Promise<any> => promise.then(() => assert.fail("실패해야 한다"), (e) => e)
const defer = () => {
  let resolve!: (v: unknown) => void, reject!: (e: unknown) => void
  const promise = new Promise((a, b) => { resolve = a; reject = b })
  return { promise, resolve, reject }
}
const orders = [{ uniq: "1", bundle_no: "B1" }, { uniq: "2", bundle_no: "B2" }]

function fixture(respond: (name: string, data: unknown) => unknown = () => ({ data: "success" })) {
  const native: unknown[][] = []
  const sent: [string, any][] = []
  const toasts: unknown[][] = []
  const call = (name: string) => (data: unknown) => { sent.push([name, data]); return respond(name, data) }
  const services: Record<string, any> = {
    commonSVC: { openModal: (...args: unknown[]) => { native.push(args); return "native" }, showToaster: (...a: unknown[]) => toasts.push(a) },
    shipmentModel: { orderHold: call("hold"), deliveryInstruction: call("instruct") },
    $rootScope: { $apply: (fn: () => void) => fn(), user_profile: { sol_stock: 1 } },
    $q: { defer, when: (v: unknown) => Promise.resolve(v) },
  }
  return { native, sent, toasts, common: services.commonSVC, services: { get: (name: string) => services[name] } }
}

test("맡은 창만 새 화면으로 열고 선택과 취소를 ERP 창과 같은 결과로 돌려준다", async () => {
  const { native, common, services } = fixture()
  const opened: Takeover[] = []
  let on = true
  installTakeover(services, () => on, (t) => opened.push(t))
  installTakeover(services, () => on, () => assert.fail("두 번 잇지 않는다"))
  const open = (ctrl: string, data: unknown = { selectList: orders }) => common.openModal("", { data }, ctrl, "x.html")

  const hold = open("orderHoldCtrl")
  assert.deepEqual(opened[0].request, { kind: "hold", status: "출고보류", orders })
  opened[0].finish("success")
  opened[0].cancel()
  assert.equal(await hold.result, "success")

  const zip = open("ptguiZipcodeCtrl", undefined)
  opened[1].cancel()
  assert.equal(await failure(zip.result), "cancel")
  assert.equal(native.length, 0)

  assert.equal(open("OrderShipmentDetailCtrl"), "native")
  assert.equal(open("orderHoldCtrl", { selectList: [] }), "native")
  assert.equal(open("orderHoldCtrl", { selectList: orders, changeStatus: "다른 상태" }), "native")
  on = false
  assert.equal(open("orderHoldCtrl"), "native")
  assert.equal(opened.length, 2)
})

test("마스터상품 저장은 한 상품을 고칠 때만 맡고 연결된 상품을 읽는다", async () => {
  const { services } = fixture()
  const read = (data: object, results: unknown = [{ ol_shop_no: 1 }]) =>
    readRequest("EditMasterProdCtrl", { slaveProdList: () => Promise.resolve({ data: { results } }), data }, services)
  assert.equal(read({ edit_single_prod: false }), null)
  assert.equal(read({ edit_single_prod: true, forceOptionOnly: true }), null)
  assert.equal(read({ edit_single_prod: true, catalogSlaves: [{}] }), null)
  assert.equal(readRequest("EditMasterProdCtrl", { data: { edit_single_prod: true } }, services), null)
  const request = read({ edit_single_prod: true, catalogSlaves: [] })
  if (request?.kind !== "master") return assert.fail("맡아야 한다")
  assert.equal(request.depot, false)
  assert.deepEqual(await request.load(), [{ ol_shop_no: 1 }])
  const empty = readRequest("EditMasterProdCtrl", { slaveProdList: () => Promise.resolve({}), data: { edit_single_prod: true } }, services)
  if (empty?.kind !== "master") return assert.fail("맡아야 한다")
  await failure(empty.load())
})

test("보류는 ERP 창과 같은 값을 보내고 success가 아니면 실패로 본다", async () => {
  const request: HoldRequest = { kind: "hold", status: "주문보류", orders }
  const ok = fixture()
  await holdOrders(ok.services, request, " 재고 확인 ")
  assert.deepEqual(ok.sent, [["hold", { bundle_codes: ["B1", "B2"], uniqList: ["1", "2"], holdReason: "재고 확인", status: "주문보류" }]])
  assert.equal(ok.toasts.length, 1)

  const bad = fixture(() => ({ data: "fail" }))
  assert.equal(/실패/.test((await failure(holdOrders(bad.services, request, ""))).notice), true)
  assert.equal(bad.toasts.length, 0)
  for (const status of [0, -1, 408, 502]) {
    const lost = fixture(() => Promise.reject({ status, data: { messages: ["연결 오류"] } }))
    assert.equal((await failure(holdOrders(lost.services, request, ""))).result, "unknown")
  }
  assert.equal((await failure(holdOrders(fixture(() => ({})).services, request, ""))).result, "unknown")
  // 로그인이 갱신되면 ERP가 이유 없이 거부하고 직접 안내한다.
  assert.equal((await failure(holdOrders(fixture(() => Promise.reject()).services, request, ""))).notice, null)
  assert.equal(/확인하지 못했습니다/.test((await failure(holdOrders(fixture(() => Promise.reject({ status: -1 })).services, request, ""))).notice), true)
})

test("출고지시는 받은 조건을 그대로 보내고 마지막 선택을 ERP와 같은 자리에 기억한다", async () => {
  const globals = globalThis as unknown as Record<string, unknown>
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  const saved = new Map<string, string>([["orderUnstoreSettings", '{"auto_bundle":true,"use_yn":true}']])
  Object.defineProperty(globals, "localStorage", { configurable: true, value: { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) } })
  try {
    const { services, sent } = fixture()
    const data = { count: 2, shopType: "domestic", all: false, uniqList: ["1", "2"], sdate: "2026-12-01" }
    const request = readRequest("OrderShipmentOrderUnstoringCtrl", { data }, services) as InstructRequest
    assert.deepEqual(request, { kind: "instruct", count: 2, all: false, canBundle: true, stock: true, saved: { bundle: true, remember: true }, data })
    await instructOrders(services, request, { bundle: false, remember: false })
    assert.deepEqual(sent, [["instruct", { ...data, auto_bundle: false }]])
    assert.deepEqual(JSON.parse(saved.get("orderUnstoreSettings")!), { auto_bundle: false, use_yn: false })
    assert.deepEqual((readRequest("OrderShipmentOrderUnstoringCtrl", { data: { ...data, shopType: "global" } }, services) as InstructRequest).canBundle, false)
    assert.equal(readRequest("OrderShipmentOrderUnstoringCtrl", { data: { ...data, count: undefined } }, services), null)
    for (const [data, result] of [["fail", "rejected"], [null, "unknown"]]) {
      const incomplete = fixture(() => ({ data }))
      assert.equal((await failure(instructOrders(incomplete.services, request, request.saved))).result, result)
      assert.equal(incomplete.toasts.length, 0)
    }
    const failed = fixture(() => Promise.reject({ data: { messages: ["출고할 수 없는 주문"] } }))
    assert.equal((await failure(instructOrders(failed.services, request, request.saved))).notice, "출고할 수 없는 주문")
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous)
    else delete globals.localStorage
  }
})
