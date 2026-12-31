import type { ComponentProps } from "react"
import { ChevronDown } from "@/components/icons"
import { Button } from "./button"
import { cn } from "@/lib/utils"

type Props = ComponentProps<"button">

export function CellIconButton({ compact, className, ...props }: Props & { compact?: boolean }) {
  return <Button variant="ghost" size={compact ? "icon-inline" : "icon-xs"} {...props} className={cn(
    "rounded text-muted-foreground hover:text-foreground focus-visible:ring-inset aria-expanded:bg-transparent",
    "hover:bg-[var(--cell-hover,var(--field-hover))] aria-expanded:hover:bg-[var(--cell-hover,var(--field-hover))]",
    className,
  )} />
}

/** 표 안의 링크. 평소에는 보통 글자, 줄에 마우스를 올리면 점선 밑줄, 링크에 올리거나 키보드로 옮기면 색과 실선 밑줄. */
export function CellLink({ className, ...props }: Props) {
  return <Button variant="link" size="xs" {...props} className={cn(
    "no-underline inline h-auto max-w-full shrink p-0 align-middle type-table text-inherit font-[weight:inherit] decoration-subtle-foreground decoration-dotted group-hover/row:underline hover:text-info-fg hover:underline hover:decoration-info-fg hover:decoration-solid focus-visible:underline",
    className,
  )} />
}

export function ExpandButton({ expanded, ...props }: Props & { expanded: boolean }) {
  return <CellIconButton compact aria-expanded={expanded} onKeyDown={e => e.stopPropagation()} {...props}>
    <ChevronDown className={cn("size-4", expanded && "rotate-180")} />
  </CellIconButton>
}
