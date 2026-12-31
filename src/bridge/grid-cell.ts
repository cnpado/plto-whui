import type { ErpColumn, ErpGrid, ErpRow } from "./erp-grid"
import type { TableSettings } from "@/lib/table-settings"
import type { CellValue } from "@/lib/cell"
import type { Tone } from "@/lib/display"
import { nickOf, parseNick } from "@/lib/corp"
import { fallbackPhone } from "@/lib/orderer-phone"
import { cleanText, labelOf, parseTemplate, textOf, toneOf, type TEl, type TNode } from "./template"
import { appliedContent, contentParts } from "./product-content"
import { orderTone, orderStatusValue } from "./order-status"
import { serviceStatus } from "./service-status"
import { saleStatus } from "./sale-status"

interface Ctx {
  grid: ErpGrid
  row: ErpRow
  col: string
  badgeImgOn: boolean
  /** 쇼핑몰 칸: 법인 칩을 맨 앞에 따로 두므로 글자 속 「#법인」은 뺀다. */
  corp?: string
}

/** 글자가 이 점 하나뿐이면 ERP가 색 글자로 그린 상태 점이다(예: 출고가능여부). */
const DOT_GLYPH = /^[●•⬤]$/

/** 상태 점의 뜻. 열마다 ERP가 쓰는 값(상세검색 선택 상자의 이름)을 따른다. */
function dotMeaning({ row, col }: Ctx, tone: Tone): string | undefined {
  if (col === "ship_unable_reason") {
    if (tone === "success") return "출고 가능"
    const why = String(row.entity.ship_unable_reason ?? "").trim()
    return why ? `출고 불가능\n${why}` : "출고 불가능"
  }
  return undefined
}

/**
 * 상태 배지의 색.
 * - 상품 화면의 판매 상태: ERP 색 클래스 대신 실무 의미로 정한 색조(bridge/sale-status.ts).
 * - 문의·작업·SKU 상태: 열마다 정한 색(bridge/service-status.ts).
 * - 주문상태: 어느 화면에서든 같은 상태는 같은 색(bridge/order-status.ts).
 */
function statusTone({ grid, col }: Ctx, text: string, tone: Tone): Tone {
  const t = text.replace(/\s+/g, "")
  if (!grid.isOrderList) {
    const sale = saleStatus(t)
    if (sale) return sale.tone
  }
  return col === "ord_status" ? orderTone(t) : serviceStatus(col, t)?.tone ?? tone
}

/** ng-class 값(객체·문자열·배열)에서 켜진 클래스 이름만 뽑는다. */
function activeClasses(v: unknown): string[] {
  if (!v) return []
  if (typeof v === "string") return v.split(/\s+/).filter(Boolean)
  if (Array.isArray(v)) return v.flatMap(activeClasses)
  if (typeof v === "object") return Object.entries(v as Record<string, unknown>).filter(([, on]) => on).map(([k]) => k)
  return []
}

function interpolate(s: string, { grid, row }: Ctx): string {
  return grid.interpolate(s, row)
}

export function safeSrc(src: string): boolean {
  return !!src && !/[{}]/.test(src) && /^(https:\/\/|\/|assets\/)/.test(src)
}

function isBlank(v: string): boolean {
  const s = cleanText(v).trim()
  return s === "" || s === "-"
}

function values(nodes: TNode[], ctx: Ctx): CellValue[] {
  return nodes.map(n => {
    if (n.t !== "text") return element(n, ctx)
    const text = cleanText(interpolate(n.v, ctx))
    const tag = ctx.corp ? "#" + ctx.corp : ""
    const at = tag ? text.indexOf(tag) : -1
    if (at < 0) return text
    return { kind: "plain", text: text.slice(0, at) + text.slice(at + tag.length).trimStart() }
  })
}

function element(n: TEl, ctx: Ctx): CellValue {
  const { grid, row } = ctx
  const click = n.attrs["ng-click"]
  if (grid.isOrderList && ctx.col === "widget" && n.tag === "button" && click && labelOf(n.children) === "상세") return null
  const classes = n.attrs["ng-class"] ? n.classes.concat(activeClasses(grid.evaluate(n.attrs["ng-class"], row))) : n.classes
  const tone = toneOf(classes)
  const bind = n.attrs["ng-bind"]
  const children = bind !== undefined ? cleanText(String(grid.evaluate(bind, row) ?? "")) : values(n.children, ctx)
  const title = n.attrs["uib-tooltip"] ? interpolate(n.attrs["uib-tooltip"], ctx) : n.attrs.title
  if (n.tag === "img") {
    const src = interpolate(n.attrs.src ?? "", ctx)
    if (!safeSrc(src) || (!ctx.badgeImgOn && ctx.col === "shop_sale_name")) return null
    return { kind: "logo", src, title }
  }
  if (click) {
    const disabled = n.attrs["ng-disabled"] ? !!grid.evaluate(n.attrs["ng-disabled"], row) : false
    const hasText = textOf(n.children).trim() !== "" || bind !== undefined
    if (!hasText && isBlank(String(row.entity[ctx.col] ?? ""))) return null
    return {
      kind: !hasText ? "open" : n.tag === "a" ? "link" : "button", children, tone, disabled, title,
      run: event => grid.run(click, row, event),
    }
  }
  if (DOT_GLYPH.test(textOf(n.children).trim()) && n.children.every(c => c.t === "text"))
    return { kind: "dot", tone, title: title ?? dotMeaning(ctx, tone) }
  if (n.tag === "i")
    return classes.some(c => c.includes("dot")) ? { kind: "dot", tone, compact: true, title } : null
  if (classes.includes("label") || classes.includes("badge")) {
    const label = typeof children === "string" ? children : interpolate(textOf(n.children), ctx)
    return { kind: "status", tone: statusTone(ctx, label, tone), children, title }
  }
  return tone || title ? { kind: "wrap", tone, children, title } : children
}

function details({ grid, row }: Ctx, tpl: string | null): CellValue {
  if (row.entity.shop_cd === "Z000") return null
  const items = appliedContent(row.entity)
  if (!items.length) return { kind: "note", text: "미지정" }
  return { kind: "details", items: items.map(item => {
    const expr = Number.isSafeInteger(item.no) && item.no > 0 ? "grid.appScope.addcontentRule(" + item.no + ")" : ""
    return {
      key: item.label + item.no, label: item.label, text: item.name,
      title: (item.label === "상세" ? "상세설명" : item.label) + " 템플릿",
      tone: item.label === "상품명" ? "violet" : "info",
      open: expr && tpl?.includes('ng-click="' + expr + '"') ? event => grid.run(expr, row, event) : undefined,
      async load() {
        const parts = contentParts(await grid.productContentDetail(item.no))
        return [{ label: "머리말", present: parts.header }, { label: "꼬리말", present: parts.footer }]
      },
    }
  }) }
}

export function cellValue(grid: ErpGrid, row: ErpRow, col: ErpColumn, badgeImgOn: boolean): CellValue {
  const tpl = grid.cellTemplate(row, col.key)
  if (col.key === "order_tel") {
    const mobile = fallbackPhone(row.entity.order_tel, row.entity.order_htel)
    if (mobile) return { kind: "phone", text: mobile, fallback: true }
  }
  if (/^(order|to)_(htel|tel)$/.test(col.key)) {
    const text = cleanText(tpl ? grid.interpolate(textOf(parseTemplate(tpl)), row) : grid.plainValue(row, col)).trim()
    if (text && (!tpl || /^[+() 0-9-]+$/.test(text))) return { kind: "phone", text }
  }
  if (/^(in|out|notsale_type)_cnt$/.test(col.key) && String(row.entity[col.key]) === "0")
    return { kind: "subtle", text: "0" }
  if (col.key === "ord_status" && !tpl && row.entity.ord_status) {
    const { tone, text } = orderStatusValue(String(row.entity.ord_status))
    return { kind: "status", tone, children: { kind: "plain", text } }
  }
  if (!grid.isOrderList && /^(state_name|stock_status|set_status)$/.test(col.key)) {
    const text = cleanText(tpl === null ? grid.plainValue(row, col) : grid.interpolate(textOf(parseTemplate(tpl)), row)).trim()
    const status = serviceStatus(col.key, text)
    if (status) return { kind: "status", tone: status.tone, children: text }
  }
  const ctx = { grid, row, col: col.key, badgeImgOn }
  if (col.key === "addcontent_name") return details(ctx, tpl)
  if (col.key === "sale_etime" && (!tpl?.trim() || tpl.trim() === "-")) return cleanText(grid.plainValue(row, col)).trim() || "-"
  if (col.key === "shop_name" || (col.key === "shop_cd" && grid.productQuery && row.entity.shop_cd !== "Z000")) {
    const { corp, alias } = parseNick(nickOf(row.entity))
    if (corp) {
      const nodes = tpl === null ? null : parseTemplate(tpl)
      const text = nodes ? grid.interpolate(textOf(nodes), row) : grid.plainValue(row, col)
      const chip = { kind: "chip", text: corp } as const
      if (nodes && text.includes("#" + corp)) return [chip, values(nodes, { ...ctx, corp })]
      return [chip, nodes ? values(nodes, ctx) : cleanText(text), { kind: "plain", text: " " + alias }]
    }
  }
  return tpl === null ? cleanText(grid.plainValue(row, col)) : values(parseTemplate(tpl), ctx)
}

/** 이 열·값을 강조할지. */
export function emphasized(colKey: string, entity: Record<string, unknown>, s: TableSettings): boolean {
  if (colKey === "sale_cnt") return s.qtyOn && Number(entity.sale_cnt) > s.qtyOver
  if (colKey === "ship_method") {
    const v = String(entity.ship_method ?? "").replace(/\s+/g, "")
    return s.shipOn && !!v && s.shipMethods.some((m) => v.includes(m.replace(/\s+/g, "")))
  }
  return false
}
