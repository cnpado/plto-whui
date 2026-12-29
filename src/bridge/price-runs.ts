/*
 * 가격 조정을 기록하면서 저장하고, 기록한 원래 가격으로 되돌린다.
 * 플토에 저장하기 전에 원래 가격부터 서버에 남긴다. 되돌릴 때는 지금 가격을 다시 조회해,
 * 조정한 가격 그대로인 상품만 원래 가격으로 저장한다. 그래서 도중에 끊겨도 다시 돌리면 이어진다.
 */
import type { PriceDirection } from "@/lib/price-adjust"
import type { PriceItemState, PriceRun, PriceRunItem } from "@/lib/price-run"
import { loadPriceProducts, savePriceProducts, type PriceIO, type PriceProduct, type PriceReport } from "./price-products"

export type PriceRequest = <T>(op: string, data?: object) => Promise<T>
export interface PricePlan { direction: PriceDirection; rate: number; due: number | null }
export interface PriceHooks { signal: AbortSignal; onProgress: (sent: number) => void }
export interface RestoreReport { run: PriceRun; issues: string[] }
type Result = { id: string; state: PriceItemState; price?: number }
type Claim = { run: PriceRun; token: string }

/** 서버 요청 한 번의 한도는 16KB다. */
const BYTES = 12000
const RENEW = 30000
const STEP = 50
/** 거절된 상품이 이보다 많으면 상품 문제가 아니라고 보고 멈춘다. */
const REJECTS = 3
const text = (error: unknown) => error instanceof Error ? error.message : "저장 결과를 확인할 수 없습니다."

export function chunks<T>(list: T[], max = 100): T[][] {
  const encoder = new TextEncoder(), out: T[][] = []
  let size = Infinity
  for (const item of list) {
    const bytes = encoder.encode(JSON.stringify(item)).length + 1
    if (size + bytes > BYTES || out.at(-1)!.length >= max) { out.push([]); size = 0 }
    out.at(-1)!.push(item)
    size += bytes
  }
  return out
}

/** 처리하는 동안 다른 탭이 이어받지 않게 알린다. 서버가 거부하거나 세 번 연달아 닿지 않으면 멈춘다. */
async function holding<T>(api: PriceRequest, { run, token }: Claim, signal: AbortSignal, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const control = new AbortController()
  const stop = () => control.abort()
  if (signal.aborted) stop()
  signal.addEventListener("abort", stop)
  let missed = 0
  const timer = setInterval(() => {
    api("price.renew", { id: run.id, token }).then(() => { missed = 0 }, () => { if (++missed >= 3) stop() })
  }, RENEW)
  try { return await work(control.signal) } finally {
    clearInterval(timer)
    signal.removeEventListener("abort", stop)
  }
}

async function report(api: PriceRequest, { run, token }: Claim, results: Result[]) {
  for (const part of chunks(results, 200)) await api("price.report", { id: run.id, token, results: part })
}

/** 저장 결과가 분명하지 않은 상품을 다시 조회해 가른다. 조회하지 못하면 「확인 전」으로 남긴다. */
async function resolve(io: PriceIO, items: { product: PriceProduct; price: number }[]): Promise<Result[]> {
  if (!items.length) return []
  try {
    const now = new Map((await loadPriceProducts(io, { masters: [], items: items.map(({ product: p }) => ({ product: p.product, id: p.id })) })).map(p => [p.id, p.price]))
    return items.flatMap(({ product, price }) => {
      const current = now.get(product.id)
      const state: PriceItemState | null = current === price ? "changed" : current === product.price ? "failed" : null
      return state ? [{ id: product.id, state }] : []
    })
  } catch { return [] }
}

export async function applyPriceRun(api: PriceRequest, io: PriceIO, items: { product: PriceProduct; price: number }[], plan: PricePlan, hooks: PriceHooks): Promise<PriceReport> {
  const [first, ...rest] = chunks(items.map(({ product: p, price }) => ({
    id: p.id, product: p.product, title: p.title.slice(0, 300), masterCode: p.masterCode.slice(0, 100), code: p.code.slice(0, 100),
    shopCode: p.shopCode, shop: p.shop, account: p.account, before: p.price, after: price,
  })))
  const claim = await api<Claim>("price.create", { ...plan, items: first })
  const id = { id: claim.run.id, token: claim.token }
  return holding(api, claim, hooks.signal, async signal => {
    try {
      for (const part of rest) await api("price.add", { ...id, items: part })
    } catch (error) {
      // 아직 플토에 보낸 것이 없다. 모두 저장 안 됨으로 남긴다.
      try {
        const { items: added } = await api<{ items: PriceRunItem[] }>("price.items", { id: id.id })
        await report(api, claim, added.map(i => ({ id: i.id, state: "failed" })))
        await api("price.finish", { ...id, error: text(error) })
      } catch { /* 기록 화면에 끊긴 것으로 보인다. */ }
      throw error
    }
    const saved = await savePriceProducts(io, items, { ...hooks, signal })
    const unsure = await resolve(io, items.filter(i => !saved.verified.has(i.product.id)))
    const verified = new Set([...saved.verified, ...unsure.filter(r => r.state === "changed").map(r => r.id)])
    const issues = [...saved.issues]
    try {
      await report(api, claim, [...[...saved.verified].map(id => ({ id, state: "changed" as const })), ...unsure])
      await api("price.finish", { ...id, error: signal.aborted ? "저장을 멈췄습니다." : undefined })
    } catch {
      issues.push("저장 결과를 기록하지 못했습니다. 원래 가격은 남아 있으니 ‘진행 중’에서 원복할 수 있습니다.")
    }
    return { verified, issues }
  })
}

export async function restorePriceRun(api: PriceRequest, io: PriceIO, runId: string, auto: boolean, hooks: PriceHooks): Promise<RestoreReport> {
  const claim = await api<Claim>("price.claim", { id: runId, auto })
  const id = { id: runId, token: claim.token }
  return holding(api, claim, hooks.signal, async signal => {
    const issues: string[] = []
    let rejects = 0
    try {
      const { items } = await api<{ items: PriceRunItem[] }>("price.items", { id: runId })
      const open = items.filter(i => i.state === "changed" || i.state === "waiting")
      for (let start = 0; start < open.length; start += STEP) {
        if (signal.aborted) throw new Error("원복을 멈췄습니다.")
        if (start) await io.wait()
        const part = open.slice(start, start + STEP)
        const now = new Map((await loadPriceProducts(io, { masters: [], items: part.map(i => ({ product: i.product, id: i.id })) })).map(p => [p.id, p]))
        // 조회가 잘못돼 모두 비었을 수 있다. 자동으로는 끝내지 않고 사람이 확인하게 한다.
        if (auto && !now.size) throw new Error("원복할 상품을 플토에서 찾지 못했습니다.")
        const results: Result[] = [], send: { product: PriceProduct; price: number }[] = []
        for (const item of part) {
          const product = now.get(item.id)
          if (!product) results.push({ id: item.id, state: "gone" })
          else if (product.price === item.before) results.push({ id: item.id, state: "restored" })
          else if (product.price === item.after) send.push({ product, price: item.before })
          else results.push({ id: item.id, state: "kept", price: product.price })
        }
        // 한 상품이 거절돼도 그 상품만 남기고 나머지는 되돌린다. 그러지 않으면 다시 할 때마다 같은 자리에서 막힌다.
        for (let rest = send; rest.length;) {
          const done = start + results.length
          const saved = await savePriceProducts(io, rest, { signal, onProgress: n => hooks.onProgress(done + n) })
          issues.push(...saved.issues)
          results.push(...[...saved.verified].map(id => ({ id, state: "restored" as const })))
          if (!saved.rejected || ++rejects >= REJECTS || signal.aborted) break
          const at = rest.findIndex(i => i.product.id === saved.rejected)
          const tried = new Set([...saved.verified, ...(at < 0 ? rest.map(i => i.product.id) : [saved.rejected])])
          rest = rest.filter(i => !tried.has(i.product.id))
          if (rest.length) await io.wait()
        }
        if (results.length) await report(api, claim, results)
        hooks.onProgress(start + part.length)
        if (rejects >= REJECTS) break
      }
    } catch (error) { issues.push(text(error)) }
    const { run } = await api<{ run: PriceRun }>("price.finish", { ...id, auto, error: issues[0]?.slice(0, 300) })
    return { run, issues }
  })
}
