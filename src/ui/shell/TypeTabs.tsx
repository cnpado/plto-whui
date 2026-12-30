/*
 * 유형 탭(상품·작업·문의 유형): 표 카드 안의 맨 윗줄(도구 줄 위). 필요한 화면에만 있다.
 * 탭을 바꾸면 표가 새로 만들어지므로 표가 아니라 카드가 그려, 표를 다시 불러오거나 원래 표로 볼 때도 남는다.
 * 고정 틀을 쓰지 못할 때만 머리말(PageHeader) 맨 아래에 둔다. 누르면 ERP의 원래 탭을 움직인다.
 */
import { useSyncExternalStore } from "react"

import type { ErpSearch } from "@/bridge/erp-search"
import { needsWork, orderStatus } from "@/bridge/order-status"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn, formatCount } from "@/lib/utils"
import { toneText } from "@/ui/tone"

export function TypeTabs({ search, className }: { search: ErpSearch; className?: string }) {
  useSyncExternalStore(search.subscribe, search.getVersion)
  const label = search.typeTabLabel
  const tabs = label ? search.snapshot().tabs : []
  if (!label || !tabs.length) return null
  return (
    <ToggleGroup
      type="single"
      variant="line"
      aria-label={label}
      className={className}
      value={tabs.find((t) => t.active)?.label ?? ""}
      onValueChange={(v) => v && tabs.find((t) => t.label === v)?.el.click()}
    >
      {tabs.map((t) => {
        // 손이 가야 하는 상태(보류·지연·클레임 요청·재확인)에 건이 있으면 눈에 띄게.
        const status = orderStatus(t.label)
        const alert = needsWork(status) && t.count && t.count !== "0"
        return (
        <ToggleGroupItem key={t.label} value={t.label}>
          {t.label}
          <span
            className={cn(
              "font-medium tabular-nums",
              alert && status ? toneText[status.tone] : t.count && t.count !== "0" ? "text-muted-foreground" : "text-subtle-foreground",
            )}
          >
            {formatCount(t.count)}
          </span>
        </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}
