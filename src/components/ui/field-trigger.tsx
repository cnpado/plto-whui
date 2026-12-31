import type { ComponentProps } from "react"
import { fieldControl } from "./input"
import { cn } from "@/lib/utils"

export function fieldTrigger(compact = false) {
  return cn(fieldControl(compact), "flex cursor-pointer items-center gap-related data-[state=open]:bg-field-hover")
}

export function FieldTrigger({ className, multiline, ...props }: ComponentProps<"button"> & { multiline?: boolean }) {
  return <button type="button" {...props} className={cn(fieldTrigger(),
    multiline && "h-auto min-h-control w-full py-1 text-left type-table", className)} />
}
