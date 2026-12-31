import type { ErpGrid, ErpRow } from "./erp-grid"
import type { CellValue } from "@/lib/cell"
import type { SummaryBlock, SummaryEdit, SummaryField } from "@/lib/details"
import type { EditRequest } from "@/lib/editor"
import type { TableSettings } from "@/lib/table-settings"
import { bundleKey } from "@/lib/order-bundle"
import { nickOf, parseNick } from "@/lib/corp"
import { erpTimeText } from "@/lib/date"
import { fallbackPhone } from "@/lib/orderer-phone"
import { cleanText, parseTemplate, textOf } from "./template"
import { cellValue, emphasized } from "./grid-cell"
import { editedText, makeEditRequest } from "./grid-edit"
import { COLUMN_EDITS, EDIT_FIELDS, editBlockReason, type EditStore } from "./order-edit"

// 짧은 상태·매칭 동작을 먼저 두고 긴 출고 사유는 그 아래로 흐르게 한다.
const BADGES = ["ord_status", "map_yn", "ship_unable_reason"]

/** 값이 비었는지: 템플릿이 있으면 그 글자, 없으면 cellFilter를 적용한 값. 주소 템플릿에 우편번호가 들어 있어 우편번호 줄은 따로 두지 않는다. */
function isEmpty(grid: ErpGrid, row: ErpRow, key: string): boolean {
  const tpl = grid.cellTemplate(row, key)
  const text = tpl !== null ? grid.interpolate(textOf(parseTemplate(tpl)), row) : grid.plainValue(row, grid.fieldColumn(key))
  const s = cleanText(text).trim()
  // 할인금액·배송비처럼 0이면 볼 게 없는 값도 비운 것으로 본다.
  return s === "" || s === "-" || /^0+(\.0+)?$/.test(s.replace(/,/g, ""))
}

const txt = (v: unknown) => (v == null ? "" : String(v)).trim()
export function imageSource(value: unknown) {
  const url = txt(value)
  return /no[-_]?image|noimg/i.test(url) ? "" : url
}

export function shopAccount(entity: Record<string, unknown>): CellValue {
  const { corp, alias } = parseNick(nickOf(entity))
  const name = String(entity.shop_name ?? "")
  const id = String(entity.shop_id ?? "")
  return [corp ? { kind: "chip", text: corp } : null, name,
    alias ? { kind: "medium", text: " " + alias } : null,
    id ? { kind: "wrap", tone: "muted", children: " (" + id + ")" } : null]
}

type FieldEditor = (row: ErpRow, key: string) => SummaryEdit | undefined

export function summaryEditor(grid: ErpGrid, store: EditStore, unsupported: string | null,
  open: (value: { row: ErpRow; req: EditRequest }) => void): FieldEditor {
  return (row, key) => {
    const keys = COLUMN_EDITS[key]
    if (!keys) return
    const { entity } = row
    const dirty = keys.some(k => store.changed(String(entity.uniq), k))
    return {
      label: EDIT_FIELDS[keys.find(k => k !== "to_zipcd")!].label,
      blocked: unsupported ?? store.pendingReason(entity) ?? editBlockReason(entity),
      change: dirty ? {
        original: keys.map(k => store.original(entity, k)).filter(Boolean).join(" "),
        value: editedText(store, entity, key),
      } : undefined,
      open(anchor) {
        open({ row, req: makeEditRequest(store, grid.snapshot().rows.map(r => r.entity), entity, keys, anchor) })
      },
    }
  }
}

export function summaryStatuses(grid: ErpGrid, row: ErpRow, badgeImgOn: boolean) {
  return BADGES.filter(key => !isEmpty(grid, row, key)).map(key => {
    const col = grid.fieldColumn(key)
    return { title: col.title, long: key === "ship_unable_reason", value: cellValue(grid, row, col, badgeImgOn) }
  })
}

export function summaryRows(rows: ErpRow[], uniq: string | null, fallback: ErpRow | null) {
  const fresh = uniq != null ? rows.find(r => String(r.entity.uniq) === uniq) : undefined
  const row = fresh ?? fallback
  const bundleNo = row ? bundleKey(row.entity.bundle_no) : ""
  const bundle = row ? [row, ...(bundleNo ? rows.filter(r => bundleKey(r.entity.bundle_no) === bundleNo &&
    String(r.entity.uniq) !== String(row.entity.uniq)) : [])] : []
  return { row, bundle, stale: !!row && !fresh }
}

export function productSummary(row: ErpRow, settings: TableSettings, edit: FieldEditor, current: boolean): SummaryBlock {
  const e = row.entity
  const cnt = Number(e.sale_cnt)
  const sku = e.set_no
    ? `${txt(e.set_name)}${e.set_cd ? ` (${txt(e.set_cd)})` : ""}`
    : `${txt(e.prod_name_pack)}${e.sku_pack ? ` (${txt(e.sku_pack)})` : ""}`
  const addOpt = `${txt(e.shop_add_opt_name)}${e.shop_add_opt_sales ? `: ${txt(e.shop_add_opt_sales)}원` : ""}`
  const emphasis = emphasized("sale_cnt", e, settings)
  return {
    image: imageSource(e.sale_img),
    caption: current ? undefined : "같은 묶음",
    title: { value: txt(e.shop_sale_name), strong: true, edit: edit(row, "shop_sale_name") },
    fields: [
      { label: "옵션명", value: txt(e.shop_opt_name), edit: edit(row, "shop_opt_name") },
      { label: "추가구매옵션", value: addOpt },
      { label: "수량", value: emphasis ? String(cnt) : txt(e.sale_cnt), emphasis },
      { label: "매칭상품(SKU)", value: sku, prefix: e.set_no ? { text: "세트", tone: "success" } : undefined },
      { label: "사은품", value: txt(e.gift_name) },
      { label: "쇼핑몰(계정)", value: shopAccount(e) },
      { label: "쇼핑몰주문번호", value: txt(e.shop_ord_no), copy: txt(e.shop_ord_no) },
      { label: "판매자관리코드", value: txt(e.c_sale_cd) },
      { label: "주문수집일", value: txt(e.wdate) ? { kind: "time", title: txt(e.wdate), text: erpTimeText(txt(e.wdate)) } : null },
      { label: "기타메세지", value: txt(e.notice_msg) },
    ],
  }
}

const phone = (value: unknown, fallback = false): CellValue =>
  txt(value) ? { kind: "phone", text: txt(value), fallback } : null

export function deliverySummary(grid: ErpGrid, row: ErpRow, settings: TableSettings, edit: FieldEditor): SummaryField[] {
  const e = row.entity
  const ordererMobile = fallbackPhone(e.order_tel, e.order_htel)
  const krw = (txt(e.ord_curr_cd) || "KRW") === "KRW"
  const sales = Number(e.sales)
  const price = Number.isFinite(sales)
    ? krw
      ? `${sales.toLocaleString("ko-KR", { maximumFractionDigits: 0 })}원`
      : `${sales.toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${txt(e.ord_curr_cd)}`
    : ""
  const zip = txt(e.to_zipcd)
  const addr = `${zip ? `[${zip}]` : ""}${txt(e.to_addr1)}${e.to_addr2 ? ` ${txt(e.to_addr2)}` : ""}`
  const track = (no: string): SummaryField["action"] => e.carr_no && no ? {
    label: "배송 조회", icon: "truck",
    run: event => grid.run(`$root.shipmentTrackingView(row.entity.carr_no, ${no === txt(e.invoice_no) ? "row.entity.invoice_no" : "row.entity.return_invoice_no"})`, row, event),
  } : undefined
  const fields: SummaryField[] = [
    { label: "주문자명", value: txt(e.order_name) },
    { label: "주문자 휴대폰", value: phone(e.order_htel) },
    { label: "주문자 전화", value: ordererMobile ? phone(ordererMobile, true) :
      txt(e.order_tel) !== txt(e.order_htel) ? phone(e.order_tel) : null },
    { label: "수령자명", value: txt(e.to_name), edit: edit(row, "to_name") },
    { label: "수령자 휴대폰", value: phone(e.to_htel), edit: edit(row, "to_htel") },
  ]
  if (txt(e.to_tel) && txt(e.to_tel) !== txt(e.to_htel))
    fields.push({ label: "수령자 전화", value: phone(e.to_tel), edit: edit(row, "to_tel") })
  fields.push(
    { label: "주소", value: addr, edit: edit(row, "to_addr1") },
    { label: "배송메세지", value: txt(e.ship_msg), edit: edit(row, "ship_msg") },
  )
  if (grid.canSeePrice()) fields.push({ label: "주문금액", value: price })
  fields.push(
    { label: "배송방법", value: txt(e.ship_method), emphasis: emphasized("ship_method", e, settings) },
    { label: "택배사", value: txt(e.carr_name) },
    { label: "운송장 번호", value: txt(e.invoice_no), copy: txt(e.invoice_no), action: track(txt(e.invoice_no)) },
    { label: "반송장번호", value: txt(e.return_invoice_no), action: track(txt(e.return_invoice_no)) },
  )
  return fields
}
