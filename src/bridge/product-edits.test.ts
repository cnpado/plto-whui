import { test } from "node:test"
import assert from "node:assert/strict"
import { productCell, changeProduct, checkSheetProducts, productGroups, productPayload, saveProducts, saveSheetProducts, type ProductDrafts } from "./product-edits"
import { validateField } from "./product-fields"

const ctx = { account: "1:2", tab: 0, stock: 1 }
const products = () => ["Z000", "A001", "A001"].map((shop_cd, i) => ({
  sol_no: 1, ol_shop_no: i + 10, sale_no: 7, shop_cd, shop_id: i ? "demo-" + i : "",
  shop_sale_name: "테스트", sale_price: 40000, cost_price: 20000, supply_price: 26000, street_price: 50000,
  sale_status: i ? "판매중" : "", curr_cd: "KRW", selected: i === 2,
}))

test("마스터·하위 상품은 같은 그룹이라도 각각 한 행과 수정할 필드만 지정한다", () => {
  const rows = products()
  let drafts = changeProduct(new Map(), rows[0], ctx, "shop_sale_name", "새 이름")
  drafts = changeProduct(drafts, rows[1], ctx, "sale_price", "42,000")
  drafts = changeProduct(drafts, rows[1], ctx, "supply_price", "27000")
  const [master, child] = productGroups(drafts).map(g => productPayload(g, rows, ctx))
  assert.equal(master.shop_sale_name, "새 이름")
  assert.equal(master.shop_sale_name_yn, true)
  assert.equal(master.sale_price_yn, undefined)
  assert.equal(child.shop_sale_name_yn, undefined)
  assert.equal(child.sale_operator, "fix")
  assert.equal(child.sale_modification, "won")
  assert.equal(child.sale_price, "42000")
  assert.equal(child.supply_price, "27000")
  assert.equal(child.cost_price_yn, undefined)
  for (const [i, data] of [master, child].entries()) {
    const list = data.ol_product_list as typeof rows
    assert.equal(list.length, 1)
    assert.equal(list[0].ol_shop_no, 10 + i)
    assert.equal(list[0].selected, undefined)
  }
  assert.equal(rows[1].sale_price, 40000)
})

test("일반 탭에서 해외·단일 상품과 잘못된 값은 거부하고 원래 가격을 입력하면 초안을 제거한다", () => {
  const [row] = products()
  for (const e of [{ ...row, curr_cd: "USD" }, { ...row, std_ol_yn: 1 }, { ...row, ol_shop_no: 0 }])
    assert.equal(changeProduct(new Map(), e, ctx, "sale_price", "9000").size, 0)
  for (const [key, text] of [["sale_price", "-1"], ["shop_sale_name", "#"], ["c_sale_cd", "test"]])
    assert.equal(changeProduct(new Map(), row, ctx, key, text).size, 0)
  const drafts = changeProduct(new Map(), row, ctx, "sale_price", "0")
  assert.equal(productPayload(productGroups(drafts)[0], [row], ctx).sale_price, "0")
  assert.equal(changeProduct(drafts, row, ctx, "sale_price", "40,000").size, 0)
})

test("단일상품은 단일 탭에서만 저장하고 해외상품명은 가격 수정 없이 보낸다", () => {
  const single = { ...ctx, tab: 1, single: true }
  const row = { ...products()[1], std_ol_yn: 1 }
  const [group] = productGroups(changeProduct(new Map(), row, single, "sale_price", "12000"))
  assert.equal(productPayload(group, [row], single).std_ol_yn, true)
  assert.throws(() => productPayload(group, [row], ctx))
  const foreign = { ...products()[1], curr_cd: "USD" }
  const overseas = { ...ctx, tab: 2, global: true }
  assert.equal(changeProduct(new Map(), foreign, overseas, "sale_price", "3000").size, 0)
  const [named] = productGroups(changeProduct(new Map(), foreign, overseas, "shop_sale_name", "New"))
  const payload = productPayload(named, [foreign], overseas)
  assert.equal(payload.is_global_prod, true)
  assert.equal(payload.sale_price_yn, undefined)
  assert.equal(payload.shop_sale_name, "New")
})

test("SKU 저장은 해당 SKU와 배송처에만 적용하고 변경한 칸을 다시 확인한다", async () => {
  const sku = { ...ctx, sku: true }
  const row = { sol_no: 1, prod_no: 12, sku_cd: "ABC", depot_no: 3, prod_name: "원본", brand: "기존", curr_cd: "KRW", sale_price: 3900 }
  const drafts = changeProduct(changeProduct(new Map(), row, sku, "prod_name", "신규"), row, sku, "sale_price", "4,900")
  const [group] = productGroups(drafts)
  assert.throws(() => productPayload(group, [{ ...row, depot_no: 4 }], sku))
  assert.throws(() => productPayload(group, [row], { ...sku, prices: false }))
  assert.throws(() => productPayload(group, [row], ctx))
  assert.equal(changeProduct(new Map(), row, sku, "sku_cd", "new").size, 0)
  assert(validateField("prod_name", "한".repeat(51)))
  assert(validateField("brand", "a".repeat(41)))
  const result = await saveProducts(drafts, {
    current: () => ({ rows: [row], ctx: sku }),
    reload: async () => {},
    send: async payload => {
      assert.deepEqual(payload, {
        prod_nos: [12], change_data: { prod_name: "신규", sale_price: 4900 },
        prod_online_set_yn: false, same_depot_no_check_list: [{ prod_no: 12, depot_no: 3 }],
      })
      Object.assign(row, payload.change_data)
    },
  })
  assert.deepEqual([...result.verified], ["12"])
})

test("계정·식별자·상태·원본이 바뀌거나 행이 사라지거나 중복되면 전송하지 않는다", () => {
  const row = products()[1]
  const [group] = productGroups(changeProduct(new Map(), row, ctx, "cost_price", "12000"))
  for (const list of [[], [row, row], [{...row, shop_id:"other"}], [{...row, cost_price: 5}], [{...row, sale_status:"종료대기"}]])
    assert.throws(() => productPayload(group, list, ctx))
  assert.throws(() => productPayload(group, [row], {...ctx, account: "1:3"}))
})

test("사전 조회에서 충돌한 행을 건너뛰고 저장 후 값이 확인된 행만 완료 처리한다", async () => {
  const rows = products()
  let drafts: ProductDrafts = new Map()
  for (const row of rows) drafts = changeProduct(drafts, row, ctx, "street_price", "53000")
  let loads = 0
  let sends = 0
  const report = await saveProducts(drafts, {
    reload: async () => { if (++loads === 1) rows[0].street_price = 50001; else rows[1].street_price = 53000 },
    current: () => ({ rows, ctx }),
    send: async () => { sends++ },
  })
  assert.equal(sends, 2)
  assert.equal(loads, 2)
  assert.deepEqual([...report.verified], ["11"])
  assert.equal(report.issues.length, 2)
})

test("응답 오류는 재시도 없이 중단하고 성공을 확인한 앞 행만 정리한다", async () => {
  const rows = products()
  let drafts: ProductDrafts = new Map()
  for (const row of rows) drafts = changeProduct(drafts, row, ctx, "cost_price", "11000")
  let sends = 0
  const report = await saveProducts(drafts, {
    reload: async () => {},
    current: () => ({ rows, ctx }),
    send: async () => { if (++sends === 2) throw new Error("응답 없음"); rows[0].cost_price = 11000 },
  })
  assert.equal(sends, 2)
  assert.deepEqual([...report.verified], ["10"])
  assert(report.issues[0].includes("응답 없음"))
})

test("상품 표에서 저장한 뒤 응답이 사라지면 보낸 상품만 조회하고 다시 보내지 않는다", async () => {
  const rows = products()
  const sent: string[] = []
  let drafts: ProductDrafts = new Map()
  for (const row of rows) drafts = changeProduct(drafts, row, ctx, "cost_price", "11000")
  const io = {
    reload: async () => {},
    current: () => ({ rows, ctx }),
    send: async (_data: unknown, id: string) => {
      sent.push(id)
      rows[Number(id) - 10].cost_price = 11000
      if (id === "11") throw Error("응답 없음")
    },
  }
  const first = await saveSheetProducts(drafts, io)
  assert.deepEqual([...first.verified], ["10"])
  assert.deepEqual([...first.pending], ["11"])
  const empty = await checkSheetProducts(drafts, first.pending, { ...io, current: () => ({ rows: [], ctx }) })
  assert.deepEqual([...empty.pending], ["11"])
  const other = await checkSheetProducts(drafts, first.pending, { ...io, current: () => ({ rows, ctx: { ...ctx, tab: 3 } }) })
  assert.deepEqual([...other.pending], ["11"])
  const done = await checkSheetProducts(drafts, first.pending, io)
  assert.deepEqual([...done.verified], ["11"])
  assert.equal(done.pending.size, 0)
  assert.deepEqual(sent, ["10", "11"])
})

test("상품 표의 저장 전 조회 실패, 보낸 뒤 조회 실패와 확인된 다른 값을 구분한다", async () => {
  const rows = products()
  const drafts = changeProduct(new Map(), rows[0], ctx, "cost_price", "11000")
  let sent = 0
  let load = 0
  const io = {
    current: () => ({ rows, ctx }), send: async () => { sent++ },
    reload: async () => { if (++load !== 2) throw Error("조회 실패") },
  }
  assert.equal((await saveSheetProducts(drafts,io)).pending.size,0)
  assert.equal(sent,0)
  const lost = await saveSheetProducts(drafts,io)
  assert.deepEqual([...lost.pending], ["10"])
  assert.deepEqual([...(await checkSheetProducts(drafts,lost.pending,io)).pending], ["10"])
  const other = await checkSheetProducts(drafts,lost.pending,{...io,reload:async()=>{}})
  assert.equal(other.pending.size,0)
  assert.equal(other.verified.size,0)
  assert(other.issues[0].includes("다릅니다"))
  assert.equal(sent,1)
})

test("상품 표는 같은 판매처·원본의 초안만 보여 주고 보류 중이거나 권한이 없는 가격은 편집하지 않는다", () => {
  let drafts: ProductDrafts = new Map()
  const row = { entity: products()[1], uid: "가상-1", isSelected: false }
  const cell = (pending?: Set<string>, context = { ...ctx, prices: true }) =>
    productCell(row, "sale_price", context, drafts, pending, update => { drafts = update(drafts) })
  const initial = cell()
  assert(initial)
  assert.equal(initial.value, "40,000")
  assert(initial.validate("-1"))
  initial.commit("43000")
  assert.equal(cell()?.value, "43,000")
  assert.equal(row.entity.sale_price, 40000)
  assert.equal(cell(new Set(["11"])), null)
  assert.equal(cell(undefined, { ...ctx, prices: false }), null)
  row.entity.shop_id = "다른 판매처"
  assert.equal(cell(), null)
  row.entity.shop_id = "demo-1"
  row.entity.sale_price = 41000
  assert.equal(cell(), null)
})
