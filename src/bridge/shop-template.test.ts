/* 쇼핑몰, 템플릿, 상품은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"
import { RequestError } from "@/lib/submission"
import { shopTemplateSource, templateRows } from "./shop-template"

const row = (id: number, sale: number, shop: string, template: number | null, more = {}) =>
  ({ ol_shop_no: id, sale_no: sale, shop_cd: shop, shop_id: "demo", shop_name: "가상 " + shop, seller_nick: "#가상 메인", sale_status: "판매대기", shop_sale_name: "예시 프린터", sol_cate_name: "프린터", ship_price_type: "무료", template_no: template, template_name: template && "예시 " + template, ...more })

function fixture({ fail = false, stale = false } = {}) {
  const selected = [row(1, 10, "A", null), row(2, 11, "A", 5, { sale_status: "판매중" }), row(3, 10, "B", 7)]
  const server = new Map<number, any>([...selected, row(8, 20, "B", 7), row(9, 21, "C", 3)].map((r) => [r.ol_shop_no, { ...r }]))
  const sent: any[] = [], queries: any[] = [], toasts: unknown[] = []
  const services = {
    get: (name: string) => ({
      templateModel: {
        templateOnlineProduct: async ({ shop_cd }: any) => ({ data: { results: shop_cd === "A"
          ? [{ template_no: "5", template_name: "일반", bookmark_yn: 0 }, { template_no: 6, template_name: "즐겨찾기", bookmark_yn: 1 }]
          : [{ template_no: 7, template_name: "일반", bookmark_yn: 0 }] } }),
        set: (data: any, next: (s: string, d: unknown) => void) => {
          sent.push(data)
          if (!fail && !stale) data.ol_shop_no_list.forEach((id: number, i: number) => { server.get(id).template_no = data.template_no_list[i] })
          next(fail ? "error" : "success", {})
        },
      },
      onlineProductModel: { onlineProductList: async (q: any) => {
        queries.push(q)
        const sales = q.multi_search_word ? q.multi_search_word.split("\n").map(Number) : null
        return { data: { results: [{ ...row(100, 20, "Z000", null), shop_sale_name: "예시 상품", c_sale_cd: "demo-20" }, ...server.values()].filter((r) => !sales || sales.includes(r.sale_no)) } }
      },
      olCateList: async () => ({ data: [{ ol_cate_no: 1, pa_ol_cate_no: null, ol_cate_name: "예시" }, { ol_cate_no: 2, pa_ol_cate_no: 1, ol_cate_name: "프린터" }] }),
      // 10번 상품은 상세를 받지 못한다.
      detail: async (_shop: string, _account: string, id: number) => { if (id !== 2) throw new Error("거절"); return { data: { results: { brand: "예시 ", ol_cate_no: 2 } } } } },
      commonSVC: { showToaster: (...a: unknown[]) => toasts.push(a) },
    } as any)[name],
  }
  const source = shopTemplateSource(services, selected, async (call) => call().catch(() => { throw new RequestError("거절", "rejected") }))
  return { source, selected, sent, queries, toasts }
}

test("마스터상품이 섞였거나 모르는 모양이면 맡지 않는다", () => {
  const rows = [row(1, 10, "A", null)]
  assert.equal(templateRows({ selectedData: rows }), rows)
  for (const selectedData of [undefined, [], [{}], [row(1, 10, "Z000", null)]]) assert.equal(templateRows({ selectedData }), null)
})

test("쇼핑몰 계정별로 묶고 즐겨찾기를 먼저 보인다", async () => {
  const [a, b] = await fixture().source.load()
  assert.deepEqual([a.key, a.nick, a.products.length, b.products.length], ["A|demo", "#가상 메인", 2, 1])
  assert.deepEqual(a.templates.map((t) => t.no), [6, 5])
  assert.deepEqual(a.products[1], { id: "2", selling: true, template: { no: 5, name: "예시 5" }, match: { name: "예시 프린터", brand: "예시", path: ["예시", "프린터"], category: "프린터", free: true, others: [] } })
  // 상세를 받지 못해도 창은 그대로 쓴다.
  assert.deepEqual([a.products[0].match.brand, a.products[0].match.path], ["", []])
  // 같은 상품이 다른 쇼핑몰에서 쓰는 템플릿
  assert.deepEqual(a.products[0].match.others, ["예시 7"])
  assert.deepEqual(b.products[0].match.others, [])
})

test("다른 상품만, 지금 쇼핑몰에 쓸 수 있는 것부터 가져올 상품으로 보인다", async () => {
  const { source } = fixture()
  await source.load()
  const found = await source.references("")
  assert.deepEqual(found.map((r) => r.id), ["20", "21"])
  assert.deepEqual(found[0], { id: "20", name: "예시 상품", code: "demo-20", templates: { "B|demo": 7 } })
})

test("바뀌는 상품만 저장하고 다시 조회해 확인한다", async () => {
  const { source, sent, queries, toasts } = fixture()
  await source.load()
  assert.equal(source.attempted(), false)
  await source.save({ "A|demo": 5, "B|demo": 7 })
  assert.deepEqual(sent, [{ ol_shop_no_list: [1], template_no_list: [5], log_msg_list: ["적용템플릿:없음 -> 5"] }])
  assert.equal(queries.at(-1).multi_search_word, "10")
  assert.equal(toasts.length, 1)
  assert.equal(source.attempted(), true)
})

test("거절과 확인하지 못한 저장을 구분하고 성공으로 알리지 않는다", async () => {
  const rejected = fixture({ fail: true }), stale = fixture({ stale: true })
  await rejected.source.load(); await stale.source.load()
  await assert.rejects(rejected.source.save({ "A|demo": 6 }), /거절/)
  await assert.rejects(stale.source.save({ "A|demo": 6 }), /확인하지 못했습니다/)
  await assert.rejects(stale.source.save({ "A|demo": 6 }), /확인하지 못했습니다/)
  await assert.rejects(rejected.source.save({ "A|demo": 6 }), /거절/)
  assert.equal(stale.sent.length, 1)
  assert.equal(rejected.sent.length, 2)
  assert.equal(rejected.toasts.length + stale.toasts.length, 0)
})
