import * as React from "react"
import { ChevronLeft, ChevronRight } from "@/components/icons"
import { DayPicker } from "react-day-picker"
import { ko } from "react-day-picker/locale"

import { cn } from "@/lib/utils"
import { buttonVariants } from "./button"

/* 달력 (react-day-picker). 고른 날은 검은 면, 기간 사이는 field 면. */
function Calendar({ className, classNames, showOutsideDays = true, ...props }: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={ko}
      showOutsideDays={showOutsideDays}
      className={cn("relative select-none", className)}
      classNames={{
        months: "flex gap-6",
        month: "flex flex-col gap-2",
        nav: "absolute inset-x-0 top-0 flex items-center justify-between",
        button_previous: cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "text-muted-foreground"),
        button_next: cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "text-muted-foreground"),
        month_caption: "flex h-7 items-center justify-center",
        caption_label: "text-body font-semibold",
        month_grid: "border-collapse",
        weekdays: "flex",
        weekday: "w-8 text-center text-label font-normal text-muted-foreground",
        week: "mt-1 flex",
        day: "relative size-8 p-0 text-center text-table",
        day_button:
          "size-8 cursor-pointer rounded-md tabular-nums outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        today: "[&>button]:font-semibold [&>button]:underline [&>button]:underline-offset-4",
        selected: "[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary-hover",
        range_start: "rounded-l-md bg-field",
        range_end: "rounded-r-md bg-field",
        range_middle:
          "bg-field [&>button]:rounded-none [&>button]:bg-transparent! [&>button]:text-foreground! [&>button]:hover:bg-field-hover!",
        outside: "[&>button]:text-subtle-foreground",
        disabled: "opacity-50",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) => (orientation === "left" ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />),
      }}
      {...props}
    />
  )
}

export { Calendar }
