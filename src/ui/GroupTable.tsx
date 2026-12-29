/*
 * 창 안에서 쓰는 묶음 표. 마스터상품 아래에 쇼핑몰 상품을 잇는다. 줄의 모양은 상품 목록(OrderTable)과 같다.
 * 머리칸은 회색 한 줄, 묶음 사이 4px, 묶음마다 번갈아 넣는 면, 연결선과 접기 버튼, 고른 줄은 짙은 회색 면.
 */
import { useState, type ReactNode } from "react"

import { Checkbox } from "@/components/ui/checkbox"
import { TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { tableHeadClass } from "./DataTable"
import { ProductToggle } from "./ProductBranch"

interface Check { label: string; checked: boolean | "indeterminate"; disabled?: boolean; onChange: (on: boolean) => void }
export interface GroupColumn { key: string; title: ReactNode; className?: string; align?: "right" }
export interface TableGroup {
  key: string
  title: string
  code: string
  check?: Check
  /** cells는 columns와 같은 순서다. */
  rows: { key: string; cells: ReactNode[]; check?: Check }[]
}

const cell = "h-(--table-row-height) bg-(--row-bg) px-(--table-cell-x) py-0 first:rounded-l-md last:rounded-r-md"
/** 묶음 안의 줄은 붙어 있으므로 묶음의 네 귀퉁이만 둥글게 한다. */
const corners = (first: boolean, last: boolean) => cn(!first && "first:rounded-tl-none last:rounded-tr-none", !last && "first:rounded-bl-none last:rounded-br-none")
// 면은 둥근 귀퉁이를 가진 칸이 칠한다. 줄 자체의 면(shadcn 기본 hover·펼침 색)은 끈다.
const face = (picked: boolean, striped: boolean) => cn("border-b-0 bg-transparent hover:bg-transparent has-aria-expanded:bg-transparent",
  picked ? "face-picked [--row-bg:var(--color-row-selected)]"
  : cn("group-hover/group:[--row-bg:var(--color-row-group-hover)]", striped ? "[--row-bg:var(--color-row-stripe)]" : "[--row-bg:var(--color-background)]"))

const CheckBox = ({ check }: { check: Check }) => <div className="flex justify-center"><Checkbox aria-label={check.label} checked={check.checked} disabled={check.disabled}
  onCheckedChange={on => check.onChange(on === true)} /></div>

export function GroupTable({ label, columns, groups, check }: { label: string; columns: GroupColumn[]; groups: TableGroup[]; check?: Check }) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const toggle = (key: string) => setClosed(prev => { const next = new Set(prev); if (!next.delete(key)) next.add(key); return next })
  const gap = <tr aria-hidden><td colSpan={columns.length + (check ? 2 : 1)} className="h-(--table-group-gap) p-0" /></tr>
  return <table aria-label={label} className="w-full table-fixed border-separate border-spacing-0 text-table">
    {/* 스크롤한 줄이 머리칸의 둥근 귀퉁이 뒤로 비치지 않게 바탕을 깐다. */}
    <TableHeader className="sticky top-0 z-10 bg-background [&_tr]:border-b-0">
      <TableRow className="hover:bg-transparent">
        {check && <TableHead scope="col" className={cn(tableHeadClass, "static w-9 px-0")}><CheckBox check={check} /></TableHead>}
        <TableHead scope="col" className={cn(tableHeadClass, "static w-8 px-0")}><span className="sr-only">묶음</span></TableHead>
        {columns.map(c => <TableHead key={c.key} scope="col" className={cn(tableHeadClass, "static", c.align === "right" && "text-right", c.className)}>{c.title}</TableHead>)}
      </TableRow>
    </TableHeader>
    {groups.map((g, n) => {
      const shut = closed.has(g.key), rows = shut ? [] : g.rows, striped = n % 2 === 1
      const branch = { id: g.key, count: g.rows.length, selected: 0, summary: "", attention: false }
      return <tbody key={g.key} className="group/group">
        {gap}
        <TableRow className={face(g.check?.checked === true, striped)}>
          {g.check && <TableCell className={cn(cell, "px-0", corners(true, !rows.length))}><CheckBox check={g.check} /></TableCell>}
          <TableCell className={cn(cell, "px-0", corners(true, !rows.length))}><ProductToggle branch={{ ...branch, head: true, last: false }} closed={shut} toggle={() => toggle(g.key)} /></TableCell>
          <TableCell colSpan={columns.length} className={cn(cell, corners(true, !rows.length))}><p className="truncate" title={g.title}><span className="font-medium">{g.title}</span> <span className="text-muted-foreground">{g.code}</span></p></TableCell>
        </TableRow>
        {rows.map((r, i) => {
          const last = i === rows.length - 1, edge = corners(false, last)
          return <TableRow key={r.key} className={face(r.check?.checked === true, striped)}>
            {r.check && <TableCell className={cn(cell, "px-0", edge)}><CheckBox check={r.check} /></TableCell>}
            <TableCell className={cn(cell, "px-0", edge)}><ProductToggle branch={{ ...branch, head: false, last }} closed={false} toggle={() => {}} /></TableCell>
            {r.cells.map((value, c) => <TableCell key={columns[c].key} className={cn(cell, edge, columns[c].align === "right" && "text-right tabular-nums")}>{value}</TableCell>)}
          </TableRow>
        })}
      </tbody>
    })}
  </table>
}
