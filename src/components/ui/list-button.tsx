import type { ComponentProps } from "react"
import { Button } from "./button"
import { cn } from "@/lib/utils"

type Props = ComponentProps<"button"> & { sidebar?: boolean; selected?: boolean }

export function ListButton({ sidebar, selected, className, ...props }: Props) {
  return <Button variant="ghost" size="sm" {...props} className={cn(
    "h-auto min-w-0 justify-start gap-2 px-2 py-2 text-left font-normal focus-visible:ring-inset",
    sidebar
      ? selected ? "bg-sidebar-panel-active text-sidebar-active-foreground hover:bg-sidebar-panel-active"
        : "text-sidebar-foreground hover:bg-sidebar-panel-active/60 hover:text-sidebar-foreground-hover"
      : selected && "font-semibold text-brand",
    className,
  )} />
}
