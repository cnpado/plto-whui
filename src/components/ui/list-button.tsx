import type { ComponentProps } from "react"
import { Button } from "./button"
import { cn } from "@/lib/utils"

type Props = ComponentProps<"button"> & { sidebar?: boolean; selected?: boolean; /** 내용이 긴 항목을 골랐을 때의 면 */ picked?: boolean }

export function ListButton({ sidebar, selected, picked, className, ...props }: Props) {
  return <Button variant="ghost" size="sm" {...props} className={cn(
    "h-auto min-w-0 justify-start gap-2 px-2 py-2 text-left font-normal focus-visible:ring-inset",
    sidebar
      ? selected ? "bg-sidebar-panel-active text-sidebar-active-foreground hover:bg-sidebar-panel-active"
        : "text-sidebar-foreground hover:bg-sidebar-panel-hover hover:text-sidebar-foreground-hover"
      : selected && "font-semibold text-foreground",
    // 버튼의 눌림·펼침 면이 선택 면을 덮지 않게 같은 상태에서도 다시 정한다.
    picked && "face-picked bg-row-selected hover:bg-row-selected-hover aria-pressed:bg-row-selected aria-pressed:hover:bg-row-selected-hover",
    className,
  )} />
}
