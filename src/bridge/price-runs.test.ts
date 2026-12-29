/* 가격 조정 기록과 원복 시험. 실제 메모 서버의 기록부와 가상 플토를 잇는다. 상품과 계정은 모두 지어낸 것이다. */
import { test } from "node:test"
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { applyPriceRun, chunks, restorePriceRun, type PriceRequest } from "./price-runs"
import { loadPriceProducts, type PriceIO } from "./price-products"
import type { PriceRun, PriceRunItem } from "@/lib/price-run"

type Entity = Record<string, unknown>
type Book = ((req: object, by: string) => unknown) & { summary: () => { active: number; due: string[]; alert: number } }
// 서버 파일은 묶지 않고 그대로 불러온다. 묶으면 직접 실행한 것으로 보고 서버를 켠다. 시험 묶음은 node_modules/.cache/whui-test에 있다.
const { priceBook } = await import(new URL("../../../server/memos.mjs", import.meta.url).href) as { priceBook: (db: unknown, now: () => number) => Book }
const DAY = 86400000

function setup(count = 3) {
  const rows: Entity[] = Array.from({ length: count }, (_, i) => [
    { sale_no: i + 1, ol_shop_no: 1000 + i, shop_cd: "Z000", shop_id: "", std_ol_yn: null },
    { sale_no: i + 1, ol_shop_no: 5000 + i, shop_cd: "A001", shop_id: "demo", std_ol_yn: 1 },
  ]).flat().map(e => ({ sol_no: 1, shop_name: e.shop_cd, shop_sale_name: "상품" + e.sale_no, sale_price: 10000, sale_status: "판매중", curr_cd: "KRW", ...e }))
  const state = { now: Date.UTC(2026, 11, 29), reject: new Set<number>(), dead: false, empty: false }
  const sent: number[] = []
  const book = priceBook(new DatabaseSync(":memory:"), () => state.now)
  const api: PriceRequest = async (op, data = {}) => {
    if (state.dead) throw new Error("서버에 연결하지 못했습니다.")
    assert(JSON.stringify(data).length < 16384)
    return JSON.parse(JSON.stringify(book({ ...data, op }, "demo")))
  }
  const io: PriceIO = {
    context: () => ({ account: "1:2", tab: 0, stock: 1, prices: true }),
    wait: async () => {},
    list: async q => {
      const wanted = String(q.multi_search_word).split("\n").map(Number)
      const found = state.empty ? [] : rows.filter(e => wanted.includes(Number(e.sale_no)))
      return { recordsFiltered: found.filter(e => e.shop_cd === "Z000").length, results: found.map(e => ({ ...e })) }
    },
    send: async payload => {
      const [target] = payload.ol_product_list as Entity[], id = Number(target.ol_shop_no)
      if (state.reject.has(id)) throw new Error("거절")
      sent.push(id)
      rows.find(e => e.ol_shop_no === id)!.sale_price = Number(payload.sale_price)
    },
  }
  const hooks = { signal: new AbortController().signal, onProgress: () => {} }
  const raise = async (due: number | null = null, h = hooks) => {
    const products = await loadPriceProducts(io, { masters: Array.from({ length: count }, (_, i) => i + 1), items: [] })
    return applyPriceRun(api, io, products.map(product => ({ product, price: 10760 })), { direction: "raise", rate: 700, due }, h)
  }
  const runs = async () => (await api<{ runs: PriceRun[] }>("price.list")).runs
  const states = async (id: string) => (await api<{ items: PriceRunItem[] }>("price.items", { id })).items.map(i => i.state)
  const price = (i: number) => rows.find(e => e.ol_shop_no === 5000 + i)!
  return { rows, state, sent, api, io, hooks, raise, runs, states, price, book }
}

test("저장하기 전에 원래 가격을 남기고, 직접 원복하면 원래 가격으로 돌아간다", async () => {
  const s = setup()
  assert.equal((await s.raise()).verified.size, 3)
  const [run] = await s.runs()
  assert.deepEqual([run.state, run.busy, run.counts, run.title, run.shops], ["active", false, { changed: 3 }, "상품1", ["A001"]])
  assert(!JSON.stringify(run).includes("token"))
  const { run: done, issues } = await restorePriceRun(s.api, s.io, run.id, false, s.hooks)
  assert.deepEqual([done.state, done.transfer, done.counts, issues], ["done", true, { restored: 3 }, []])
  assert(s.rows.every(e => e.sale_price === 10000))
  assert.deepEqual(done.log.map(e => e.kind), ["create", "apply", "restore"])
})

test("자동 원복은 정한 날이 지나야 하고, 한 탭만 맡는다", async () => {
  const s = setup()
  const due = s.state.now + DAY
  await s.raise(due)
  const [run] = await s.runs()
  assert.deepEqual(s.book.summary().due, [])
  await assert.rejects(restorePriceRun(s.api, s.io, run.id, true, s.hooks), /아직/)
  s.state.now = due
  assert.deepEqual(s.book.summary().due, [run.id])
  const both = await Promise.allSettled([1, 2].map(() => restorePriceRun(s.api, s.io, run.id, true, s.hooks)))
  assert.deepEqual(both.map(r => r.status).sort(), ["fulfilled", "rejected"])
  assert.equal(s.sent.length, 6)
  assert.deepEqual(s.book.summary(), { active: 0, due: [], alert: 1 })
  const [done] = await s.runs()
  await s.api("price.sent", { id: done.id, version: done.version })
  assert.equal(s.book.summary().alert, 0)
})

test("그사이 직접 바꾼 가격은 덮어쓰지 않고, 이미 돌아간 상품은 다시 보내지 않는다", async () => {
  const s = setup()
  await s.raise()
  s.price(0).sale_price = 9000
  s.price(1).sale_price = 10000
  const [run] = await s.runs()
  await restorePriceRun(s.api, s.io, run.id, false, s.hooks)
  assert.deepEqual(await s.states(run.id), ["kept", "restored", "restored"])
  assert.equal(s.price(0).sale_price, 9000)
  assert.deepEqual(s.sent.slice(3), [5002])
})

test("거절된 상품만 남기고 나머지는 되돌리며, 자동 원복은 잠시 뒤 다시 한다", async () => {
  const s = setup(120)
  await s.raise(s.state.now + DAY)
  s.state.now += DAY
  s.state.reject.add(5000)
  const [run] = await s.runs()
  const { run: left, issues } = await restorePriceRun(s.api, s.io, run.id, true, s.hooks)
  assert.deepEqual([left.state, left.counts], ["active", { changed: 1, restored: 119 }])
  assert(issues.length > 0 && !!left.error)
  assert.deepEqual(s.book.summary(), { active: 1, due: [], alert: 1 })
  s.state.now += 600000
  s.state.reject.clear()
  assert.deepEqual(s.book.summary().due, [run.id])
  assert.equal((await restorePriceRun(s.api, s.io, run.id, true, s.hooks)).run.state, "done")
})

test("저장 도중 기록이 끊겨도 원래 가격이 남아 다른 탭이 이어서 원복한다", async () => {
  const s = setup()
  const report = await s.raise(null, { ...s.hooks, onProgress: () => { s.state.dead = true } })
  assert.equal(report.verified.size, 3)
  assert(/기록하지 못했습니다/.test(report.issues.join()))
  s.state.dead = false
  const [run] = await s.runs()
  assert.deepEqual([run.state, run.busy, run.counts], ["applying", true, { waiting: 3 }])
  await assert.rejects(restorePriceRun(s.api, s.io, run.id, false, s.hooks), /다른 화면/)
  s.state.now += 180001
  assert.equal(s.book.summary().alert, 1)
  assert.deepEqual((await restorePriceRun(s.api, s.io, run.id, false, s.hooks)).run.counts, { restored: 3 })
})

test("플토 조회가 비면 자동으로는 끝내지 않고, 멈춘 저장은 남은 상품을 저장 안 됨으로 가른다", async () => {
  const s = setup()
  await s.raise(s.state.now + DAY)
  s.state.now += DAY
  s.state.empty = true
  const [run] = await s.runs()
  assert.deepEqual((await restorePriceRun(s.api, s.io, run.id, true, s.hooks)).run.counts, { changed: 3 })

  const t = setup(), stop = new AbortController()
  await t.raise(null, { signal: stop.signal, onProgress: () => stop.abort() })
  assert.deepEqual((await t.runs())[0].counts, { changed: 1, failed: 2 })
})

test("이미 조정 중인 상품은 다시 조정할 수 없고, 끝내면 다시 할 수 있다", async () => {
  const s = setup()
  await s.raise()
  await assert.rejects(s.raise(), /이미 조정 중/)
  assert.equal(s.sent.length, 3)
  assert.equal((await s.runs()).length, 1)
  const [run] = await s.runs()
  await assert.rejects(s.api("price.due", { id: run.id, version: run.version - 1, due: null }), /먼저 변경/)
  await assert.rejects(s.api("price.due", { id: run.id, version: run.version, due: s.state.now }), /내일부터/)
  await s.api("price.close", { id: run.id, version: run.version })
  s.rows.forEach(e => { e.sale_price = 10000 })
  assert.equal((await s.raise()).verified.size, 3)
})

test("상품이 많거나 이름이 길어도 요청 한도 안에서 나눠 보낸다", async () => {
  const parts = chunks(Array.from({ length: 300 }, () => ({ title: "가".repeat(300) })))
  assert.equal(parts.flat().length, 300)
  assert(parts.every(p => new TextEncoder().encode(JSON.stringify(p)).length < 14000))
  const s = setup(230)
  assert.equal((await s.raise()).verified.size, 230)
  assert.deepEqual((await s.runs())[0].counts, { changed: 230 })
})
