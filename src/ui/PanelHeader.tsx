import type { ReactNode } from "react"
import { PanelRightClose } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** 표 옆 상세 패널의 현재 보기, 부가 표시와 접기 동작. */
export function PanelHeader<T extends string>({ title, tabs, value, onChange, onCollapse, children }: {
  title: string
  tabs: readonly { id: T; label: string; indicator?: ReactNode }[]
  value: T
  onChange: (id: T) => void
  onCollapse: () => void
  children?: ReactNode
}) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
      {tabs.length > 1 ? (
        <div role="group" aria-label={title + " 보기 선택"} className="flex min-w-0 flex-1 gap-1">
          {tabs.map(({ id, label, indicator }) => (
            <button key={id} type="button" aria-label={label} aria-pressed={value === id} onClick={() => onChange(id)}
              className={cn("flex h-8 flex-1 whitespace-nowrap cursor-pointer items-center justify-center gap-2 rounded-md text-label font-medium",
                value === id ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-field-hover")}>
              {label}{indicator}
            </button>
          ))}
        </div>
      ) : <span className="font-semibold">{title}</span>}
      {children}
      <Button variant="ghost" size="icon-sm" className="ml-auto text-muted-foreground" title="패널 접기" aria-label="패널 접기" onClick={onCollapse}>
        <PanelRightClose />
      </Button>
    </header>
  )
}
