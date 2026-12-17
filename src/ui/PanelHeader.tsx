import type { ReactNode } from "react"
import { PanelRightClose } from "lucide-react"
import { Button } from "@/components/ui/button"
import { tabFocus } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

type TabProps<T extends string> = {
  variant?: "filled" | "underline"
  title: string
  tabs: readonly { id: T; label: string; indicator?: ReactNode }[]
  value: T
  onChange: (id: T) => void
}

export function PanelTabs<T extends string>({ title, tabs, value, onChange, variant }: TabProps<T>) {
  return (
    <div role="group" aria-label={title + " 보기 선택"} className={cn("flex min-w-0 flex-1", variant === "underline" ? "h-full" : "gap-1")}>
      {tabs.map(({ id, label, indicator }) => (
        <button key={id} type="button" aria-label={label} aria-pressed={value === id} onClick={() => onChange(id)}
          className={cn(tabFocus, "flex flex-1 whitespace-nowrap cursor-pointer items-center justify-center gap-2 text-label font-medium text-muted-foreground aria-pressed:text-foreground",
            variant === "underline"
              ? "border-b-2 border-transparent hover:text-foreground aria-pressed:border-foreground aria-pressed:font-semibold"
              : "h-8 rounded-full hover:bg-field-hover aria-pressed:bg-background")}>
          {label}{indicator}
        </button>
      ))}
    </div>
  )
}

/** 표 옆 상세 패널의 현재 보기, 부가 표시와 접기 동작. */
export function PanelHeader<T extends string>({ onCollapse, children, ...props }: TabProps<T> & {
  onCollapse: () => void
  children?: ReactNode
}) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
      {props.tabs.length > 1 ? <PanelTabs {...props} /> : <span className="font-semibold">{props.title}</span>}
      {children}
      <Button variant="ghost" size="icon-sm" className="ml-auto text-muted-foreground" title="패널 접기" aria-label="패널 접기" onClick={onCollapse}>
        <PanelRightClose />
      </Button>
    </header>
  )
}
