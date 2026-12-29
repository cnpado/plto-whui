import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function RadioItem({ checked, onSelect, children }: { checked: boolean; onSelect: () => void; children: ReactNode }) {
  return <button type="button" role="radio" aria-checked={checked} onClick={onSelect}
    className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring-soft focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50">
    <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border border-input", checked && "border-primary")}>
      {checked && <span className="size-2 rounded-full bg-primary" />}
    </span>
    {children}
  </button>
}
