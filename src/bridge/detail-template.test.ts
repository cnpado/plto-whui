/* 상품의 머리말/꼬리말 템플릿 조회·고르기·저장 시험. 템플릿과 상품은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { templateSource } from "./detail-template"

const row = (no: number, name = `템플릿 ${no}`, extra = {}) => ({
  addcontent_no: no, addcontent_name: name, addcontent_type: "기타", addcontent_target: "상세설명",
  header_content: `<p>머리 ${no}</p>`, footer_content: "", apply_cnt: no, aply_yn: 1, ...extra,
})
function fixture(rows = [row(2), row(1)]) {
  const watchers: { get: () => unknown; run: () => void; last: unknown }[] = []
  const digest = () => watchers.forEach((w) => { const v = w.get(); if (v !== w.last) { w.last = v; w.run() } })
  const scope: any = {
    data: { ol_shop_no: 7, addcontent_no: 1, addcontent_name: "[기타]템플릿 1", shop_sale_name_addcontent_no: 9 },
    $watch: (get: () => unknown, run: () => void) => watchers.push({ get, run, last: get() }),
    $apply: (fn: () => void) => { fn(); digest() },
  }
  const sent: { op: string; data: any }[] = []
  const lists: any[] = []
  const state = { rows, old: { ol_shop_no: "7", addcontent_no: 1, addcontent_name: "[기타]템플릿 1" } as any, fail: null as any, add: true, listFails: false }
  const save = (op: string) => async (data: any) => {
    sent.push({ op, data })
    if (state.fail) throw state.fail
    if (op === "add" && state.add) state.rows = [row(50, data.name, { header_content: data.headerContent }), ...state.rows]
    return { status: 200 }
  }
  const services: Record<string, any> = {
    settings: { pa20ApiUrl: "https://api.test" },
    commonSVC: { sendUrl: async (method: string, url: string, data: any) => {
      lists.push({ method, url, data })
      if (state.listFails) throw { status: 500 }
      return { data: { rows: state.rows.slice(data.start, data.start + data.length), recordsTotal: state.rows.length } }
    } },
    onlineProductModel: { getOld: () => state.old, addcontentDetail: async ({ no }: any) => ({ data: state.rows.find((r) => r.addcontent_no === no) ?? {} }),
      addcontentAdd: save("add"), addcontentEdit: save("edit") },
  }
  const injector = { get: (name: string) => services[name] }
  const source = templateSource(scope, injector)
  return { scope, digest, state, sent, lists, source, injector, model: services.onlineProductModel }
}
const settle = () => new Promise((r) => setTimeout(r, 5))
async function opened(rows?: any[]) {
  const f = fixture(rows)
  f.source.subscribe(() => {})
  await settle()
  return f
}

test("처음 볼 때만 상세설명 템플릿을 끝까지 불러온다", async () => {
  const f = fixture([...Array.from({ length: 250 }, (_, i) => row(i + 1)), row(900, "상품명용", { addcontent_target: "상품명" })])
  assert.equal(f.lists.length, 0)
  f.source.subscribe(() => {})
  f.source.subscribe(() => {})
  await settle()
  assert.equal(f.lists.length, 2)
  assert.equal(f.lists[0].method, "POST")
  assert.equal(f.lists[0].data.addcontentTarget, "상세설명")
  assert.equal(f.source.view().status, "ready")
  assert.equal(f.source.view().list.length, 250)
  assert.deepEqual(f.source.view().list[0], { no: 1, name: "템플릿 1", type: "기타", header: "<p>머리 1</p>", footer: "", applied: 1 })
})

test("불러오지 못하면 알리고 다시 불러온다", async () => {
  const f = fixture()
  f.state.listFails = true
  f.source.subscribe(() => {})
  await settle()
  assert.equal(f.source.view().status, "error")
  f.state.listFails = false
  f.source.reload()
  await settle()
  assert.equal(f.source.view().status, "ready")
})

test("고르기는 상세설명 템플릿 값만 바꾸고 저장된 값은 그대로 둔다", async () => {
  const f = await opened()
  assert.deepEqual([f.source.view().chosen, f.source.view().saved], [1, 1])
  f.source.choose(2)
  assert.deepEqual([f.scope.data.addcontent_no, f.scope.data.addcontent_name], [2, "[기타]템플릿 2"])
  assert.deepEqual([f.source.view().chosen, f.source.view().saved], [2, 1])
  f.source.choose(null)
  assert.deepEqual([f.scope.data.addcontent_no, f.scope.data.addcontent_name], [null, ""])
  assert.equal(f.scope.data.shop_sale_name_addcontent_no, 9)
  f.source.choose(1)
  assert.deepEqual([f.source.view().chosen, f.source.view().saved], [1, 1])
  assert.equal(f.sent.length, 0)
})

test("플토가 값을 바꾸면 따라가고, 앞서 연 상품의 저장 값은 쓰지 않는다", async () => {
  const f = await opened()
  let calls = 0
  f.source.subscribe(() => { calls++ })
  f.scope.data.addcontent_no = null
  f.digest()
  assert.equal(calls, 1)
  assert.equal(f.source.view().chosen, null)
  f.state.old = { ol_shop_no: 8, addcontent_no: 2 }
  f.digest()
  assert.equal(f.source.view().saved, null)
})

test("고친 템플릿은 쓰는 상품에 적용하고 쇼핑몰로 전송하지 않는다", async () => {
  const f = await opened()
  const base = await f.source.read(1)
  assert.equal(await f.source.save(1, { ...base, footer: "<p>꼬리</p>" }, base), 1)
  assert.deepEqual(f.sent, [{ op: "edit", data: { target: "상세설명", type: "기타", name: "템플릿 1", headerContent: "<p>머리 1</p>", footerContent: "<p>꼬리</p>", editYn: false, no: 1, applyYn: 1, applyTargetType: 1 } }])
  assert.equal(f.source.view().list.find((t) => t.no === 1)!.footer, "<p>꼬리</p>")
  f.state.rows = [row(2), row(1)]
  await f.source.save(1, { ...base, name: "새 이름" }, base)
  assert.equal(f.sent[1].data.applyTargetType, undefined)
})

test("편집하는 동안 다른 곳에서 고친 템플릿은 덮어쓰지 않는다", async () => {
  const f = await opened()
  const base = await f.source.read(1)
  f.state.rows = [row(1, "템플릿 1", { header_content: "<p>다른 직원</p>" })]
  await assert.rejects(f.source.save(1, { ...base, name: "x" }, base), /다른 곳에서/)
  f.state.rows = []
  await assert.rejects(f.source.save(1, base, base), /다시 확인하지 못했습니다/)
  assert.equal(f.sent.length, 0)
})

test("새 템플릿은 저장한 뒤 목록에서 번호를 찾는다", async () => {
  const f = await opened()
  // 다른 직원이 먼저 만든 같은 이름의 템플릿은 새 번호로 보지 않는다.
  f.state.rows = [row(60, "겨울"), ...f.state.rows]
  const draft = { name: "겨울", type: "기타", header: "<p>눈</p>", footer: "" }
  assert.equal(await f.source.save(null, draft, null), 50)
  assert.equal(f.sent[0].op, "add")
  assert.equal("no" in f.sent[0].data, false)
  f.source.choose(50)
  assert.equal(f.scope.data.addcontent_name, "[기타]겨울")
  f.state.add = false
  await assert.rejects(f.source.save(null, { ...draft, name: "봄" }, null), /번호를 확인하지 못했습니다/)
})

test("저장이 거절되거나 응답이 없으면 할 일을 알린다", async () => {
  const f = await opened()
  const base = await f.source.read(1)
  const next = { ...base, footer: "x" }
  f.state.fail = { status: 500, data: { error: "addWorkFailed" } }
  await assert.rejects(f.source.save(1, next, base), /쓰고 있는 상품에는 적용하지 못했습니다/)
  f.state.fail = { status: 400, data: {} }
  await assert.rejects(f.source.save(1, next, base), /저장하지 못했습니다/)
  f.state.fail = { status: -1 }
  await assert.rejects(f.source.save(1, next, base), /확인하지 못했습니다/)
})

const product = (no: number, template: number | null, extra = {}) => ({ ol_shop_no: no, shop_cd: "A077", c_sale_cd: "M-1", addcontent_no: template, addcontent_name: "", shop_sale_name_addcontent_no: null, std_ol_yn: 0, ...extra })
async function masterOpened(products: any[]) {
  const f = fixture()
  Object.assign(f.scope.data, { shop_cd: "Z000", sale_no: 70, c_sale_cd: "M-1", addcontent_no: null })
  const calls: { op: string; data: any }[] = []
  const mall = { products, others: [product(900, 2)] as any[], ignore: [] as number[], fail: null as any, linkFails: false }
  const change = (nos: number[], template: number | null) => {
    if (mall.fail) throw mall.fail
    mall.products = mall.products.map((p) => nos.includes(p.ol_shop_no) && !mall.ignore.includes(p.ol_shop_no) ? { ...p, addcontent_no: template } : p)
    return { status: 200 }
  }
  Object.assign(f.model, {
    getSlaveLinkedMaster: async (no: number) => {
      assert.equal(no, 70)
      if (mall.linkFails) throw { status: 500 }
      return { data: { results: mall.products.map(({ ol_shop_no, shop_cd, c_sale_cd }) => ({ ol_shop_no, shop_cd, c_sale_cd })) } }
    },
    onlineProductList: async (data: any) => { calls.push({ op: "list", data }); return { data: { results: [...mall.others, ...mall.products] } } },
    addcontentApply: async (data: any) => { calls.push({ op: "apply", data }); return change(data.olShopNos, data.no) },
    addcontentRelease: async (data: any) => { calls.push({ op: "release", data }); return change(data.olShopProds.map((p: any) => p.olShopNo), null) },
  })
  const source = templateSource(f.scope, f.injector)
  source.subscribe(() => {})
  await settle()
  return { ...f, source, mall, writes: () => calls.filter((c) => c.op !== "list") }
}

test("마스터 상품은 연결된 쇼핑몰 상품에 적용된 템플릿을 보인다", async () => {
  const none = await masterOpened([product(1, null), product(2, null)])
  assert.equal(none.source.view().status, "ready")
  assert.deepEqual(none.source.view().linked, [{ id: "1", template: null, name: "" }, { id: "2", template: null, name: "" }])
  assert.equal(none.source.view().chosen, null)
  const same = await masterOpened([product(1, 2), product(2, 2)])
  assert.deepEqual([same.source.view().chosen, same.source.view().saved], [2, 2])
  const mixed = await masterOpened([product(1, 2), product(2, 1), product(3, null)])
  assert.equal(mixed.source.view().chosen, null)
  assert.equal((await masterOpened([])).source.view().linked!.length, 0)
  assert.equal(fixture().source.apply, undefined)
})

test("마스터 상품에서 적용하면 바뀔 쇼핑몰 상품만 보내고 쇼핑몰로 전송하지 않는다", async () => {
  const f = await masterOpened([product(1, null), product(2, 2), product(3, 1)])
  await f.source.apply!(2)
  assert.equal(f.writes().length, 1)
  const { op, data } = f.writes()[0]
  assert.equal(op, "apply")
  assert.deepEqual([data.no, data.applyYn, data.olShopNos, data.editYn], [2, true, [1, 3], false])
  assert.deepEqual([data.olShopParams.multi_type, data.olShopParams.multi_search_word, data.olShopParams.exact_multi], ["c_sale_cd", "M-1", true])
  assert.equal(f.source.view().chosen, 2)
  assert.equal(f.mall.others[0].addcontent_no, 2)
  await f.source.apply!(2)
  assert.equal(f.writes().length, 1)
})

test("모두 빼기는 상세설명 템플릿을 쓰는 상품만 해제한다", async () => {
  const f = await masterOpened([product(1, null), product(2, 2, { shop_sale_name_addcontent_no: 5 })])
  await f.source.apply!(null)
  assert.deepEqual(f.writes(), [{ op: "release", data: { target: "상세설명", editYn: false, olShopProds: [{ olShopNo: 2, addcontent_no: 2, shop_sale_name_addcontent_no: 5, std_ol_yn: 0 }] } }])
  assert.deepEqual(f.source.view().linked!.map((p) => p.template), [null, null])
})

test("옥션과 지마켓에 함께 등록한 상품은 짝을 같이 보낸다", async () => {
  const f = await masterOpened([product(1, null, { ebay_shop_mas_no: "E1" }), product(2, 2, { ebay_shop_mas_no: "E1" }), product(3, 2)])
  await f.source.apply!(2)
  assert.deepEqual(f.writes()[0].data.olShopNos, [1, 2])
})

test("확인한 뒤 바뀌었거나 다시 읽지 못하면 적용하지 않는다", async () => {
  const f = await masterOpened([product(1, null)])
  f.mall.products = [product(1, null), product(2, 1)]
  await assert.rejects(f.source.apply!(2), /그사이/)
  assert.equal(f.source.view().linked!.length, 2)
  f.mall.linkFails = true
  await assert.rejects(f.source.apply!(2), /적용하지 않았습니다/)
  assert.equal(f.writes().length, 0)
})

test("적용이 거절되거나 일부만 바뀌면 알린다", async () => {
  const f = await masterOpened([product(1, null), product(2, null)])
  f.mall.fail = { status: 400, data: {} }
  await assert.rejects(f.source.apply!(2), /적용하지 못했습니다/)
  f.mall.fail = null
  f.mall.ignore = [2]
  await assert.rejects(f.source.apply!(2), /1개는 바뀌지 않았습니다/)
  assert.deepEqual(f.source.view().linked!.map((p) => p.template), [2, null])
})

test("연결된 상품을 모두 찾지 못하면 없다고 알리지 않고 실패로 보인다", async () => {
  const f = await masterOpened([product(1, null)])
  Object.assign(f.model, { onlineProductList: async () => ({ data: { results: [] } }) })
  f.source.reload()
  await settle()
  assert.equal(f.source.view().status, "error")
})

test("관리코드를 고치는 중이어도 저장된 코드로 연결된 상품을 찾는다", async () => {
  const f = await masterOpened([product(1, null)])
  let asked = ""
  const list = f.model.onlineProductList
  Object.assign(f.model, { onlineProductList: (data: any) => { asked = data.multi_search_word; return list(data) } })
  f.scope.data.c_sale_cd = "고치는 중"
  await f.source.apply!(2)
  assert.equal(asked, "M-1")
  assert.equal(f.source.view().chosen, 2)
})
