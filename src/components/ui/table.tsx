import * as React from "react"
import { cn } from "@/lib/utils"

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom type-table", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr"> & { "data-state"?: string }) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-table-line transition-colors",
        props["data-state"] === "selected"
          ? "face-picked data-[state=selected]:bg-row-selected hover:bg-row-selected"
          : "hover:bg-row-hover has-aria-expanded:bg-row-hover",
        className
      )}
      {...props}
    />
  )
}

/** 펼친 줄을 직접 그리는 표에서도 같은 머리칸을 쓴다. */
export const tableHeadBase = "h-(--table-head-height) bg-table-head px-(--table-cell-x) text-label font-medium text-table-head-foreground"

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        tableHeadBase, "text-left align-middle whitespace-nowrap",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "h-(--table-row-height) px-(--table-cell-x) py-(--table-cell-y) align-middle whitespace-nowrap",
        className
      )}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
}
