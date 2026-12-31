import type { ReactNode } from "react"
import type { CellValue } from "@/lib/cell"
import type { TableValue, TableRecord, TableColumn } from "@/lib/table-values"
import type { ErpGrid, ErpColumn, ErpRow } from "./erp-grid"
import { cellValue, safeSrc } from "./grid-cell"
import { saleStatus } from "./sale-status"
import { serviceStatus } from "./service-status"
import { buttonsWidth, drawable, type NativeItem, type NativeList } from "./table-source"
import { cleanText, parseTemplate, textOf } from "./template"
import { KINDS, type GridConnection, type Kind, type ListConnection } from "./table-connections"

type RenderInline = (value: CellValue) => ReactNode
type Records = { columns: TableColumn[]; rows: TableRecord[] }

const alignOf = (kind?: Kind) => kind === "number" || kind === "money" ? "right" as const : undefined

function valueOf(kind: Kind | undefined, text: string): TableValue {
  if (kind === "number" || kind === "money") return { kind, value: text }
  if (kind === "status") return { kind, text, tone: (saleStatus(text) ?? serviceStatus("stock_status", text))?.tone ?? null }
  return { kind: kind ?? "text", text }
}

function gridCell(grid: ErpGrid, row: ErpRow, col: ErpColumn, badgeImgOn: boolean, render: RenderInline): TableValue {
  const template = grid.cellTemplate(row, col.key)
  const nodes = template === null ? null : parseTemplate(template)
  // 주문상태 배지와 쇼핑몰 칸의 법인 칩은 업무 표와 같은 모양을 쓴다.
  if (col.key === "shop_name" || col.key === "ord_status") return { kind: "node", node: render(cellValue(grid, row, col, badgeImgOn)) }
  if (!nodes) return valueOf(KINDS[col.key], cleanText(grid.plainValue(row, col)))
  if (nodes.every(n => n.t === "text")) return valueOf(KINDS[col.key], cleanText(grid.interpolate(textOf(nodes), row)))
  const [only] = nodes
  if (nodes.length === 1 && only.t === "el" && only.tag === "img") {
    const src = grid.interpolate(only.attrs.src ?? "", row)
    return safeSrc(src) ? { kind: "image", src, alt: "" } : { kind: "text", text: "" }
  }
  return { kind: "node", wrap: buttonsWidth(nodes) > 0, node: render(cellValue(grid, row, col, badgeImgOn)) }
}

/** 원본에는 버튼 넷이 80px 열에 든 표도 있다. 버튼과 제목이 보일 폭은 지킨다. */
function gridWidth(grid: ErpGrid, rows: ErpRow[], col: ErpColumn) {
  const buttons = Math.max(0, ...rows.map(row => buttonsWidth(parseTemplate(grid.cellTemplate(row, col.key) ?? ""))))
  return Math.max(col.width, buttons && buttons + 16, Math.min(col.title.length * 12 + 36, 160))
}

export function embeddedGrid(grid: ErpGrid, view: ReturnType<ErpGrid["embeddedSnapshot"]>, badgeImgOn: boolean, render: RenderInline): Records {
  const { columns, rows } = view
  return {
    columns: columns.map(c => ({ key: c.key, title: c.title, hint: c.hint, width: gridWidth(grid, rows, c), sort: c.sort,
      align: alignOf(KINDS[c.key]) ?? c.align, onSort: c.sortable ? () => grid.sortEmbedded(c.key) : undefined })),
    rows: rows.map(row => ({
      key: row.uid, selected: row.isSelected, onSelect: () => grid.toggleRow(row),
      cells: columns.map(col => gridCell(grid, row, col, badgeImgOn, render)),
    })),
  }
}

// 같은 id의 다른 그리드나 원본 입력·검증이 필요한 표는 그대로 둔다. 선택 열이 먼저 올 수 있다.
export function embeddedSupport(grid: ErpGrid, to: GridConnection) {
  const keys = grid.columnKeys().filter(key => key !== "selectionRowHeaderCol")
  if (!keys.length) return "waiting"
  return (to.column && !keys.includes(to.column)) || !grid.embeddedTemplates().every(drawable) ? "native" : "connected"
}

function listItem(item: NativeItem, kind?: Kind): TableValue {
  switch (item.kind) {
    case "image": return { kind: "image", src: item.src, alt: "" }
    case "button": return { kind: "actions", actions: [{ label: item.text, onClick: item.click, disabled: item.disabled, pressed: item.pressed }] }
    case "link": return { kind: "link", text: item.text, onClick: item.click }
    case "status": return { kind: "status", text: item.text, tone: item.tone }
    case "text": return kind ? valueOf(kind, item.text) : { kind: "text", text: item.text, tone: item.tone }
  }
}

function listCell(items: NativeItem[], kind?: Kind): TableValue {
  if (!items.length) return { kind: "text", text: "" }
  return items.length === 1 ? listItem(items[0], kind) : { kind: "group", items: items.map(item => listItem(item)) }
}

export function embeddedList(list: NativeList, to: ListConnection): Records {
  const kinds = to.kinds ?? {}
  return {
    columns: list.columns.map((c, i) => ({ key: String(i), title: c.title, width: c.width, align: alignOf(kinds[c.title]) })),
    rows: list.rows.map(({ marked, cells }, i) => ({
      key: String(i), selected: marked, cells: cells.map((items, n) => listCell(items, kinds[list.columns[n].title])),
    })),
  }
}
