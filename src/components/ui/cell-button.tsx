import type { ComponentProps } from "react"
import { ChevronDown, Flag, StickyNote } from "lucide-react"
import { Button } from "./button"
import { cn } from "@/lib/utils"

type Props = ComponentProps<"button">

export function CellIconButton({ compact, className, ...props }: Props & { compact?: boolean }) {
  return <Button variant="ghost" size="icon-xs" {...props} className={cn(
    "rounded text-muted-foreground hover:text-foreground focus-visible:ring-inset aria-expanded:bg-transparent",
    "hover:bg-[var(--cell-hover,var(--field-hover))] aria-expanded:hover:bg-[var(--cell-hover,var(--field-hover))]",
    compact && "size-5", className,
  )} />
}

export function CellLink({ className, ...props }: Props) {
  return <Button variant="link" size="xs" {...props} className={cn(
    "inline h-auto max-w-full shrink p-0 align-middle text-table text-inherit font-normal underline decoration-subtle-foreground decoration-dotted hover:text-info-fg hover:decoration-info-fg hover:decoration-solid",
    className,
  )} />
}

export function MemoButton({ exists, done, important, ...props }: Props & { exists: boolean; done: boolean; important?: boolean }) {
  return <CellIconButton className="group/memo mx-auto flex" onKeyDown={e => e.stopPropagation()} {...props}>
    {important ? <Flag className="size-4 fill-destructive text-destructive" /> : exists ? <span className={cn("rounded-full", done ? "size-2 bg-warning" : "size-3 bg-danger")} />
      : <StickyNote className="size-4 opacity-0 group-hover/memo:opacity-100 group-focus-visible/memo:opacity-100" />}
  </CellIconButton>
}

export function ExpandButton({ expanded, ...props }: Props & { expanded: boolean }) {
  return <CellIconButton compact aria-expanded={expanded} onKeyDown={e => e.stopPropagation()} {...props}>
    <ChevronDown className={cn("size-4", expanded && "rotate-180")} />
  </CellIconButton>
}
