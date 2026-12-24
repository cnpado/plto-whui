import { test } from "node:test"
import assert from "node:assert/strict"
import { ErpGrid, memoTarget } from "./erp-grid"

test("같은 번호라도 주문·쇼핑몰 상품·SKU 메모의 조회와 등록 대상을 구분한다", () => {
  assert.deepEqual(memoTarget(42,"uniq"),{uniq:42,memo_code:"uniq",memo_type:"ord"})
  assert.deepEqual(memoTarget(42,"ol_shop_no"),{uniq:42,memo_code:"ol_shop_no",memo_type:"ol_shop"})
  assert.deepEqual(memoTarget(42,"prod_no"),{uniq:42,memo_code:"prod_no",memo_type:"prod"})
  assert.throws(()=>memoTarget(undefined,"ol_shop_no"))
})

function fixture(view: string, path: string) {
  const request = { requestUrl: "/app/" + path }
  const native = { options: { externalRequestOptions: request } }
  const page = { grid: native, tabIndex: 1, isSingleProd: true, isGlobalProd: false, editProds() {}, modifyProdModal() {} }
  const permission = {
    order: { use_yn: true, roles: { editColumn: true } },
    online: { use_yn: true, roles: { editProd: true } },
    stock: { use_yn: true, roles: { editStock: true } },
  }
  const services: Record<string, unknown> = {
    userInfo: { user: { sol_no: 1, user_m_no: 2 }, permission },
    $rootScope: { deliveryUser: false },
    shipmentModel: { updateOrder: () => "/app/order/list-info editedList shop_sale_name shop_opt_name to_htel to_tel to_zipcd to_addr1 to_addr2" },
    productModel: { changeProdInfo: () => "PATCH /app/stock/base-batch" },
    onlineProductModel: { editBatch: () => "PATCH /app/product/online/batch" },
  }
  const grid: ErpGrid = Reflect.construct(ErpGrid, [
    { getAttribute: () => "domestic" },
    { closest: () => ({ getAttribute: () => view }) },
    { appScope: { domestic: native, $parent: { ...page, pageData: {} } } },
    { get: (name: string) => services[name] },
  ])
  grid.isOrderList = view.startsWith("main.order_shipment_")
  return { grid, permission, request }
}

test("신규·출고·전체 주문은 동일한 주문 API와 권한을 요구하며 정산 표는 제외한다", () => {
  for (const name of ["order", "unstoring", "integrated"]) {
    const { grid, permission, request } = fixture("main.order_shipment_" + name + "_list", "order/list")
    assert.equal(grid.orderEditUnsupported(), null)
    permission.order.roles.editColumn = false
    assert(grid.orderEditUnsupported())
    permission.order.roles.editColumn = true
    request.requestUrl = "/app/order/other"
    assert(grid.orderEditUnsupported())
  }
  assert(fixture("main.calculate_order_list", "order/list").grid.orderEditUnsupported())
})

test("SKU와 쇼핑몰 상품은 각 화면의 조회 경로와 수정 권한을 따로 확인한다", () => {
  const sku = fixture("main.prod_product_list", "stock/base/list")
  const single = fixture("main.online_product_list", "product/online/list")
  assert.equal(sku.grid.productContext()?.sku, true)
  assert.equal(single.grid.productContext()?.single, true)
  assert(sku.grid.productEditScope() !== single.grid.productEditScope())
  sku.permission.stock.roles.editStock = false
  single.permission.online.roles.editProd = false
  assert.equal(sku.grid.productContext(), null)
  assert.equal(single.grid.productContext(), null)
  assert.equal(fixture("main.prod_set_list", "stock/base/list").grid.productContext(), null)
})

test("날짜 표시는 값이 그대로면 다시 변환하지 않고, ERP가 값을 제자리에서 바꾸면 새로 변환한다", () => {
  let calls = 0
  const services: Record<string, unknown> = {
    $interpolate: () => (ctx: { v: unknown }) => { calls++; return "표시 " + ctx.v },
  }
  const grid: ErpGrid = Reflect.construct(ErpGrid, [{}, {}, { appScope: {} }, { get: (name: string) => services[name] }])
  const row = { entity: { wdate: "2026-12-24", price: 1 } } as unknown as Parameters<ErpGrid["plainValue"]>[0]
  const col = (key: string, cellFilter: string) => ({ key, cellFilter }) as Parameters<ErpGrid["plainValue"]>[1]
  assert.equal(grid.plainValue(row, col("wdate", "dateValid")), "표시 2026-12-24")
  assert.equal(grid.plainValue(row, col("wdate", "dateValid")), "표시 2026-12-24")
  assert.equal(calls, 1)
  row.entity.wdate = "2026-12-25"
  assert.equal(grid.plainValue(row, col("wdate", "dateValid")), "표시 2026-12-25")
  assert.equal(calls, 2)
  grid.plainValue(row, col("price", "number"))
  grid.plainValue(row, col("price", "number"))
  assert.equal(calls, 4)
})

test("주소 검색은 ERP 창에서 고른 우편번호와 주소를 돌려주고, 취소와 열기 실패를 구분한다", async () => {
  const globals = globalThis as unknown as Record<string, unknown>
  const previous = globals.document
  globals.document = { querySelector: () => null }
  try {
    const search = (result: () => Promise<unknown>) => {
      const opened: unknown[][] = []
      const common = { openModal: (...args: unknown[]) => { opened.push(args); return { result: result(), rendered: Promise.resolve() } } }
      const scope = { $evalAsync: (fn: () => void) => fn(), $applyAsync: (fn: () => void) => fn(), $apply: (fn: () => void) => fn(), $root: {} }
      const grid: ErpGrid = Reflect.construct(ErpGrid, [{}, {}, { appScope: scope }, { get: (name: string) => name === "commonSVC" ? common : scope }])
      return { opened, done: grid.searchAddress() }
    }
    const picked = search(async () => ({ zipNo: "00001", roadAddr: "시험시 시험로 1" }))
    assert.deepEqual(await picked.done, { zip: "00001", address: "시험시 시험로 1" })
    assert.equal(picked.opened[0][2], "ptguiZipcodeCtrl")
    assert.equal(await search(() => Promise.reject(undefined)).done, null)
    assert.equal(await search(() => Promise.reject("escape key press")).done, null)
    await assert.rejects(search(() => Promise.reject({ status: 404 })).done, /열지 못했습니다/)
    await assert.rejects(search(async () => ({})).done, /읽지 못했습니다/)
  } finally {
    globals.document = previous
  }
})
