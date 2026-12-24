/*
 * 주문 상세 보기. ERP 상세 창(OrderShipmentDetailCtrl)이 조회하는 것과 같은 함수로 읽고 같은 규칙으로 값을 정리한다.
 * 읽기만 한다. 수정은 ERP 창에 맡긴다.
 */
import { erpRequest, RequestError } from "./erp-request"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

export interface OrderSku {
  set: boolean
  code: string
  name: string
  /** 세트이거나 여러 상품이 매칭되었을 때 들어 있는 SKU */
  members: string[]
  model: string
  attribute: string
  stockCode: string
  barcode: string
  perOrder: number
  total: number
}
export interface OrderOption {
  name: string
  count: number
  sku: OrderSku | null
}
export interface OrderDetail {
  uniq: string
  status: string
  shop: string
  number: string
  currency: string
  product: { name: string; option: string; count: number; code: string; sellerCode: string; optionCode: string; gift: string }
  /** 재고를 관리하지 않는 계정이면 undefined, 매칭하지 않았으면 null */
  sku?: OrderSku | null
  options: OrderOption[]
  /** 금액을 볼 권한이 없으면 undefined */
  price?: { sales: number; sale: number; paid: number; discount: number }
  cost?: { cost: number; supply: number }
  buyer: { name: string; id: string; mobile: string; phone: string }
  receiver: { name: string; english: string; mobile: string; phone: string; address: string; message: string; customs: string }
  delivery: { method: string; cost: number; carrier: string; invoice: string; depot: string; delayed: boolean; notice: string }
  dates: [label: string, value: string][]
}

export interface ExtraGroup {
  title: string
  items: [label: string, value: string][]
}
export interface PreviousOrder {
  uniq: string
  status: string
  shop: string
  date: string
  number: string
  product: string
  option: string
  count: string
  sales: number
  carrier: string
  invoice: string
}
export interface Inquiry {
  status: string
  shop: string
  asked: string
  answered: string
  type: string
  number: string
  title: string
}

export interface OrderDetailSource {
  access: { price: boolean; extra: boolean; editable: boolean }
  load(uniq: string): Promise<OrderDetail>
  extra(uniq: string): Promise<ExtraGroup[]>
  previous(uniq: string): Promise<PreviousOrder[]>
  inquiries(uniq: string): Promise<Inquiry[]>
}

/** ERP 상세 창이 받는 값 중 보기에 쓰는 것 */
export interface DetailRequest {
  kind: "detail"
  uniq: string
  subSolution: unknown
  page: string
  depots: Any[]
}

export interface DetailAccess {
  price: boolean
  cost: boolean
  stock: boolean
  page?: string
  depots?: Any[]
  carriers?: Any[]
}

const text = (v: unknown) => (v == null ? "" : String(v)).trim()
const num = (v: unknown) => Number(String(v ?? "").replace(/,/g, "")) || 0
const sum = <T>(rows: T[], pick: (row: T) => number) => rows.reduce((n, row) => n + pick(row), 0)
const shopName = (o: Any) => text(o.shop_name) + (o.shop_id ? `(${text(o.shop_id)})` : "")

/** ERP가 빈 날짜로 쓰는 0000-00-00은 비우고, ISO 시각은 이 PC의 시각으로 바꾼다. */
export function dateText(v: unknown): string {
  const s = text(v)
  if (!s || s.startsWith("0000-00-00")) return ""
  if (!/^\d{4}-\d\d-\d\dT/.test(s)) return s
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return s
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

const CLOSED = ["취소완료", "반품완료", "교환완료", "맞교환완료"]
const DATES: [string, string][] = [
  ["주문일", "ord_time"], ["결제완료일", "pay_time"], ["주문수집일", "wdate"], ["상태변경일", "ord_status_mdate"],
  ["출고지시일", "out_order_time"], ["발송예정일", "ship_plan_date"], ["출고완료일", "out_time"],
  ["송장전송일", "invoice_send_time"], ["배송완료일", "ship_com_time"],
]

export function readOrderDetail(data: Any, access: DetailAccess): OrderDetail {
  const orders: Any[] = data?.order_data
  if (!Array.isArray(orders) || !orders.length) throw new Error("주문 상세를 읽지 못했습니다.")
  // 세트 주문은 대표 상품 행에 주문 값이 들어 있다.
  const o = (orders[0].set_no && orders.find((r) => r.prod_no === r.main_prod_no)) || orders[0]
  const main: Any[] = (data.ord_opt_list ?? []).filter((r: Any) => r.ord_opt_seq === 1)
  // 취소·반품·교환이 끝난 주문은 ERP도 수량과 금액을 0으로 보인다.
  const closed = CLOSED.includes(text(o.ord_status))
  const live = (v: unknown) => (closed ? 0 : num(v))
  const count = live(o.sale_cnt)

  const groups = new Map<unknown, Any[]>()
  for (const row of data.prod_list ?? []) groups.set(row.ord_opt_seq, [...(groups.get(row.ord_opt_seq) ?? []), row])
  let optionSale = 0
  const options = [...groups.values()].map((rows): OrderOption => {
    const head = (rows[0].set_no && rows.find((r) => r.prod_no === r.main_prod_no)) || rows[0]
    const n = live(head.opt_sale_cnt)
    const pack = sum(rows, (r) => num(r.pack_unit))
    optionSale += n * (head.set_no ? num(head.set_sale_price) * num(head.set_pack_unit) : sum(rows, (r) => num(r.sale_price) * num(r.pack_unit)))
    const codes = rows.map((r) => text(r.sku_cd)).filter(Boolean)
    const code = head.set_no ? text(head.set_cd) : text(head.sku_cd)
    return {
      name: text(head.ord_opt_name),
      count: n,
      sku: access.stock && code ? {
        set: !!head.set_no, code, name: head.set_no ? text(head.set_name) : text(head.prod_name),
        members: head.set_no || codes.length > 1 ? codes : [], model: text(head.model), attribute: text(head.attri_pack),
        stockCode: text(head.stock_cd), barcode: text(head.barcode), perOrder: pack, total: n * pack,
      } : null,
    }
  }).filter((v) => v.name || v.sku)

  const codes = text(o.sku_cd).split(";").filter(Boolean)
  const code = o.set_no ? text(o.set_cd) : codes[0] ?? ""
  const perOrder = sum(orders, (r) => num(r.pack_unit))
  const unitSale = orders[0].set_no ? num(orders[0].set_sale_price) : sum(main, (r) => num(r.sale_price) * num(r.pack_unit))
  const carrier = access.carriers?.find((c) => String(c.carr_no) === String(o.carr_no))
  const depot = access.depots?.find((d) => String(d.code) === String(o.depot_no))

  return {
    uniq: text(o.uniq),
    status: text(o.ord_status),
    shop: shopName(o),
    number: text(o.shop_ord_no),
    currency: text(o.ord_curr_cd) || "KRW",
    product: {
      name: text(o.shop_sale_name), option: text(o.shop_opt_name), count, code: text(o.shop_sale_no),
      sellerCode: text(o.c_sale_cd), optionCode: text(o.option_custom_cd || o.opt_custom_cd), gift: text(o.gift_name),
    },
    sku: !access.stock ? undefined : !code ? null : {
      set: !!o.set_no, code,
      // 결제완료 화면의 매칭은 예정이라 ERP도 상품명을 보이지 않는다.
      name: access.page === "payment" ? "" : o.set_no ? text(o.set_name) : text(o.prod_name),
      members: o.set_no || codes.length > 1 ? codes : [], model: text(o.model), attribute: text(o.attri_pack),
      stockCode: text(o.stock_cd).split(";")[0], barcode: text(o.barcode), perOrder, total: count * perOrder,
    },
    options,
    price: access.price ? {
      sales: live(o.sales), paid: live(o.pay_amt), discount: live(o.discount_amt),
      sale: access.stock ? (closed ? 0 : unitSale * count * (o.set_no ? num(o.set_pack_unit) : 1) + optionSale) : live(o.sales),
    } : undefined,
    cost: access.cost ? { cost: live(o.shop_cost_price), supply: live(o.shop_supply_price) } : undefined,
    buyer: { name: text(o.order_name), id: text(o.order_id), mobile: text(o.order_htel), phone: text(o.order_tel) },
    receiver: {
      name: text(o.to_name), english: text(o.to_name_eng), mobile: text(o.to_htel), phone: text(o.to_tel),
      address: [text(o.to_zipcd) && `[${text(o.to_zipcd)}]`, text(o.to_addr1), text(o.to_addr2)].filter(Boolean).join(" "),
      message: text(o.ship_msg), customs: text(o.gprivate_no),
    },
    delivery: {
      method: text(o.ship_method), cost: live(o.ship_cost), carrier: text(carrier?.carr_name ?? o.carr_name), invoice: text(o.invoice_no),
      depot: text(depot?.warehouse_name ?? o.depot_name), delayed: !!Number(o.ship_delay_yn), notice: text(o.notice_msg),
    },
    dates: DATES.map(([label, key]): [string, string] => [label, dateText(o[key])]).filter(([, v]) => v),
  }
}

/** 주문 추가 항목. 목록형 값은 저장된 번호 대신 이름으로 바꾼다. */
export function readExtra(rows: Any, lists: Any): ExtraGroup[] {
  if (!Array.isArray(rows)) throw new Error("추가 항목을 읽지 못했습니다.")
  const groups = new Map<unknown, [string, string][]>()
  for (const row of rows) {
    const choice = text(row.enum_data).split(" ^ ").map((v) => v.split("||")).find((v) => v[0] === text(row.col_val))
    const items = groups.get(row.addcol_type) ?? []
    items.push([text(row.col_name).replace("pa_addcol_", ""), choice?.[1] ?? text(row.col_val)])
    groups.set(row.addcol_type, items)
  }
  return [...groups].map(([type, items]) => ({
    title: text((Array.isArray(lists) ? lists : []).find((l: Any) => l.col_type === type)?.list_name) || "추가 항목", items,
  }))
}

const EDIT_PAGES = ["unstoring", "order", "delivery", "non_shipping"]

/** 새 화면으로 볼 수 있는 주문인지. 표시 규칙이 따로 있는 계정과 사은품·물류 상세는 ERP 창에 맡긴다. */
export function readDetailRequest(data: Any, template: unknown, services: Any): DetailRequest | null {
  const root = services.get("$rootScope")
  const uniq = text(data?.uniq)
  if (!/^[1-9]\d*$/.test(uniq) || !String(template).startsWith("views/order/shipment/detail.html")) return null
  if (data.isGiftRow || data.isFulfillment || data.agency_name || data.tab) return null
  if (root.isDivisibleSol || root.affName === "LG전자") return null
  return { kind: "detail", uniq, subSolution: data.sub_sol_no || 0, page: text(data.fromPage), depots: Array.isArray(data.warehouseList) ? data.warehouseList : [] }
}

export function orderDetailSource(services: Any, request: DetailRequest): OrderDetailSource {
  const root = services.get("$rootScope")
  const user = services.get("userInfo")
  const profile = root.user_profile ?? {}
  const price = !root.deliveryUser || !!user?.permission?.price?.use_yn
  const fail = "불러오지 못했습니다. 다시 시도해 주세요."
  const get = async <T>(call: () => Any, read: (data: Any) => T): Promise<T> => {
    const res = await erpRequest(services, call, fail)
    try {
      return read(res?.data)
    } catch {
      throw new RequestError(fail)
    }
  }
  const list = (data: Any): Any[] => {
    if (!Array.isArray(data?.results)) throw new Error("목록을 읽지 못했습니다.")
    return data.results
  }
  const url = (path: string) => `${services.get("settings").pa20ApiUrl}/app/order/${path}`
  return {
    access: {
      price,
      extra: String(profile.sol_ser ?? "").includes("addcol"),
      editable: EDIT_PAGES.includes(request.page) && profile.auth_type !== "배송처",
    },
    load: (uniq) => get(() => services.get("shipmentModel").load({ uniq: [uniq], sub_sol_no: request.subSolution }), (data) => readOrderDetail(data, {
      price, cost: !root.deliveryUser, stock: Number(profile.sol_stock) > 0,
      page: request.page, depots: request.depots, carriers: root.deliveryInfoListAll,
    })),
    extra: (uniq) => get(() => services.get("columnModel").detailColumn({ uniq, type: "ord" }),
      (data) => readExtra(data?.result, services.get("columnSVC").addColList?.ord)),
    previous: (uniq) => get(() => services.get("commonSVC").sendUrl("GET", url("previous-orders"), { uniq, sub_sol_no: request.subSolution }),
      (data) => list(data).map((r): PreviousOrder => ({
        uniq: text(r.uniq), status: text(r.ord_status), shop: shopName(r), date: dateText(r.wdate), number: text(r.shop_ord_no),
        product: text(r.shop_sale_name), option: text(r.shop_opt_name), count: text(r.sale_cnt), sales: num(r.sales),
        carrier: text(r.carr_name), invoice: text(r.invoice_no),
      }))),
    inquiries: (uniq) => get(() => services.get("commonSVC").sendUrl("GET", url(`previous-inquiries/${uniq}`), {}),
      (data) => list(data).map((r): Inquiry => ({
        status: text(r.ord_status), shop: shopName(r), asked: dateText(r.inq_time), answered: dateText(r.ans_time),
        type: text(r.inq_type), number: text(r.shop_ord_no), title: text(r.inq_title),
      }))),
  }
}
