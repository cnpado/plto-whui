import type { ComponentType } from "react"
import {
  ChartPie, CircleEllipsis, CreditCard, Database, Logs, MessageCircleQuestionMark, Package2,
  Settings, ShoppingBasket, Wallet, Warehouse, type IconProps,
} from "@/components/icons"
import type { MenuSection } from "@/bridge/erp-shell"
import { cn } from "@/lib/utils"

/** ERP 메뉴 test-id → 아이콘. */
const ICONS: Record<string, ComponentType<IconProps>> = {
  "navi-order": ShoppingBasket,
  "navi-customer_inquiry": MessageCircleQuestionMark,
  "navi-stock": Warehouse,
  "navi-product": Package2,
  "navi-summary": ChartPie,
  "navi-calculate": Wallet,
  "navi-work": Database,
  "navi-log": Logs,
  "navi-settings": Settings,
  "navi-pay_list": CreditCard,
}

export function RailButton({ active, round, className, ...props }: React.ComponentProps<"button"> & { active: boolean; round?: boolean }) {
  return <button type="button" {...props} className={cn(
    "relative flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 p-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
    round ? "rounded-xl" : "rounded-lg",
    active ? "bg-sidebar-active text-sidebar-active-foreground" : "text-sidebar-foreground hover:bg-sidebar-panel hover:text-sidebar-foreground-hover",
    className,
  )} />
}

export function RailItem({ section: s, active, open, onClick, round }: { section: MenuSection; active: boolean; open: boolean; onClick: () => void; round?: boolean }) {
  const I = ICONS[s.key] ?? CircleEllipsis
  return (
    <li>
      <RailButton
        onClick={onClick}
        aria-expanded={s.direct ? undefined : open}
        aria-current={active ? "page" : undefined}
        title={s.title}
        round={round} active={active || open}
      >
        <I className="size-5 shrink-0" strokeWidth={1.75} />
        <span className="text-label font-semibold whitespace-nowrap">{s.label}</span>
      </RailButton>
    </li>
  )
}
