import { test } from "node:test"
import assert from "node:assert/strict"
import { changeProduct, checkSheetProducts, saveSheetProducts, type ProductDrafts } from "@/bridge/product-edits"
import { productScope, submitProducts } from "./product-submission"

const ctx = { account:"1:2", tab:0, stock:1 }
const rows = () => [11,12,13].map(id => ({
  sol_no:1, ol_shop_no:id, shop_cd:"A001", shop_id:"shop" + id, sale_no:1, curr_cd:"KRW",
  sale_status:"판매중", shop_sale_name:"시험 상품", sale_price:40000, cost_price:20000,
}))

test("중간에 응답이 끊겨도 이미 보낸 상품은 모든 칸을 잠그고 나머지만 저장한다", async () => {
  const data = rows()
  let drafts: ProductDrafts = new Map()
  for (const row of data) drafts = changeProduct(drafts, row, ctx, "cost_price", "15000")
  drafts = changeProduct(drafts, data[1], ctx, "sale_price", "30000")
  const sent: string[] = []
  const io = {
    current: () => ({ rows:data, ctx }), reload:async () => {},
    send:async (_: unknown, id: string) => {
      sent.push(id)
      data[Number(id)-11].cost_price = 15000
      if (id === "12") {
        data[1].sale_price = 30000
        throw Error("응답 없음")
      }
    },
  }
  const grid = {
    saveProductDrafts: (items: ProductDrafts) => saveSheetProducts(items, io),
    checkProductDrafts: (items: ProductDrafts, ids: ReadonlySet<string>) => checkSheetProducts(items, ids, io),
  }
  const first = await submitProducts(productScope(drafts), "save", grid)
  assert.deepEqual([...first.verified], ["11"])
  assert.deepEqual([...first.pending], ["12"])
  drafts = new Map([...drafts].filter(([,item]) => !first.verified.has(item.id)))
  const scope = productScope(drafts, first.pending)
  assert.deepEqual([...scope.waiting.keys()], ["12:cost_price","12:sale_price"])
  assert.deepEqual([...scope.editable.keys()], ["13:cost_price"])
  const next = await submitProducts(scope, "save", grid)
  assert.deepEqual([...next.verified], ["13"])
  assert.deepEqual([...next.pending], ["12"])
  const after = productScope(scope.waiting, next.pending)
  await submitProducts(after, "save", grid)
  const checked = await submitProducts(after, "check", grid)
  assert.deepEqual([...checked.verified], ["12"])
  assert.equal(checked.pending.size, 0)
  assert.deepEqual(sent, ["11","12","13"])
})

test("다른 상품의 응답까지 없으면 미확인 상품을 합치고 조회 실패에도 유지한다", async () => {
  const data = rows()
  let drafts: ProductDrafts = new Map()
  for (const row of data) drafts = changeProduct(drafts, row, ctx, "sale_price", "30000")
  const grid = {
    saveProductDrafts: async (items: ProductDrafts) => {
      assert.deepEqual([...items.keys()], ["12:sale_price","13:sale_price"])
      return { verified:new Set<string>(), issues:["저장 응답 없음"], pending:new Set(["12"]) }
    },
    checkProductDrafts: async () => { throw Error("조회 실패") },
  }
  const before = new Set(["11"])
  const next = await submitProducts(productScope(drafts, before), "save", grid)
  assert.deepEqual([...before], ["11"])
  assert.deepEqual([...next.pending], ["11","12"])
  const after = productScope(drafts, next.pending)
  assert.deepEqual([...after.editable.keys()], ["13:sale_price"])
  const failed = await submitProducts(after, "check", grid)
  assert.deepEqual([...failed.pending], ["11","12"])
  assert.deepEqual(failed.issues, ["조회 실패"])
})
