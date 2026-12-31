import type { ErpGrid, ErpRow } from "./erp-grid"
import { orderStatusValue } from "./order-status"
import { saleStatusValue } from "./sale-status"
import { relatedNumber, type RelatedKind, type RecordData } from "./related"
import { shopAccount, imageSource } from "./grid-summary"
import type { LookupSource, SummaryBlock, SummaryField } from "@/lib/details"

const text = (value: unknown) => String(value ?? "").trim()
function price(value: unknown, currency: unknown) {
  if (!text(value) || !Number.isFinite(Number(value))) return ""
  return Number(value).toLocaleString("ko-KR") + (!currency || currency === "KRW" ? "원" : " " + currency)
}

function orderBlock(item: RecordData): SummaryBlock {
  const invoice = text(item.invoice_no)
  const status = text(item.ord_status)
  const fields: SummaryField[] = [
    { value: text(item.shop_sale_name), strong: true },
    { label: "옵션", value: text(item.shop_opt_name) },
    { label: "추가 옵션", value: text(item.shop_add_opt_name) },
    { label: "수량", value: text(item.sale_cnt) },
    { label: "주문자", value: text(item.order_name) },
    { label: "수령자", value: text(item.to_name) },
    { label: "택배사", value: text(item.carr_name) },
    { label: "운송장", value: invoice, copy: invoice },
  ]
  if (Number(item.multi_bundle_yn) === 1) fields.push({ label: "합포장", value: "합포장 주문" })
  if (Number(item.memo_yn) > 0) fields.push({ label: "메모", value: Number(item.memo_complete_yn) ? "완료" : "미완료" })
  return { status: status ? orderStatusValue(status) : undefined, caption: text(item.ord_time), fields }
}

function productBlock(item: RecordData, grid: ErpGrid, row: ErpRow): SummaryBlock {
  const src = text(item.sale_img_url || item.sale_img1)
  const original = row.entity
  const name = text(item.shop_sale_name)
  const code = text(item.c_sale_cd)
  const status = text(item.sale_status)
  const fields: SummaryField[] = []
  if (grid.canSeePrice()) fields.push({ label: "현재 판매가", value: price(item.sale_price, item.curr_cd) })
  fields.push(
    { label: "판매자관리코드", value: code, copy: code },
    { label: "모델명", value: text(item.model_no) },
    { label: "옵션 유형", value: text(item.opt_type) },
    { label: "배송비 유형", value: text(item.ship_price_type) },
  )
  if (grid.isOrderList) {
    if (name !== text(original.shop_sale_name)) fields.push({ label: "주문 당시 상품명", value: text(original.shop_sale_name) })
    fields.push({ label: "주문 옵션", value: text(original.shop_opt_name) })
    if (grid.canSeePrice()) fields.push({ label: "주문금액", value: price(original.sales, original.ord_curr_cd) })
  }
  return {
    image: /^https:\/\//i.test(src) ? imageSource(src) : "",
    status: status ? saleStatusValue(status) : undefined, title: { value: name, strong: true }, fields,
  }
}

function lookup(grid: ErpGrid, row: ErpRow, kind: RelatedKind): LookupSource {
  const order = kind === "order"
  const subject = order ? "주문" : "상품"
  return {
    label: subject + " 정보",
    get number() { return relatedNumber(row.entity, kind) },
    get heading() {
      return [{ label: "쇼핑몰", value: shopAccount(row.entity) },
        { label: subject + "번호", value: this.number, copy: this.number }]
    },
    range: order ? { initial: "수집일 기준 최근 90일", extended: "수집일 기준 최근 1년", more: "최근 1년 조회" } : undefined,
    loading: subject + "을 불러오는 중…",
    empty: "해당 계정과 번호가 일치하는 " + subject + "을 찾지 못했습니다.",
    partial: "검색 결과 중 처음 100건에서 확인했습니다.",
    async load(extended) {
      const { rows, partial } = await grid.related(row, kind, extended)
      // 다시 그릴 때도 현재 금액 권한을 확인한다. 그 때문에 조회를 반복하지 않는다.
      return { read: () => rows.map(item => order ? orderBlock(item) : productBlock(item, grid, row)), partial }
    },
    get external() {
      const expr = !order && grid.findAction(row, /\.shopDetailView\(/)
      return expr ? { label: "쇼핑몰 상품 보기", run: (event: Event) => grid.run(expr, row, event) } : undefined
    },
    navigate: { label: order ? "전체 주문 조회" : "상품 관리 열기", run: () => grid.openRelated(row, kind) },
  }
}

/** 같은 행에서 다시 그릴 때 열려 있는 조회를 반복하지 않는다. */
export function rowReferences(grid: ErpGrid, row: ErpRow) {
  const inquiry = grid.serviceKind === "inquiry"
  const order = inquiry && lookup(grid, row, "order")
  const product = (inquiry || grid.isOrderList) && lookup(grid, row, "product")
  return (key: string) => {
    if (order && key === "shop_ord_no" && order.number) return { source: order, inline: true }
    if (product && (key === "shop_sale_no" || key === "shop_sale_name") && product.number)
      return { source: product, inline: key === "shop_sale_no" }
  }
}
