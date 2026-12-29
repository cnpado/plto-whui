/* 가격 일괄 조정 시험. 상품과 계정은 모두 지어낸 것이고 저장 요청은 보내지 않는다. */
import { test } from "node:test"
import assert from "node:assert/strict"
import { findPriceProducts, loadPriceProducts, priceSelection, savePriceProducts, type PriceIO } from "./price-products"

type Entity = Record<string, unknown>
const row = (sale_no: number, ol_shop_no: number, shop_cd: string, extra: Entity = {}): Entity => ({
  sol_no: 1, sale_no, ol_shop_no, shop_cd, shop_id: shop_cd === "Z000" ? "" : "demo", shop_name: shop_cd, shop_sale_name: "상품" + sale_no,
  sale_price: 10000, sale_status: "판매중", curr_cd: "KRW", std_ol_yn: shop_cd === "Z000" ? null : /^A00/.test(shop_cd) ? 1 : 0, ...extra,
})

function erp(rows: Entity[]) {
  const sent: Entity[] = [], queries: Entity[] = []
  const state = { account: "1:2", reject: 0, ignoreFilter: false }
  const io: PriceIO = {
    context: () => ({ account: state.account, tab: 3, stock: 1, prices: true }),
    wait: async () => {},
    list: async q => {
      queries.push(q)
      const wanted = q.multi_type === "sale_no" && !state.ignoreFilter ? String(q.multi_search_word).split("\n").map(Number) : null
      const masters = rows.filter(e => e.shop_cd === "Z000" && (!wanted || wanted.includes(Number(e.sale_no))))
      const page = new Set(masters.slice(Number(q.start), Number(q.start) + Number(q.length)).map(e => e.sale_no))
      return { recordsFiltered: masters.length, results: rows.filter(e => page.has(e.sale_no)).map(e => ({ ...e })) }
    },
    send: async payload => {
      if (sent.length + 1 === state.reject) throw new Error("거절")
      sent.push(payload)
      const [target] = payload.ol_product_list as Entity[]
      rows.find(e => e.ol_shop_no === target.ol_shop_no)!.sale_price = Number(payload.sale_price)
    },
  }
  return { io, sent, queries, state }
}
const sample = () => [row(1, 10, "Z000"), row(1, 11, "A001"), row(1, 12, "A006"), row(1, 13, "A112"),
  row(2, 20, "Z000"), row(2, 21, "A001"), row(2, 22, "A001", { curr_cd: "USD" }), row(2, 23, "A006", { sale_price: 0 })]
const ids = (list: { id: string }[]) => list.map(p => p.id)
const hooks = () => ({ signal: new AbortController().signal, onProgress: () => {} })

test("마스터상품을 고르면 단일상품까지, 쇼핑몰 상품만 고르면 그 상품만 대상이다", async () => {
  const rows = sample(), { io } = erp(rows)
  assert.deepEqual(ids(await loadPriceProducts(io, priceSelection([rows[0], rows[3]]))), ["11", "12", "13"])
  assert.deepEqual(ids(await loadPriceProducts(io, priceSelection([rows[1], rows[5]]))), ["11", "21"])
  // 원화가 아니거나 0원인 상품과 마스터상품은 빠진다.
  assert.deepEqual(ids(await loadPriceProducts(io, priceSelection([rows[4]]))), ["21"])
})

test("분류는 여러 쪽이어도 모두 받고, 고른 상품 조건이 듣지 않으면 넓은 결과를 쓰지 않는다", async () => {
  const rows = Array.from({ length: 450 }, (_, i) => [row(i + 1, 1000 + i, "Z000"), row(i + 1, 5000 + i, "A001")]).flat()
  const { io, queries, state } = erp(rows)
  const found = await findPriceProducts(io, { word: "", categories: [3, 4], start: 0 })
  assert.deepEqual([found.products.length, found.total, found.next], [450, 450, null])
  assert.deepEqual(queries.map(q => q.start), [0, 200, 400])
  assert.deepEqual(queries[0].ol_cate_no, [3, 4])
  assert.equal(queries[0].onlyNormal, false)
  state.ignoreFilter = true
  await assert.rejects(loadPriceProducts(io, { masters: [1], items: [] }), /고른 상품만/)
})

test("분류 없이 찾으면 나눠 받고 다음 위치를 알리며, 쇼핑몰 상품을 마스터상품 이름으로 묶는다", async () => {
  const rows = Array.from({ length: 70 }, (_, i) => [row(i + 1, 1000 + i, "Z000", { shop_sale_name: "마스터" + i, c_sale_cd: "M" + i }), row(i + 1, 5000 + i, "A006")]).flat()
  const { io, queries } = erp(rows)
  const first = await findPriceProducts(io, { word: " 마우스 ", categories: [], start: 0 })
  assert.deepEqual([first.products.length, first.total, first.next], [50, 70, 50])
  assert.deepEqual([first.products[0].product, first.products[0].title, first.products[0].masterCode], [1, "마스터0", "M0"])
  const second = await findPriceProducts(io, { word: "마우스", categories: [], start: first.next! })
  assert.deepEqual([second.products.length, second.next], [20, null])
  assert.deepEqual(queries.map(q => [q.search_word, q.start, "ol_cate_no" in q]), [["마우스", 0, false], ["마우스", 50, false]])
})

test("일반·단일 상품을 각각의 구분으로 한 개씩 저장하고 다시 조회해 확인한다", async () => {
  const rows = sample(), { io, sent } = erp(rows)
  const products = await loadPriceProducts(io, { masters: [1], items: [] })
  const progress: number[] = []
  const report = await savePriceProducts(io, products.map(product => ({ product, price: 10760 })), { ...hooks(), onProgress: n => progress.push(n) })
  assert.deepEqual([...report.verified].sort(), ["11", "12", "13"])
  assert.deepEqual(report.issues, [])
  assert.deepEqual(progress, [1, 2, 3])
  assert.deepEqual(sent.map(p => [p.std_ol_yn, p.is_master_prod, p.sale_price, p.sale_operator]),
    [[true, false, "10760", "fix"], [true, false, "10760", "fix"], [false, false, "10760", "fix"]])
  assert.equal(rows[0].sale_price, 10000)
})

test("그사이 가격이 바뀐 상품은 덮어쓰지 않는다", async () => {
  const rows = sample(), { io, sent } = erp(rows)
  const products = await loadPriceProducts(io, { masters: [1], items: [] })
  rows[1].sale_price = 12000
  const report = await savePriceProducts(io, products.map(product => ({ product, price: 10760 })), hooks())
  assert.deepEqual([...report.verified].sort(), ["12", "13"])
  assert.equal(report.issues.length, 1)
  assert.equal(sent.length, 2)
  assert.equal(rows[1].sale_price, 12000)
})

test("거절되거나 멈추거나 계정이 바뀌면 남은 상품을 보내지 않고 보낸 상품은 확인한다", async () => {
  const run = async (prepare: (e: ReturnType<typeof erp>, stop: AbortController) => void, onProgress: (e: ReturnType<typeof erp>, stop: AbortController) => void = () => {}) => {
    const e = erp(sample()), stop = new AbortController()
    const products = await loadPriceProducts(e.io, { masters: [1], items: [] })
    prepare(e, stop)
    const report = await savePriceProducts(e.io, products.map(product => ({ product, price: 10760 })), { signal: stop.signal, onProgress: () => onProgress(e, stop) })
    return { ...e, report }
  }
  const rejected = await run(e => { e.state.reject = 2 })
  assert.equal(rejected.sent.length, 1)
  assert.deepEqual([...rejected.report.verified], ["11"])
  const stopped = await run(() => {}, (_, stop) => stop.abort())
  assert.equal(stopped.sent.length, 1)
  assert.deepEqual([...stopped.report.verified], ["11"])
  const switched = await run(() => {}, e => { e.state.account = "1:9" })
  assert.equal(switched.sent.length, 1)
  assert.equal(switched.report.verified.size, 0)
  assert(/이미 보낸 상품/.test(switched.report.issues.join()))
})
