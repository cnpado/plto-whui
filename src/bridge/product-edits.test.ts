import { test } from "node:test"
import assert from "node:assert/strict"
import { changeProduct, productGroups, productPayload, saveProducts, type ProductDrafts } from "./product-edits"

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

test("해외·단일 상품과 잘못된 값은 거부하고 원래 가격을 입력하면 초안을 제거한다", () => {
  const [row] = products()
  for (const e of [{ ...row, curr_cd: "USD" }, { ...row, std_ol_yn: 1 }, { ...row, ol_shop_no: 0 }])
    assert.equal(changeProduct(new Map(), e, ctx, "sale_price", "9000").size, 0)
  for (const [key, text] of [["sale_price", "-1"], ["shop_sale_name", "#"], ["c_sale_cd", "test"]])
    assert.equal(changeProduct(new Map(), row, ctx, key, text).size, 0)
  const drafts = changeProduct(new Map(), row, ctx, "sale_price", "0")
  assert.equal(productPayload(productGroups(drafts)[0], [row], ctx).sale_price, "0")
  assert.equal(changeProduct(drafts, row, ctx, "sale_price", "40,000").size, 0)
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
