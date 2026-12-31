/*
 * 플토 「템플릿 설정」 창(SetTemplateCtrl)의 조회와 저장. 화면은 ui/ShopTemplateDialog.
 * 저장은 플토 창과 같은 요청이지만 템플릿이 실제로 바뀌는 상품만 보낸다. 쇼핑몰마다 모두 고르지 않아도 된다.
 * 저장한 뒤 상품을 다시 조회해 바뀌었는지 확인한다.
 */
import { RequestError } from "@/lib/submission"
import { nickOf } from "@/lib/corp"
import { templateChanges, type ShopTemplateSource, type TemplateReference, type TemplateShop } from "@/lib/shop-template"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

const UNSURE = "저장되었는지 확인하지 못했습니다. 상품 목록에서 ‘적용 템플릿’을 확인하세요."
const PAGE = 100
const REFERENCES = 50
const AT_ONCE = 6
const keyOf = (row: Any) => `${row.shop_cd}|${row.shop_id}`
const isMaster = (row: Any) => row.shop_cd === "Z000"

/** 고른 상품을 읽을 수 있으면 그대로, 모르는 모양이면 null */
export function templateRows(data: Any): Any[] | null {
  const rows = data?.selectedData
  if (!Array.isArray(rows) || !rows.length) return null
  return rows.every((r) => r?.ol_shop_no != null && r.sale_no != null && r.shop_cd && r.shop_id != null && !isMaster(r)) ? rows : null
}

function query(more: Record<string, unknown>) {
  const now = new Date()
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-")
  return {
    start: 0, length: PAGE, orderby: "wdate desc", date_type: "wdate", sdate: "2000-01-01", edate: today,
    search_key: "all", search_type: "partial", search_word: "", multi_type: "", multi_search_word: "", multi_shop_id: "",
    onlyNormal: false, std_ol_type: "", wid: "", sale_status: "", ...more,
  }
}

/** send: 플토 요청을 화면 갱신 안에서 보내고, 실패하면 직원에게 보일 문장으로 던진다. */
export function shopTemplateSource(services: Any, rows: Any[], send: (call: () => Any) => Promise<Any>): ShopTemplateSource {
  const list = async (more: Record<string, unknown>): Promise<Any[]> => {
    const found = (await send(() => services.get("onlineProductModel").onlineProductList(query(more))))?.data?.results
    if (!Array.isArray(found)) throw new Error("상품을 조회하지 못했습니다.")
    return found
  }
  const groups = new Map<string, Any[]>()
  for (const row of rows) groups.set(keyOf(row), [...groups.get(keyOf(row)) ?? [], row])
  const selected = new Set(rows.map((r) => Number(r.sale_no)))
  let shops: TemplateShop[] = []

  /** 상품을 번호로 모두 조회한다. */
  const byProduct = async (products: number[]) => {
    const found: Any[] = []
    for (let i = 0; i < products.length; i += PAGE) found.push(...await list({ multi_type: "sale_no", multi_search_word: products.slice(i, i + PAGE).join("\n") }))
    return found
  }
  /** 상품번호별 브랜드와 사용자 분류. 목록 조회에는 브랜드가 없고 분류도 끝 단계 이름뿐이라 상세를 본다. */
  const facts = async () => {
    const first = [...new Map(rows.map((r) => [Number(r.sale_no), r])).entries()]
    const cates = await send(() => services.get("onlineProductModel").olCateList()).then((r) => r?.data, () => [])
    const byNo = new Map<number, Any>((Array.isArray(cates) ? cates : []).map((c: Any) => [Number(c.ol_cate_no), c]))
    const path = (no: unknown) => {
      const names: string[] = []
      for (let c = byNo.get(Number(no)); c && names.length < 10; c = byNo.get(Number(c.pa_ol_cate_no))) names.unshift(String(c.ol_cate_name ?? ""))
      return names
    }
    const known = new Map<number, { brand: string; path: string[] }>()
    for (let i = 0; i < first.length; i += AT_ONCE) await Promise.all(first.slice(i, i + AT_ONCE).map(async ([sale, r]) => {
      const detail = await send(() => services.get("onlineProductModel").detail(r.shop_cd, r.shop_id, r.ol_shop_no)).then((d) => d?.data?.results, () => null)
      if (detail) known.set(sale, { brand: String(detail.brand ?? "").trim(), path: path(detail.ol_cate_no) })
    }))
    return known
  }
  let attempted = false
  let pending = false

  return {
    attempted: () => attempted,
    async load() {
      // 추천에만 쓰므로 조회하지 못해도 창은 그대로 쓴다.
      const family = byProduct([...selected]).catch((): Any[] => [])
      const info = facts().catch(() => new Map<number, { brand: string; path: string[] }>())
      const loaded = await Promise.all([...groups].map(async ([key, items]) => {
        const { shop_cd, shop_id, shop_name } = items[0]
        const res = await send(() => services.get("templateModel").templateOnlineProduct({ shop_cd, shop_id, bookmark: "all" }))
        const found: Any[] = res?.data?.results
        if (!Array.isArray(found)) throw new Error("템플릿을 조회하지 못했습니다.")
        return {
          key, shop: String(shop_name ?? shop_cd), nick: nickOf(items[0]) || String(shop_id),
          // 즐겨찾기한 템플릿을 먼저 보인다.
          templates: [...found].sort((a, b) => Number(b.bookmark_yn) - Number(a.bookmark_yn))
            .map((t) => ({ no: Number(t.template_no), name: String(t.template_name ?? "") })),
          products: items.map((r) => ({
            id: String(r.ol_shop_no), selling: r.sale_status === "판매중",
            match: { name: String(r.shop_sale_name ?? ""), brand: "", path: [] as string[], category: String(r.sol_cate_name ?? ""), free: r.ship_price_type ? r.ship_price_type === "무료" : null, others: [] as string[] },
            template: r.template_no ? { no: Number(r.template_no), name: String(r.template_name || r.template_no) } : null,
          })),
        }
      }))
      const used = (await family).filter((r) => r.template_no && r.template_name)
      const saleOf = new Map(rows.map((r) => [String(r.ol_shop_no), Number(r.sale_no)]))
      const known = await info
      for (const shop of loaded) for (const p of shop.products) {
        Object.assign(p.match, known.get(saleOf.get(p.id)!))
        p.match.others = used.filter((r) => Number(r.sale_no) === saleOf.get(p.id) && keyOf(r) !== shop.key).map((r) => String(r.template_name))
      }
      shops = loaded
      return shops
    },
    async references(word) {
      const products = new Map<number, TemplateReference>()
      const found = await list({ search_word: word, length: REFERENCES })
      for (const row of found) {
        const id = Number(row.sale_no)
        if (selected.has(id)) continue
        const item = products.get(id) ?? { id: String(id), name: "", code: "", templates: {} }
        if (isMaster(row) || !item.name) Object.assign(item, { name: String(row.shop_sale_name ?? ""), code: String(row.c_sale_cd ?? "") })
        if (!isMaster(row) && row.template_no) item.templates[keyOf(row)] ??= Number(row.template_no)
        products.set(id, item)
      }
      const usable = (r: TemplateReference) => shops.filter((s) => s.templates.some((t) => t.no === r.templates[s.key])).length
      return [...products.values()].filter((r) => Object.keys(r.templates).length).sort((a, b) => usable(b) - usable(a))
    },
    async save(picks) {
      if (pending) throw new RequestError(UNSURE)
      const changes = templateChanges(shops, picks)
      if (!changes.length) return
      attempted = pending = true
      try {
        await send(() => new Promise<void>((resolve, reject) => services.get("templateModel").set({
          ol_shop_no_list: changes.map((c) => rows.find((r) => String(r.ol_shop_no) === c.id).ol_shop_no),
          template_no_list: changes.map((c) => c.to),
          log_msg_list: changes.map((c) => `적용템플릿:${c.from ?? "없음"} -> ${c.to}`),
        }, (status: string, res: Any) => { if (status === "success") resolve(); else reject(res ?? {}) })))
      } catch (error) {
        if (error instanceof RequestError && error.result === "rejected") {
          pending = false
          throw error
        }
        throw new RequestError(UNSURE)
      }
      const want = new Map(changes.map((c) => [c.id, c.to]))
      const products = [...new Set(rows.filter((r) => want.has(String(r.ol_shop_no))).map((r) => Number(r.sale_no)))]
      try {
        for (const row of await byProduct(products)) {
          if (want.get(String(row.ol_shop_no)) === Number(row.template_no)) want.delete(String(row.ol_shop_no))
        }
      } catch {
        throw new RequestError(UNSURE)
      }
      if (want.size) {
        const checked = changes.length - want.size
        throw new RequestError(checked ? `상품 ${checked.toLocaleString("ko-KR")}개의 저장을 확인했습니다. 나머지 ${want.size.toLocaleString("ko-KR")}개는 상품 목록에서 ‘적용 템플릿’을 확인하세요.` : UNSURE)
      }
      services.get("commonSVC").showToaster("success", "성공", `상품 ${changes.length}개의 템플릿을 저장했습니다.`)
    },
  }
}
