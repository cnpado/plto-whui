/* 참고 상품을 읽고 등록 양식에 넣는 시험. 상품과 계정은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { addRecent, splitFields, type ReferenceItem } from "@/lib/product-reference"
import { distinctNames, listItems, pickDetail, readFields, referenceSource } from "./product-reference"

const detail = {
  ol_shop_no: 11, shop_sale_name: "예시브랜드 M100 마우스", brand: "예시브랜드", maker: "예시제조", model: "M100", keyword: "마우스,무선", sale_price: 29000, supply_price: 0, cost_price: 18000,
  sale_cnt_limit: 999, ship_price_type: "선결제", ship_price: 3000, madein_type: "해외", madein_group: "아시아", madein_name: "중국", tax_type: "과세", c_sale_cd: "DEMO-1",
  prod_noti_data1_new: { infoCode: "DEMO2023", infoName: "소형전자", infoDetail: { a: "1" } }, prod_noti_data2_new: "", cert_type: "상세설명내등록", opt_type: "옵션없음",
  sol_cate_no: 7, shop_pwd: "demo-secret", api_enc: "demo-key", sale_img1: "https://example.test/1.jpg", sale_img2: null, detail_desc: "<p>예시[[QM]]</p>",
}
const rows = [
  { sale_no: 5, ol_shop_no: 11, shop_cd: "Z000", shop_id: "", shop_name: "마스터상품", shop_sale_name: "예시브랜드 M100 마우스", c_sale_cd: "DEMO-1" },
  { sale_no: 5, ol_shop_no: 12, shop_cd: "D001", shop_id: "demo", shop_name: "가상스토어", shop_sale_name: "예시브랜드 M100 마우스", template_no: 3, template_name: "예시 배송" },
  { sale_no: 5, ol_shop_no: 13, shop_cd: "D002", shop_id: "demo", shop_name: "예시마켓", shop_sale_name: "예시브랜드 M100 마우스 특가" },
]

function setup() {
  const watchers: { get: () => unknown; run: (v: unknown) => void; last: unknown }[] = []
  const calls: string[] = []
  const opened: any[] = []
  const common = { openModal: (...args: any[]) => { opened.push(args); return { result: Promise.resolve({ message: "cancel" }) } } }
  const scope: any = {
    $watch: (get: () => unknown, run: (v: unknown) => void) => watchers.push({ get, run, last: get() }),
    $apply: (fn: () => void) => { fn(); for (const w of watchers) { const v = w.get(); if (v !== w.last) { w.last = v; w.run(v) } } },
    $on: () => {},
    categoryCode: "", categoryName: "", categoryList: { all: [{ id: 7, name: "마우스" }] },
    data: { prodall: { name: "", market: {}, cnt: null }, cert_info: {}, tax_type: "과세", over_delivery: "N", minor: 0, prod_noti_data_new: [], madein_type: "", madein_group: "",
      site_list: [{ shop_cd: "D001", shop_id: "demo" }] },
    madein_type_change: () => calls.push("type"), madein_country_change: () => calls.push("country"), changeCostPrice: () => calls.push("cost"),
    infoLoad: async () => {
      const re = await common.openModal("xg", { data: { cateList: { all: [{ id: 7, name: "마우스" }] } } }, "LoadCateTemplateCtrl").result as any
      if (re.message !== "cancel") { scope.categoryCode = re.id; scope.categoryName = re.name }
    },
  }
  const queries: any[] = []
  const services = { get: (name: string) => ({
    commonSVC: common, $q: Promise, userInfo: { user: { sol_no: 1, user_m_no: 2 } },
    onlineProductModel: { detail: async () => ({ data: { results: detail } }), onlineProductList: async (q: any) => { queries.push(q); return { data: { results: rows } } } },
  } as any)[name] }
  const form: any = { querySelector: (q: string) => q.includes("hscd") ? null : { isConnected: true } }
  return { scope, calls, opened, common, queries, source: referenceSource(scope, services, form) }
}

test("상세 조회에서 채운 항목만 읽고 계정 정보는 버린다", () => {
  const picked = pickDetail(detail)
  assert.equal(JSON.stringify(picked).includes("demo-secret"), false)
  assert.equal(JSON.stringify(picked).includes("demo-key"), false)
  const fields = Object.fromEntries(readFields(picked).map((f) => [f.id, f]))
  assert.equal(fields.price.value, "29,000원")
  assert.equal(fields.ship.value, "선결제 3,000원")
  assert.equal(fields.origin.value, "해외 > 아시아 > 중국")
  assert.equal(fields.notice.value, "소형전자")
  assert.equal(fields.supply, undefined) // 0원은 비운 것으로 본다
  assert.equal(fields.tax, undefined) // 처음 값과 같다
  assert.equal(fields.code.fixed, true)
  assert.equal(readFields({ ...picked, madein_type: "기타" }).find((f) => f.id === "origin")?.fixed, true)
  assert.equal(readFields({ ...picked, cert_type: "인증유형등록" }).find((f) => f.id === "cert")?.fixed, true)
})

test("마스터상품마다 한 줄로 모으고 이름은 겹치지 않게 보인다", () => {
  const items = listItems(rows)
  assert.equal(items.length, 1)
  assert.equal(items[0].shop, "쇼핑몰 2곳")
  assert.equal(items[0].shopCode, "Z000")
  assert.deepEqual(distinctNames("나", [{ shop_sale_name: "가" }, { shop_sale_name: "나" }, { shop_sale_name: "가" }]), ["나", "가"])
  const list = [1, 2, 3, 4, 5].map((n) => ({ id: String(n) }) as ReferenceItem)
  assert.deepEqual(addRecent(list, { id: "3" } as ReferenceItem).map((v) => v.id), ["3", "1", "2", "4", "5"])
  assert.deepEqual(addRecent(list, { id: "9" } as ReferenceItem).map((v) => v.id), ["9", "1", "2", "3", "4"])
})

test("비어 있는 항목만 넣고 되돌리면 처음 값으로 돌아간다", async () => {
  const { scope, calls, queries, source } = setup()
  const reference = await source.load(listItems(rows)[0])
  assert.equal(queries.some((q) => q.search_key === "brand" && q.search_word === "예시브랜드"), true)
  assert.deepEqual(reference.names, ["예시브랜드 M100 마우스", "예시브랜드 M100 마우스 특가"])
  assert.equal(reference.detail, "<p>예시?</p>")
  assert.equal(JSON.stringify(reference).includes("demo-secret"), false)
  scope.$apply(() => { scope.data.prodall.sale_price = "32000" })
  const before = JSON.stringify(scope.data)
  const { blank, done, fixed } = splitFields(reference.fields, 2, source.view())
  assert.deepEqual(done.map((f) => f.id), ["price"])
  assert.equal(fixed.some((f) => f.id === "code"), true)
  assert.equal(blank.some((f) => f.id === "origin"), true)
  const result = await source.fill(reference, blank.map((f) => f.id))
  assert.equal(scope.data.prodall.sale_price, "32000")
  assert.equal(scope.data.prodall.cnt, "999")
  assert.equal(scope.data.prodall.market.brand_name, "예시브랜드")
  assert.equal(scope.data.madein_name, "중국")
  assert.equal(scope.data.prod_noti_data_new[0].infoCode, "DEMO2023")
  assert.deepEqual(calls, ["cost", "type", "country"])
  assert.equal(splitFields(reference.fields, 2, source.view()).blank.length, 0)
  assert.equal(source.view().hs, undefined) // 양식에 없는 칸
  assert.equal(source.filled(), true)
  result!.undo!()
  assert.equal(source.filled(), false)
  assert.equal(source.view().stock, "")
  assert.equal(source.view().origin, "")
  assert.equal(scope.data.prodall.sale_price, "32000")
  assert.deepEqual(scope.data.prod_noti_data_new, JSON.parse(before).prod_noti_data_new)
})

test("넣은 고시는 플토의 고시 창에서도 이어서 고칠 수 있다", async () => {
  const { opened, common, source, scope } = setup()
  const reference = await source.load(listItems(rows)[0])
  await source.fill(reference, ["notice"])
  common.openModal("lg", { data: { temp_list: [], type: "add" } }, "OnlineProductProdInfoCtrl")
  assert.equal(opened.at(-1)[1].data.type, "edit")
  assert.equal(opened.at(-1)[1].data.temp_list[0].infoCode, "DEMO2023")
  // 창에서 고친 뒤에는 플토가 들고 있는 목록을 그대로 쓴다.
  scope.data.prod_noti_data_new[0] = { infoCode: "OTHER" }
  common.openModal("lg", { data: { temp_list: ["플토"], type: "add" } }, "OnlineProductProdInfoCtrl")
  assert.deepEqual(opened.at(-1)[1].data.temp_list, ["플토"])
})

test("카테고리는 플토의 불러오기로 넣고, 템플릿은 고른 쇼핑몰에만 넣는다", async () => {
  const { scope, opened, common, source } = setup()
  const reference = await source.load(listItems(rows)[0])
  assert.equal(reference.fields.find((f) => f.id === "category")?.value, "마우스")
  assert.deepEqual(await source.fill(reference, ["category"]), {})
  assert.equal(scope.categoryCode, 7)
  assert.equal(opened.length, 0)
  // 한 번만 대신 답한다. 다음에는 플토 창이 열린다.
  common.openModal("xg", { data: {} }, "LoadCateTemplateCtrl")
  assert.equal(opened.length, 1)
  await source.fill(reference, ["template:D001:demo"])
  assert.equal(scope.data.site_list[0].template_no, 3)
  assert.equal(source.view()["template:D001:demo"], "예시 배송")
})
