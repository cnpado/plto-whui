/*
 * 선택한 행에 하는 처리(출고지시·주문보류·상품전송…). 표 도구 줄의 선택 건수 옆 「선택한 n건 처리 ▾」와 행 우클릭 메뉴가 같이 쓴다.
 * 동작은 머리말 처리 버튼 중 행 선택이 필요한 것(required)과, 선택이 없어도 되는 것(optional)이다. 구분은 bridge/row-actions.ts.
 * 항목을 누르면 ERP의 원래 버튼을 그대로 누른다(ERP가 선택한 행에 동작한다).
 */
import { ChevronDown } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { ErpGrid } from "@/bridge/erp-grid"
import { readToolButtons, type MirrorButton } from "@/bridge/erp-search"
import { rowActionNeed } from "@/bridge/row-actions"

const PRODUCT_VIEWS = new Set(["main.online_product_list", "main.prod_product_list"])

export interface SelectionTools {
  required: MirrorButton[]
  optional: MirrorButton[]
}

/** 이 표가 있는 화면의 선택 처리 동작. 누를 때마다 ERP 버튼을 다시 읽는다(화면이 버튼을 켜고 끌 수 있다). */
export function selectionTools(grid: ErpGrid): SelectionTools {
  const view = grid.gridEl.closest<HTMLElement>('[ui-view^="main."]')
  const tools = view ? readToolButtons(view) : []
  return {
    required: tools.filter((t) => rowActionNeed(t.label) === "required"),
    optional: tools.filter((t) => rowActionNeed(t.label) === "optional"),
  }
}

export function selectionUnit(grid: ErpGrid) {
  return PRODUCT_VIEWS.has(grid.gridEl.closest('[ui-view^="main."]')?.getAttribute("ui-view") ?? "") ? "개" : "건"
}

export const OPTIONAL_HINT = "머리말에도 있습니다. 선택이 없을 때는 조건에 맞는 전체에 동작합니다."

/** ERP 동작(대개 확인 창·모달)은 메뉴가 닫히고 포커스가 정리된 뒤 연다. */
export const runTool = (t: MirrorButton) => window.setTimeout(() => t.el.click(), 0)

/**
 * 도구 줄의 선택 처리 입구. 처리할 동작이 있는 화면에서는 늘 같은 자리에 둔다.
 * 선택 전에는 「선택한 행 처리」로 비활성(이유는 툴팁), 선택하면 「선택한 n건 처리 ▾」로 켜진다.
 */
export function SelectionActionsButton({ grid, count }: { grid: ErpGrid; count: number }) {
  const { required, optional } = selectionTools(grid)
  if (!required.length && !optional.length) return null
  if (!count)
    return (
      // 비활성 버튼은 마우스 이벤트를 받지 않으므로 툴팁은 감싼 칸에 둔다.
      <span className="mr-1 inline-flex" title="행을 선택하면 쓸 수 있습니다." tabIndex={0} aria-label="선택한 행 처리: 행을 선택하면 쓸 수 있습니다.">
        <Button size="sm" disabled aria-hidden tabIndex={-1}>
          선택한 행 처리 <ChevronDown className="size-3.5" />
        </Button>
      </span>
    )
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button size="sm" className="mr-1">
          선택한 {count.toLocaleString()}{selectionUnit(grid)} 처리 <ChevronDown className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52">
        {required.map((t) => <ToolItem key={t.label} tool={t} />)}
        {required.length > 0 && optional.length > 0 && <DropdownMenuSeparator />}
        {optional.map((t) => <ToolItem key={t.label} tool={t} hint={OPTIONAL_HINT} />)}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ToolItem({ tool: t, hint }: { tool: MirrorButton; hint?: string }) {
  return (
    <DropdownMenuItem disabled={t.disabled} title={hint} onSelect={() => runTool(t)}>
      {t.label}
      {t.badge && t.badge !== "0" && <span className="ml-auto rounded-full bg-warning px-1.5 text-caption text-primary-foreground tabular-nums">{t.badge}</span>}
    </DropdownMenuItem>
  )
}
