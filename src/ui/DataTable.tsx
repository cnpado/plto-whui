import type { KeyboardEventHandler, MouseEvent, ReactNode } from "react"
import { ArrowDown, ArrowUp, ChevronsUpDown } from "@/components/icons"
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
import { TablePager, type PageState } from "./TablePager"
import { toneText } from "./tone"
import { Loading } from "@/components/ui/loading"

/*
 * 공용 표. 화면은 열과 값만 넘기고, 칸의 모양은 종류(kind)가 정한다.
 * 새 모양이 필요하면 화면에서 꾸미지 말고 여기에 종류를 더한다(docs/design-tokens.md 「공용 표」).
 */
export type TableValue =
  | { kind: "text"; text: string; tone?: Tone }
  /** 수량·건수. 숫자가 아니면 받은 글자를 그대로 보인다. */
  | { kind: "number"; value: string | number }
  | { kind: "money"; value: string | number }
  | { kind: "date"; text: string }
  | { kind: "status"; text: string; tone: Tone }
  | { kind: "link"; text: string; onClick: () => void }
  | { kind: "actions"; actions: { label: string; onClick: () => void; disabled?: boolean; /** 고른 항목 */ pressed?: boolean }[] }
  | { kind: "image"; src: string; alt: string }
  | { kind: "check"; label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }
  | { kind: "input"; label: string; value: string; onChange: (value: string) => void; disabled?: boolean; invalid?: boolean }
  | { kind: "select"; label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean }
  /** 플토 셀 템플릿처럼 이미 공용 컴포넌트로 그린 내용. wrap은 버튼이 여럿일 때 자르지 않고 줄을 바꾼다. */
  | { kind: "node"; node: ReactNode; wrap?: boolean }
  /** 이미지와 이름, 배지와 이름, 버튼 여럿처럼 한 칸에 나란히 놓는 내용 */
  | { kind: "group"; items: TableValue[] }

export interface TableColumn {
  key: string
  title: string
  /** 제목에 마우스를 올리면 보이는 도움말 */
  hint?: string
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
// 칸 안의 버튼을 누를 때 줄 선택까지 바뀌지 않게 한다.
const only = (run: () => void) => (e: MouseEvent) => { e.stopPropagation(); run() }
const blank = <span className="text-subtle-foreground">-</span>

export function TableValueView({ value: v }: { value: TableValue }) {
  switch (v.kind) {
    case "text": return v.text.trim() ? <span className={cn("block truncate", v.tone && toneText[v.tone])} title={v.text.trim()}>{v.text}</span> : blank
    case "number":
    case "money": return String(v.value).trim() ? <span className="tabular-nums">{count(v.value)}</span> : blank
    case "date": return v.text.trim() ? <span className="block truncate tabular-nums" title={v.text}>{v.text}</span> : blank
    case "status": return v.text.trim() ? <StatusBadge tone={v.tone}>{v.text}</StatusBadge> : blank
    case "link": return <CellLink className="truncate" title={v.text} onClick={only(v.onClick)}>{v.text}</CellLink>
    case "actions": return <span className="inline-flex flex-wrap items-center gap-1">
      {v.actions.map(a => <Button key={a.label} variant={a.pressed ? "default" : "outline"} aria-pressed={a.pressed || undefined} size="xs" disabled={a.disabled} onClick={only(a.onClick)}>{a.label}</Button>)}
    </span>
    case "image": return <img src={v.src} alt={v.alt} className="inline-block size-7 shrink-0 rounded object-contain" onError={e => { e.currentTarget.style.visibility = "hidden" }}/>
    case "check": return <Checkbox className="block" aria-label={v.label} checked={v.checked} disabled={v.disabled} onCheckedChange={next => v.onChange(next === true)}/>
    case "input": return <Input className="h-7 text-table" aria-label={v.label} aria-invalid={v.invalid || undefined} value={v.value} disabled={v.disabled} onChange={e => v.onChange(e.target.value)}/>
    case "select": return <Select value={v.value} disabled={v.disabled} onValueChange={v.onChange}>
      <SelectTrigger className="h-7 w-full" aria-label={v.label}><SelectValue placeholder="선택"/></SelectTrigger>
      <SelectContent>{v.options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
    </Select>
    case "node": return <div className={v.wrap ? "flex flex-wrap items-center gap-1" : "truncate"}>{v.node}</div>
    case "group": return <div className="flex min-w-0 items-center gap-2">
      {v.items.map((item, i) => <span key={i} className={item.kind === "text" ? "min-w-0" : "shrink-0"}><TableValueView value={item}/></span>)}
    </div>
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
        "inline-flex max-w-full cursor-pointer items-center gap-1 rounded outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", column.sort && "text-foreground",
        column.align === "right" && "flex-row-reverse",
      )}
      onClick={onSort}
      onKeyDown={onHeaderKey}
      title={hint}
    >
      <span className="truncate">{label}</span>
      {column.sort === "asc" ? (
        <ArrowUp className="size-4 shrink-0 text-foreground" />
      ) : column.sort === "desc" ? (
        <ArrowDown className="size-4 shrink-0 text-foreground" />
      ) : (
        <ChevronsUpDown className="size-3 shrink-0 text-subtle-foreground" />
      )}
    </button>
  )
}

const CHECK_WIDTH = 32
export const tableHeadClass = "sticky top-0 z-10 h-(--table-head-height) bg-table-head px-(--table-cell-x) text-label font-medium text-table-head-foreground first:rounded-l-md last:rounded-r-md"
const cellClass = "h-(--table-row-height) border-b border-table-line px-(--table-cell-x) py-(--table-cell-y) group-last/row:border-b-0"
const alignClass = { left: "text-left", center: "text-center", right: "text-right" }

export function DataTable({ label, columns, rows, empty, loading, maxHeight, selection, pager }: {
  label: string
  columns: TableColumn[]
  rows: TableRecord[]
  empty: string
  loading?: boolean
  maxHeight?: number | string
  /** 여러 줄을 고르는 표. 줄마다 체크 칸을 두고, 머리칸은 onChange가 있을 때만 전체 선택이다. */
  selection?: { checked: boolean | "indeterminate"; onChange?: (checked: boolean) => void }
  pager?: PageState & { total: number; onPage: (page: number) => void; onPageSize: (size: number) => void }
}) {
  const fixed = columns.every(c => typeof c.width === "number")
  const width = fixed ? columns.reduce((sum, c) => sum + (c.width as number), selection ? CHECK_WIDTH : 0) : undefined
  return <div className="flex flex-col overflow-hidden rounded-lg bg-background text-table" style={{ maxHeight }} aria-busy={loading || undefined}>
    <div className="min-h-0 overflow-auto">
    <Table aria-label={label} className="table-fixed border-separate border-spacing-0 text-table" style={{ minWidth: width }}>
      <colgroup>{selection && <col style={{ width: CHECK_WIDTH }}/>}{columns.map(c => <col key={c.key} style={{ width: c.width }}/>)}</colgroup>
      <TableHeader className="[&_tr]:border-b-0">
        <TableRow className="hover:bg-transparent">
          {selection && <TableHead scope="col" className={cn(tableHeadClass, "px-2")}>
            {selection.onChange && <Checkbox className="block" aria-label="이 페이지 전체 선택" disabled={!rows.length} checked={selection.checked}
              onCheckedChange={() => selection.onChange?.(selection.checked !== true)}/>}
          </TableHead>}
          {columns.map(c => <TableHead key={c.key} scope="col"
            aria-sort={c.sort === "asc" ? "ascending" : c.sort === "desc" ? "descending" : undefined}
            className={cn(tableHeadClass, alignClass[c.align ?? "left"])}>
            {c.onSort ? <SortableHeader column={c} label={c.title} hint={c.title + " · 눌러서 정렬" + (c.hint ? "\n" + c.hint : "")} onSort={c.onSort}/>
              : <span className="block truncate" title={c.hint ?? c.title}>{c.title}</span>}
          </TableHead>)}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(row => <TableRow key={row.key} data-state={row.selected ? "selected" : undefined} onClick={row.onSelect}
          className={cn("group/row border-b-0", row.selected ? "face-picked bg-row-selected hover:bg-row-selected data-[state=selected]:bg-row-selected" : "hover:bg-row-hover")}>
          {selection && <TableCell className={cn(cellClass, "px-2")} onClick={e => e.stopPropagation()}>
            <Checkbox className="block" aria-label="줄 선택" checked={!!row.selected} onCheckedChange={() => row.onSelect?.()}/>
          </TableCell>}
          {row.cells.map((value, i) => <TableCell key={columns[i].key}
            className={cn(cellClass, alignClass[columns[i].align ?? "left"])}>
            <TableValueView value={value}/>
          </TableCell>)}
        </TableRow>)}
      </TableBody>
    </Table>
    {/* 옆으로 넘치는 표에서도 안내가 보이는 폭의 가운데에 오도록 표 밖에 둔다. */}
    {!rows.length && (loading || empty) && <div className="sticky left-0">{loading ? <Loading className="py-8">불러오는 중…</Loading> : <EmptyMessage className="py-8 text-body">{empty!}</EmptyMessage>}</div>}
    </div>
    {pager && <TablePager {...pager}>{pager.total > 0 && <span className="tabular-nums">총 {count(pager.total)}건</span>}</TablePager>}
  </div>
}
