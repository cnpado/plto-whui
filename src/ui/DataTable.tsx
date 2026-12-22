import type { KeyboardEventHandler, ReactNode } from "react"
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react"
import type { Tone } from "@/bridge/template"
import { Button } from "@/components/ui/button"
import { CellLink } from "@/components/ui/cell-button"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { StatusBadge } from "./StatusBadge"

/*
 * 공용 표. 화면은 열과 값만 넘기고, 칸의 모양은 종류(kind)가 정한다.
 * 새 모양이 필요하면 화면에서 꾸미지 말고 여기에 종류를 더한다(docs/design-tokens.md 「공용 표」).
 */
export type TableValue =
  | { kind: "text"; text: string }
  /** 수량·건수. 숫자가 아니면 받은 글자를 그대로 보인다. */
  | { kind: "number"; value: string | number }
  | { kind: "money"; value: string | number }
  | { kind: "date"; text: string }
  | { kind: "status"; text: string; tone: Tone }
  | { kind: "link"; text: string; onClick: () => void }
  | { kind: "actions"; actions: { label: string; onClick: () => void; disabled?: boolean }[] }
  | { kind: "image"; src: string; alt: string }
  | { kind: "check"; label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }
  | { kind: "input"; label: string; value: string; onChange: (value: string) => void; disabled?: boolean; invalid?: boolean }
  | { kind: "select"; label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean }
  /** 플토 셀 템플릿처럼 이미 공용 컴포넌트로 그린 내용 */
  | { kind: "node"; node: ReactNode }

export interface TableColumn {
  key: string
  title: string
  /** px 또는 원본의 비율("8%") */
  width?: number | string
  align?: "left" | "center" | "right"
  sort?: "asc" | "desc" | null
  onSort?: () => void
}

export interface TableRecord {
  key: string
  cells: TableValue[]
  selected?: boolean
  onSelect?: () => void
}

const count = (value: string | number) => {
  const plain = String(value).replace(/,/g, "").trim()
  return plain && Number.isFinite(Number(plain)) ? Number(plain).toLocaleString("ko-KR") : String(value)
}
const blank = <span className="text-subtle-foreground">-</span>

export function TableValueView({ value: v }: { value: TableValue }) {
  switch (v.kind) {
    case "text": return v.text.trim() ? <span className="block truncate" title={v.text}>{v.text}</span> : blank
    case "number":
    case "money": return String(v.value).trim() ? <span className="tabular-nums">{count(v.value)}</span> : blank
    case "date": return v.text.trim() ? <span className="block truncate tabular-nums" title={v.text}>{v.text}</span> : blank
    case "status": return v.text.trim() ? <StatusBadge tone={v.tone}>{v.text}</StatusBadge> : blank
    case "link": return <CellLink className="truncate" title={v.text} onClick={v.onClick}>{v.text}</CellLink>
    case "actions": return <span className="flex items-center gap-1">
      {v.actions.map(a => <Button key={a.label} variant="outline" size="xs" disabled={a.disabled} onClick={a.onClick}>{a.label}</Button>)}
    </span>
    case "image": return <img src={v.src} alt={v.alt} className="size-7 rounded object-contain"/>
    case "check": return <Checkbox className="block" aria-label={v.label} checked={v.checked} disabled={v.disabled} onCheckedChange={next => v.onChange(next === true)}/>
    case "input": return <Input className="h-7 text-table" aria-label={v.label} aria-invalid={v.invalid || undefined} value={v.value} disabled={v.disabled} onChange={e => v.onChange(e.target.value)}/>
    case "select": return <Select value={v.value} disabled={v.disabled} onValueChange={v.onChange}>
      <SelectTrigger className="h-7 w-full" aria-label={v.label}><SelectValue placeholder="선택"/></SelectTrigger>
      <SelectContent>{v.options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
    </Select>
    case "node": return <div className="truncate">{v.node}</div>
  }
}

/** 누르면 정렬하는 열 제목. 업무 표(OrderTable)와 공용 표가 함께 쓴다. */
export function SortableHeader({ column, label, hint, onSort, onHeaderKey }: {
  column: Pick<TableColumn, "sort" | "align">
  label: ReactNode
  hint: string
  onSort: () => void
  onHeaderKey?: KeyboardEventHandler<HTMLButtonElement>
}) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex max-w-full cursor-pointer items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30", column.sort && "text-foreground",
        column.align === "right" && "flex-row-reverse",
      )}
      onClick={onSort}
      onKeyDown={onHeaderKey}
      title={hint}
    >
      <span className="truncate">{label}</span>
      {column.sort === "asc" ? (
        <ArrowUp className="size-4 shrink-0 text-brand" />
      ) : column.sort === "desc" ? (
        <ArrowDown className="size-4 shrink-0 text-brand" />
      ) : (
        <ChevronsUpDown className="size-3 shrink-0 text-subtle-foreground" />
      )}
    </button>
  )
}

const alignClass = { left: "text-left", center: "text-center", right: "text-right" }

export function DataTable({ label, columns, rows, empty, loading, className }: {
  label: string
  columns: TableColumn[]
  rows: TableRecord[]
  empty: string
  loading?: boolean
  className?: string
}) {
  const fixed = columns.every(c => typeof c.width === "number")
  const width = fixed ? columns.reduce((sum, c) => sum + (c.width as number), 0) : undefined
  return <div className={cn("overflow-auto rounded-lg border bg-background", className)} aria-busy={loading || undefined}>
    <Table aria-label={label} className="table-fixed border-separate border-spacing-0 text-table" style={{ minWidth: width }}>
      <colgroup>{columns.map(c => <col key={c.key} style={{ width: c.width }}/>)}</colgroup>
      <TableHeader className="[&_tr]:border-b-0">
        <TableRow className="hover:bg-transparent">
          {columns.map(c => <TableHead key={c.key} scope="col"
            aria-sort={c.sort === "asc" ? "ascending" : c.sort === "desc" ? "descending" : undefined}
            className={cn("sticky top-0 z-10 h-(--table-head-height) border-b border-table-line bg-table-head px-(--table-cell-x) text-label font-semibold text-table-head-foreground", alignClass[c.align ?? "left"])}>
            {c.onSort ? <SortableHeader column={c} label={c.title} hint={c.title + " · 눌러서 정렬"} onSort={c.onSort}/>
              : <span className="block truncate" title={c.title}>{c.title}</span>}
          </TableHead>)}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(row => <TableRow key={row.key} data-state={row.selected ? "selected" : undefined} onClick={row.onSelect}
          className="group/row border-b-0 hover:bg-field data-[state=selected]:bg-row-selected">
          {row.cells.map((value, i) => <TableCell key={columns[i].key}
            className={cn("h-(--table-row-height) border-b border-table-line px-(--table-cell-x) py-(--table-cell-y) group-last/row:border-b-0", alignClass[columns[i].align ?? "left"])}>
            <TableValueView value={value}/>
          </TableCell>)}
        </TableRow>)}
      </TableBody>
    </Table>
    {/* 옆으로 넘치는 표에서도 안내가 보이는 폭의 가운데에 오도록 표 밖에 둔다. */}
    {!rows.length && <div className="sticky left-0"><EmptyMessage className="py-8 text-body">{loading ? "불러오는 중…" : empty}</EmptyMessage></div>}
  </div>
}
