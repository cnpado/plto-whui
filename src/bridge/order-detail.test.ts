import assert from "node:assert/strict"
import { test } from "node:test"
import type { ErpGrid, ErpRow } from "./erp-grid"
import { takeDetailTarget, watchDetailOpen } from "./detail-target"
import { installTakeover, type Takeover } from "./modal-takeover"
import { dateText, orderDetailSource, readDetailRequest, readExtra, readOrderDetail } from "./order-detail"

const access = { price: true, cost: true, stock: true, depots: [{ code: 7, warehouse_name: "1창고" }], carriers: [{ carr_no: 4, carr_name: "예시택배" }] }
const order = {
  uniq: 11, ord_status: "신규주문", shop_name: "예시몰", shop_id: "demo", shop_ord_no: "D-1", shop_sale_name: "키보드", sale_cnt: 2,
  sales: "30,000", pay_amt: 28000, sku_cd: "K1;K2", prod_name: "키보드 본체", pack_unit: 1, depot_no: "7", carr_no: "4",
  to_zipcd: "00000", to_addr1: "가상시 1", to_addr2: "2호", ship_plan_date: "0000-00-00 00:00:00", wdate: "2026-12-01 10:00:00",
}
const detail = {
  order_data: [order, { ...order, pack_unit: 2 }],
  ord_opt_list: [{ ord_opt_seq: 1, sale_price: 5000, pack_unit: 1 }, { ord_opt_seq: 1, sale_price: 1000, pack_unit: 2 }],
  prod_list: [{ ord_opt_seq: 2, ord_opt_name: "손목 받침", opt_sale_cnt: 3, sku_cd: "W1", prod_name: "받침", pack_unit: 1, sale_price: 2000 }],
}

test("주문 상세의 수량, 판매가, 배송 값을 ERP와 같은 규칙으로 정리한다", () => {
  const d = readOrderDetail(detail, access)
  assert.equal(d.shop, "예시몰(demo)")
  assert.deepEqual([d.sku?.code, d.sku?.members, d.sku?.perOrder, d.sku?.total], ["K1", ["K1", "K2"], 3, 6])
  // 본품 (5000 + 1000×2) × 2 + 옵션 2000 × 3
  assert.deepEqual(d.price, { sales: 30000, paid: 28000, discount: 0, sale: 20000 })
  assert.deepEqual([d.options.length, d.options[0].sku?.total], [1, 3])
  assert.deepEqual([d.delivery.carrier, d.delivery.depot, d.receiver.address], ["예시택배", "1창고", "[00000] 가상시 1 2호"])
  assert.deepEqual(d.dates, [["주문수집일", "2026-12-01 10:00:00"]])
})

test("권한과 재고 사용 여부에 따라 금액과 SKU를 숨기고 끝난 클레임은 0으로 보인다", () => {
  const limited = readOrderDetail(detail, { price: false, cost: false, stock: false })
  assert.deepEqual([limited.price, limited.cost, limited.sku], [undefined, undefined, undefined])
  const closed = readOrderDetail({ ...detail, order_data: [{ ...order, ord_status: "취소완료", sku_cd: "" }] }, access)
  assert.deepEqual([closed.product.count, closed.price?.sales, closed.price?.sale, closed.sku], [0, 0, 0, null])
  assert.throws(() => readOrderDetail({ order_data: [] }, access))
})

test("세트 주문은 대표 상품 행을 쓴다", () => {
  const set = { ...order, set_no: 9, set_cd: "S1", set_name: "사무용 세트", set_sale_price: 10000, set_pack_unit: 1, main_prod_no: 2 }
  const d = readOrderDetail({ order_data: [{ ...set, prod_no: 1, to_name: "아님" }, { ...set, prod_no: 2, to_name: "예시" }] }, access)
  assert.deepEqual([d.sku?.set, d.sku?.code, d.sku?.name, d.receiver.name, d.price?.sale], [true, "S1", "사무용 세트", "예시", 20000])
})

test("추가 항목의 목록형 값은 이름으로 바꾸고 묶음 제목을 붙인다", () => {
  assert.deepEqual(readExtra([
    { addcol_type: 1, col_name: "pa_addcol_포장", col_val: "2", enum_data: "1||일반 ^ 2||선물" },
    { addcol_type: 1, col_name: "pa_addcol_메모", col_val: null },
  ], [{ col_type: 1, list_name: "출고" }]), [{ title: "출고", items: [["포장", "선물"], ["메모", ""]] }])
  assert.equal(dateText("0000-00-00 00:00:00"), "")
})

function fixture(root = {}) {
  const native: unknown[][] = []
  const sent: unknown[] = []
  const answers: Record<string, any> = {
    commonSVC: { openModal: (...a: unknown[]) => { native.push(a); return { result: Promise.resolve("success") } } },
    shipmentModel: { load: async (p: unknown) => { sent.push(p); return { data: detail } } },
    userInfo: {}, $rootScope: { $apply: (fn: () => void) => fn(), user_profile: { sol_stock: 1, sol_ser: "addcol" }, ...root },
    $q: { when: (v: unknown) => Promise.resolve(v), defer: () => {
      let resolve!: (v: unknown) => void, reject!: (e: unknown) => void
      const promise = new Promise((a, b) => { resolve = a; reject = b })
      return { promise, resolve, reject }
    } },
  }
  return { native, sent, answers, services: { get: (name: string) => answers[name] } }
}
const TEMPLATE = "views/order/shipment/detail.html"

test("표시 규칙이 다른 상세는 ERP 창에 맡긴다", () => {
  const { services } = fixture()
  const read = (data: object, template = TEMPLATE, s = services) => readDetailRequest({ uniq: 11, fromPage: "order", ...data }, template, s)
  assert.deepEqual(read({}), { kind: "detail", uniq: "11", subSolution: 0, page: "order", depots: [] })
  for (const data of [{ isGiftRow: true }, { isFulfillment: true }, { tab: 1 }, { uniq: "" }]) assert.equal(read(data), null)
  assert.equal(read({}, "views/order/shipment/fulfillment_detail.html"), null)
  assert.equal(read({}, TEMPLATE, fixture({ isDivisibleSol: true }).services), null)
})

test("표에서 연 주문만 새 상세로 열고 플토 창으로 넘기면 그 결과를 돌려준다", async () => {
  const globals = globalThis as unknown as Record<string, unknown>
  const names = ["document", "window", "MutationObserver"]
  const before = names.map((n) => Object.getOwnPropertyDescriptor(globalThis, n))
  const set = (name: string, value: unknown) => Object.defineProperty(globals, name, { configurable: true, value })
  set("document", { documentElement: { hasAttribute: () => true }, body: {} })
  set("window", { setTimeout: () => 1, clearTimeout() {}, addEventListener() {}, removeEventListener() {} })
  set("MutationObserver", class { observe() {} disconnect() {} })
  try {
    const { services, native, answers, sent } = fixture()
    const opened: Takeover[] = []
    installTakeover(services, () => true, (t) => opened.push(t))
    const args = ["full", { data: { uniq: 11, fromPage: "order" } }, "OrderShipmentDetailCtrl", TEMPLATE]
    answers.commonSVC.openModal(...args)
    assert.deepEqual([native.length, opened.length], [1, 0])

    const row = { entity: { uniq: 11, sol_no: 1 } } as unknown as ErpRow
    watchDetailOpen({ isOrderList: true } as unknown as ErpGrid, row, false)
    const modal = answers.commonSVC.openModal(...args)
    const request = opened[0].request
    assert.equal(request.kind === "detail" && request.target.row, row)
    assert.equal(takeDetailTarget("11"), undefined)
    if (request.kind !== "detail") return
    const source = orderDetailSource(services, request)
    assert.deepEqual(source.access, { price: true, extra: true, editable: true })
    assert.equal((await source.load("11")).number, "D-1")
    assert.deepEqual(sent, [{ uniq: ["11"], sub_sol_no: 0 }])

    opened[0].native()
    assert.equal(await modal.result, "success")
    assert.deepEqual(native[1], args)
    assert.equal(takeDetailTarget("11")?.row, row)
  } finally {
    names.forEach((n, i) => before[i] ? Object.defineProperty(globalThis, n, before[i]!) : delete globals[n])
  }
})
