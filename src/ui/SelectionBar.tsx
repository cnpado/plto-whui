/*
 * 선택 바: 표에서 행을 체크하면 표 아래쪽에 떠서 「로지텍 ○○ 등 n개 선택 중 [동작 ▾] [×]」을 보인다.
 * 동작 메뉴는 머리말 처리 버튼 중 행 선택이 필요한 것(required)과, 선택이 없어도 되는 것(optional)이다.
 * 구분은 bridge/row-actions.ts. 항목을 누르면 ERP의 원래 버튼을 그대로 누른다(ERP가 선택한 행에 동작한다).
 * 시트가 있는 모든 화면(OrderTable)에서 같은 바를 쓴다.
 */
import { useMemo } from "react"
import { ChevronDown, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { FloatingBar } from "@/components/ui/floating-bar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { ErpGrid, ErpSnapshot } from "@/bridge/erp-grid"
import { readToolButtons, type MirrorButton } from "@/bridge/erp-search"
import { rowActionNeed } from "@/bridge/row-actions"

/** 선택한 행을 사람이 알아볼 이름. 주문·상품은 상품명, SKU는 SKU상품명, 문의는 제목. */
const NAME_KEYS = ["shop_sale_name", "prod_name", "inq_title", "title"]
const PRODUCT_VIEWS = new Set(["main.online_product_list", "main.prod_product_list"])

function rowName(entity: Record<string, unknown>): string | null {
  for (const k of NAME_KEYS) {
    const v = entity[k]
    if (typeof v === "string" && v.trim()) return v.replace(/<[^>]*>/g, "").trim()
  }
  return null
}

export function SelectionBar({ grid, snap, bottom, onSpace }: { grid: ErpGrid; snap: ErpSnapshot; bottom: number; onSpace: (px: number) => void }) {
  const count = snap.selectedCount
  const view = grid.gridEl.closest<HTMLElement>('[ui-view^="main."]')
  const unit = PRODUCT_VIEWS.has(view?.getAttribute("ui-view") ?? "") ? "개" : "건"
  const first = snap.rows.find((r) => r.isSelected)
  const name = first ? rowName(first.entity) : null

  // 선택이 바뀔 때마다 ERP 버튼을 다시 읽는다(화면이 버튼을 켜고 끌 수 있다).
  const { required, optional } = useMemo(() => {
    const tools: MirrorButton[] = count && view ? readToolButtons(view) : []
    return {
      required: tools.filter((t) => rowActionNeed(t.label) === "required"),
      optional: tools.filter((t) => rowActionNeed(t.label) === "optional"),
    }
  }, [count, view, snap])

  if (!count) return null
  return (
    <FloatingBar bottom={bottom} onSpace={onSpace} role="region" label="선택한 행" className="border-border bg-popover text-popover-foreground shadow-elev-2">
      <span className="flex min-w-0 items-baseline gap-1 text-body">
        {name && <span className="max-w-72 truncate font-medium" title={name}>{name}</span>}
        <span className="whitespace-nowrap text-muted-foreground">
          {name ? (count > 1 ? "등 " : "") : ""}
          <b className="font-semibold text-brand tabular-nums">{count.toLocaleString()}</b>{unit} 선택 중
        </span>
      </span>
      {!!snap.hiddenSelected && <span className="text-label text-warning-fg">화면 밖 {snap.hiddenSelected.toLocaleString()}{unit} 포함</span>}
      <div className="ml-2 flex items-center gap-1">
        {required.length + optional.length > 0 && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button size="sm">
                동작 <ChevronDown className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" className="min-w-52">
              <DropdownMenuLabel>선택한 {count.toLocaleString()}{unit}에</DropdownMenuLabel>
              {required.map((t) => <ToolItem key={t.label} tool={t} />)}
              {optional.length > 0 && (
                <>
                  {required.length > 0 && <DropdownMenuSeparator />}
                  {optional.map((t) => <ToolItem key={t.label} tool={t} hint="머리말에도 있습니다. 선택이 없을 때는 전체에 동작합니다." />)}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="선택 해제" title="선택 해제"
          disabled={snap.loading} onClick={() => grid.setAllSelected(false)}>
          <X />
        </Button>
      </div>
    </FloatingBar>
  )
}

function ToolItem({ tool: t, hint }: { tool: MirrorButton; hint?: string }) {
  return (
    <DropdownMenuItem disabled={t.disabled} title={hint} onSelect={() => window.setTimeout(() => t.el.click(), 0)}>
      {t.label}
      {t.badge && t.badge !== "0" && <span className="ml-auto rounded-full bg-warning px-1.5 text-caption text-primary-foreground tabular-nums">{t.badge}</span>}
    </DropdownMenuItem>
  )
}
