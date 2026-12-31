import { test } from "node:test"
import assert from "node:assert/strict"
import { holdHint, orderReport, orderReview } from "./order-review"
import { EditStore, type Draft } from "@/bridge/order-edit"

const saved = { uniq: "1", title: "주문1", status: "saved" } as const
const unknown = { uniq: "2", title: "주문2", status: "unverified", reason: "응답 누락" } as const
const held = { uniq: "3", title: "주문3", status: "held", reason: "다른 페이지" } as const

test("한 건 이상 전부 확인될 때만 결과 창을 생략한다", () => {
  assert.equal(orderReport([]).complete, false)
  assert.equal(orderReport([saved]).complete, true)
  assert.equal(orderReport([saved, unknown]).complete, false)
  assert.equal(orderReport([saved, held]).complete, false)
  assert.equal(orderReport([saved, { ...unknown, status: "mismatch", fields: [] }]).complete, false)
})

test("다시 확인한 주문은 같은 줄을 갱신하고 다른 주문의 결과를 지우지 않는다", () => {
  const checked = { ...saved, uniq: unknown.uniq, title: unknown.title }
  assert.deepEqual(orderReport([checked], [saved, unknown]), { outcomes: [saved, checked], complete: true })
  assert.deepEqual(orderReport([checked], [saved, unknown, held]), { outcomes: [saved, checked, held], complete: false })
})

const draft = (uniq: string, patch: Partial<Draft> = {}): Draft => ({
  uniq, title: "주문" + uniq, bundle_no: "A", solution: "1",
  base: { to_name: "이전 이름" }, changes: { to_name: "변경 이름" }, ...patch,
})

test("같은 수령인 변경은 한 번만 보이고 개별 주문 옵션은 따로 둔다", () => {
  const rows = [draft("1"), draft("2", {changes: { to_name: "변경 이름", shop_opt_name: "그린" }})]
  const [bundle, single] = orderReview(rows, [], [])
  assert.deepEqual(bundle.titles, ["주문1", "주문2"])
  assert.equal(bundle.scope, "bundle")
  assert.equal(bundle.parts.length, 1)
  assert.equal(bundle.parts[0].caption, "주문1 · 주문2")
  assert.equal(bundle.title, "합포장 2건 · 수령 정보")
  assert.equal(single.parts[0].caption, undefined)
  assert.equal(bundle.parts[0].fields[0].key, "to_name")
  assert.deepEqual(single.parts[0].fields.map(f => f.key), ["shop_opt_name"])
  assert.equal(single.scope, "order")
})

test("이전 값이 다른 묶음은 주문별로 비교하고 오류와 저장 제외를 먼저 보여 준다", () => {
  const rows = [draft("1"), draft("2", { base: { to_name: "다른 이름" } }), draft("3", { bundle_no: "B" }), draft("4", {bundle_no:"C"})]
  const [error, bundle, regular] = orderReview(rows, [{uniq:"4", key:null, title:"주문4", message:"상태 변경"}],
    [{uniq:"1", title:"주문1", cause:"page", reason:"목록 밖"}])
  assert.equal(error.parts[0].blocked, "상태 변경")
  assert.equal(bundle.excluded, "현재 페이지 밖")
  assert.deepEqual(bundle.parts.map(p=>p.fields[0].before), ["이전 이름", "다른 이름"])
  assert.equal(regular.uniq, "3")
})

test("미확인·다른 업체·단독 주문은 수령 정보 되돌리기 범위에서 분리한다", () => {
  const groups = orderReview([draft("1"), draft("2", {pending:true}), draft("3", {solution:"2"}),
    draft("4", {bundle_no:"0"}), draft("5", {bundle_no:"0"})], [], [])
  assert.deepEqual(groups.map(g => g.uniq), ["1","3","4","5"])
  assert(groups.every(g => g.scope === "order"))
})

test("공동 변경을 되돌려도 상품 옵션은 남고 옵션만 되돌려도 두 건의 주소는 함께 남는다", () => {
  const orders = [1, 2].map(uniq => ({uniq, bundle_no:"A", to_addr1:"이전 주소", shop_opt_name:"그린"}))
  for (const scope of ["order", "bundle"] as const) {
    const store = new EditStore("test:review")
    store.set(orders, "to_addr1", "변경 주소")
    store.set([orders[0]], "shop_opt_name", "블루")
    store.revert("1", scope)
    assert.deepEqual(store.list().map(d => d.changes), scope === "order"
      ? [{ to_addr1:"변경 주소" }, { to_addr1:"변경 주소" }]
      : [{ shop_opt_name:"블루" }])
    assert.equal(store.plan(new Map(orders.map(e => [String(e.uniq), e]))).send.length, scope === "order" ? 2 : 1)
  }
})

test("저장 제외는 페이지 밖, 합포장 분리, 미확인을 구분하고 다음에 할 일을 알린다", () => {
  const rows = [draft("1"), draft("2")]
  const page = {uniq:"1", title:"주문1", cause:"page", reason:"페이지 밖"} as const
  const bundle = {uniq:"2", title:"주문2", cause:"bundle", reason:"일부만 보임"} as const
  const pending = { ...bundle, cause:"pending" } as const
  assert.equal(holdHint([]), "")
  assert(holdHint([page]).includes("해당 주문"))
  assert(holdHint([page, bundle]).includes("모두 보이는"))
  assert(holdHint([page, pending]).includes("저장 결과"))
  assert.equal(orderReview(rows, [], [page, bundle])[0].excluded, "합포장 일부가 페이지 밖에 있음")
  assert.equal(orderReview(rows, [], [page, pending])[0].excluded, "합포장 저장 미확인")
})
