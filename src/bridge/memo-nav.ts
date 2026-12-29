/**
 * 메모에서 그 주문·상품의 목록 화면으로 이동한다. ERP 메뉴로 화면을 연 뒤 그 화면의 검색바(ErpSearch)로 찾는다.
 * 주문은 전체 주문 조회에서 주문번호로, 상품은 쇼핑몰 상품 관리(SKU 상품은 SKU상품 관리)에서 상품코드로 찾는다.
 */
import { ErpSearch } from "./erp-search"
import { menuLinkFor, openErpTab } from "./erp-shell"

export type MemoDestination =
  | { kind: "order" | "claim"; number: string; ordered?: string }
  | { kind: "product"; code: "ol_shop_no" | "prod_no"; saleNo?: string; saleCode?: string }

type Query = { state: string; search_key: string; search_word: string; date_type: string; sdate: string }

export function destinationQuery(d: MemoDestination): Query | null {
  if (d.kind !== "product") {
    // 일부 쇼핑몰은 원주문번호와 상품주문번호를 공백으로 이어 붙인다. 앞 번호로 찾는다.
    const word = d.number.trim().split(/\s+/)[0] ?? ""
    const ordered = /^\d{4}-\d\d-\d\d$/.test(d.ordered ?? "") ? d.ordered! : "2001-01-01"
    const state = d.kind === "claim" ? "main.order_shipment_claim_list" : "main.order_shipment_integrated_list"
    return word ? { state, search_key: "shop_ord_no", search_word: word, date_type: "wdate", sdate: ordered } : null
  }
  const state = d.code === "prod_no" ? "main.prod_product_list" : "main.online_product_list"
  const [search_key, word] = d.code === "ol_shop_no" && d.saleNo ? ["shop_sale_no", d.saleNo]
    : d.code === "ol_shop_no" && d.saleCode ? ["c_sale_cd", d.saleCode]
    : d.code === "prod_no" && d.saleCode ? ["sku_cd", d.saleCode] : ["", ""]
  return word.trim() ? { state, search_key, search_word: word.trim(), date_type: "wdate", sdate: "2000-01-01" } : null
}

export function destinationLabel(d: MemoDestination) {
  if (d.kind !== "product") return d.kind === "claim" ? "클레임주문 관리에서 보기" : "전체 주문 조회에서 보기"
  return d.code === "prod_no" ? "SKU상품 관리에서 보기" : "쇼핑몰 상품 관리에서 보기"
}

const today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)

async function visibleSearch(state: string, timeoutMs: number) {
  const until = Date.now() + timeoutMs
  while (Date.now() < until) {
    const view = document.querySelector<HTMLElement>(`[ui-view="${CSS.escape(state)}"]`)
    if (view && !view.classList.contains("ng-hide") && view.getClientRects().length) {
      const search = ErpSearch.attach(view)
      if (search) return search
    }
    await new Promise(r => setTimeout(r, 200))
  }
  throw Error("화면을 열지 못했습니다. 메뉴에서 직접 열어 주세요.")
}

export async function openDestination(d: MemoDestination) {
  const q = destinationQuery(d)
  if (!q) throw Error("찾을 번호가 없습니다.")
  const link = openErpTab(q.state) ?? menuLinkFor(q.state)
  if (!link) throw Error("이 화면을 여는 메뉴를 찾을 수 없습니다. 권한을 확인해 주세요.")
  link.click()
  const search = await visibleSearch(q.state, 15000)
  try {
    search.keepPeriod()
    search.set({ search_key: q.search_key, search_type: "partial", search_word: q.search_word, date_type: q.date_type })
    search.setRange(q.sdate, today())
  } finally {
    search.detach()
  }
}
