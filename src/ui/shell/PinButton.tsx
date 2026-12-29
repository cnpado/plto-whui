import { Star } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function PinButton({ tabs, id, label }: { tabs: { pins: string[]; toggle: (id: string) => void }; id: string; label: string }) {
  const on = tabs.pins.includes(id)
  return <Button variant="ghost" size="icon-sm" title={label + (on ? " 고정 해제" : " 업무 탭에 고정")} aria-pressed={on}
    className="text-inherit hover:bg-current/10 aria-pressed:bg-transparent aria-pressed:hover:bg-current/10"
    onClick={() => tabs.toggle(id)}>
    <Star className={cn("size-4", on && "fill-current")} />
  </Button>
}
