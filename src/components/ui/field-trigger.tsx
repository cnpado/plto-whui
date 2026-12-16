import type { ComponentProps } from "react"
import { fieldClass } from "./input"
import { cn } from "@/lib/utils"

export function FieldTrigger({ className, ...props }: ComponentProps<"button">) {
  return <button type="button" {...props} className={cn(fieldClass,
    "flex h-8 cursor-pointer items-center gap-2 px-3 data-[state=open]:bg-field-hover", className)} />
}
