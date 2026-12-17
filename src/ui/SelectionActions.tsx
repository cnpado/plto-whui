/*
 * 작업 메뉴들. 자리 나누기는 action-model.ts, 결과 선택 필요 여부는 bridge/row-actions.ts.
 * - SelectionActionsButton: 도구 줄의 선택 처리 입구. 늘 같은 자리, 선택 전에는 비활성.
 *   메뉴는 상태 변경 → 인쇄(묶음 제목으로 펼침) → 쇼핑몰 전송 ▸ → 주문(상품·문의) 편집 ▸ → 메시지 발송 ▸(하위 메뉴).
 *   상태를 바꾸는 작업은 오른쪽에 바뀔 상태를 표의 상태 배지 모양으로 보인다(bridge/row-actions.ts actionResult).
 *   쇼핑몰 전송은 상태를 바꾸는 것 → 그 밖의 전송 → 스케줄러 예약 순으로 나눈다.
 * - ActionMenuButton: 도구 줄 오른쪽 「메시지 ▾」「엑셀 ▾」「규칙 관리 ▾」.
 * - SelectionContextItems: 행 우클릭 메뉴의 같은 목록.
 */
import type { ComponentType } from "react"
import { ChevronDown, type LucideProps } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger,
} from "@/components/ui/context-menu"
import type { ErpGrid } from "@/bridge/erp-grid"
import { actionNote, actionResult, editLabel, KIND_LABEL, type SelectionKind } from "@/bridge/row-actions"
import { toneBadge } from "./tone"
import { gridNoun, hasSelectionActions, runAction, type ActionItem, type ActionModel } from "./action-model"

const NEED_SELECTION = "행을 선택하면 쓸 수 있습니다."
const OPTIONAL_HINT = "선택이 없을 때는 조건에 맞는 전체에 동작합니다."

const hintOf = (i: ActionItem, count: number) => {
  const r = actionResult(i.label)
  const hint = i.info.need === "required" && !count ? NEED_SELECTION : i.info.need === "optional" ? OPTIONAL_HINT : undefined
  return [actionNote(i.label), r && `누르면 「${r.status}」 상태가 됩니다.`, hint].filter(Boolean).join(" ") || undefined
}
const offOf = (i: ActionItem, count: number) => i.disabled || (i.info.need === "required" && !count)

/** 펼침(묶음 제목) 결과 하위 메뉴 결 */
const OPEN_KINDS = ["advance", "print"] as const
const SUB_KINDS = ["send", "edit", "contact"] as const

const subLabel = (k: SelectionKind, noun: string) => (k === "edit" ? editLabel(noun) : KIND_LABEL[k])

/**
 * 하위 메뉴 안의 작은 묶음. 쇼핑몰 전송은 상태를 바꾸는 것 / 그 밖의 전송 / 스케줄러 예약으로 나눠 사이에 구분선을 둔다.
 * 다른 결은 한 묶음.
 */
export function subGroups(k: SelectionKind, items: ActionItem[]): ActionItem[][] {
  if (k !== "send") return [items]
  const sched = (i: ActionItem) => /스케줄러/.test(i.label)
  return [
    items.filter((i) => !sched(i) && actionResult(i.label)),
    items.filter((i) => !sched(i) && !actionResult(i.label)),
    items.filter(sched),
  ].filter((g) => g.length > 0)
}

/** 작업을 마치면 바뀔 상태. 표의 상태 배지와 같은 모양·색이라 「누르면 이 배지가 된다」로 읽힌다. */
function ResultMark({ label }: { label: string }) {
  const r = actionResult(label)
  if (!r) return null
  return <span className={`ml-auto shrink-0 rounded px-1.5 py-px text-caption ${toneBadge[r.tone]}`}>{r.status}</span>
}

// ---- 드롭다운(도구 줄) ---------------------------------------------------------

function DropItem({ item: i, count }: { item: ActionItem; count: number }) {
  if (i.sub)
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger disabled={offOf(i, count)}>{i.label}</DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="max-h-[min(480px,var(--radix-dropdown-menu-content-available-height))] min-w-48">
          {i.sub.map((s) => (
            <DropdownMenuItem key={s.label} disabled={s.disabled} onSelect={() => runAction(s.el)}>{s.label}</DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    )
  return (
    <DropdownMenuItem disabled={offOf(i, count)} title={hintOf(i, count)} onSelect={() => i.el && runAction(i.el)}>
      {i.label}
      <ResultMark label={i.label} />
      {i.badge && i.badge !== "0" && <span className="ml-auto rounded-full bg-warning px-1.5 text-caption text-primary-foreground tabular-nums">{i.badge}</span>}
    </DropdownMenuItem>
  )
}

/** 선택 처리 메뉴 안(도구 줄). */
export function SelectionMenuItems({ model, count }: { model: ActionModel; count: number }) {
  const blocks: React.ReactNode[] = []
  for (const k of OPEN_KINDS) {
    const items = model.selection[k]
    if (!items.length) continue
    if (blocks.length) blocks.push(<DropdownMenuSeparator key={k + "-sep"} />)
    blocks.push(<DropdownMenuLabel key={k + "-label"}>{KIND_LABEL[k]}</DropdownMenuLabel>)
    items.forEach((i) => blocks.push(<DropItem key={i.label} item={i} count={count} />))
  }
  const subs = SUB_KINDS.filter((k) => model.selection[k].length)
  if (subs.length && blocks.length) blocks.push(<DropdownMenuSeparator key="sub-sep" />)
  for (const k of subs)
    blocks.push(
      <DropdownMenuSub key={k}>
        <DropdownMenuSubTrigger>{subLabel(k, model.noun)}</DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="max-h-[min(520px,var(--radix-dropdown-menu-content-available-height))] min-w-56">
          {subGroups(k, model.selection[k]).map((g, gi) => [
            gi > 0 && <DropdownMenuSeparator key={"sep" + gi} />,
            ...g.map((i) => <DropItem key={i.label} item={i} count={count} />),
          ])}
        </DropdownMenuSubContent>
      </DropdownMenuSub>,
    )
  return <>{blocks}</>
}

/**
 * 도구 줄의 선택 처리 입구. 처리할 작업이 있는 화면에서는 늘 같은 자리에 둔다.
 * 선택 전에는 「선택한 행 처리」로 비활성(이유는 툴팁), 선택하면 「선택한 n건 처리 ▾」로 켜진다.
 */
export function SelectionActionsButton({ grid, model, count }: { grid: ErpGrid; model: ActionModel; count: number }) {
  if (!hasSelectionActions(model)) return null
  if (!count)
    return (
      // 비활성 버튼은 마우스 이벤트를 받지 않으므로 툴팁은 감싼 칸에 둔다.
      <span className="mr-1 inline-flex" title={NEED_SELECTION} tabIndex={0} aria-label={`선택한 행 처리: ${NEED_SELECTION}`}>
        <Button size="sm" disabled aria-hidden tabIndex={-1}>
          선택한 행 처리 <ChevronDown className="size-3.5" />
        </Button>
      </span>
    )
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button size="sm" className="mr-1">
          선택한 {count.toLocaleString()}{gridNoun(grid).unit} 처리 <ChevronDown className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-[min(560px,var(--radix-dropdown-menu-content-available-height))] min-w-56">
        <SelectionMenuItems model={model} count={count} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** 도구 줄 오른쪽의 결별 메뉴(엑셀·관리·연락). */
export function ActionMenuButton({ label, icon: I, items, count, align = "end" }: {
  label: string
  icon?: ComponentType<LucideProps>
  items: ActionItem[]
  count: number
  align?: "start" | "end"
}) {
  if (!items.length) return null
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          {I && <I />}
          {label}
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="min-w-48">
        {items.map((i) => <DropItem key={i.label} item={i} count={count} />)}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** 접힌 도구 줄 ⋯ 안에서 결별 메뉴를 하위 메뉴로. */
export function ActionSubMenu({ label, icon: I, items, count }: { label: string; icon?: ComponentType<LucideProps>; items: ActionItem[]; count: number }) {
  if (!items.length) return null
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>{I ? <I className="text-muted-foreground" /> : <span className="size-4" />}{label}</DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-48">
        {items.map((i) => <DropItem key={i.label} item={i} count={count} />)}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

// ---- 우클릭 메뉴 -------------------------------------------------------------

function CtxItem({ item: i }: { item: ActionItem }) {
  if (i.sub)
    return (
      <ContextMenuSub>
        <ContextMenuSubTrigger className="text-table" disabled={i.disabled}>{i.label}</ContextMenuSubTrigger>
        <ContextMenuSubContent className="min-w-48">
          {i.sub.map((s) => (
            <ContextMenuItem key={s.label} className="text-table" disabled={s.disabled} onSelect={() => runAction(s.el)}>{s.label}</ContextMenuItem>
          ))}
        </ContextMenuSubContent>
      </ContextMenuSub>
    )
  return (
    <ContextMenuItem className="text-table" disabled={i.disabled} title={hintOf(i, 1)}
      onSelect={() => i.el && runAction(i.el)}>
      {i.label}
      <ResultMark label={i.label} />
    </ContextMenuItem>
  )
}

/** 행 우클릭 메뉴의 처리 목록. 우클릭한 행이 선택에 들어가므로 선택 처리 메뉴와 같은 목록이다. */
export function SelectionContextItems({ model }: { model: ActionModel }) {
  const blocks: React.ReactNode[] = []
  for (const k of OPEN_KINDS) {
    const items = model.selection[k]
    if (!items.length) continue
    blocks.push(<ContextMenuSeparator key={k + "-sep"} />)
    blocks.push(<ContextMenuLabel key={k + "-label"} className="px-2 pt-2 pb-1 text-caption font-medium text-muted-foreground">{KIND_LABEL[k]}</ContextMenuLabel>)
    items.forEach((i) => blocks.push(<CtxItem key={i.label} item={i} />))
  }
  const subs = SUB_KINDS.filter((k) => model.selection[k].length)
  if (subs.length) blocks.push(<ContextMenuSeparator key="sub-sep" />)
  for (const k of subs)
    blocks.push(
      <ContextMenuSub key={k}>
        <ContextMenuSubTrigger className="text-table">{subLabel(k, model.noun)}</ContextMenuSubTrigger>
        <ContextMenuSubContent className="max-h-[min(520px,var(--radix-context-menu-content-available-height))] min-w-56">
          {subGroups(k, model.selection[k]).map((g, gi) => [
            gi > 0 && <ContextMenuSeparator key={"sep" + gi} />,
            ...g.map((i) => <CtxItem key={i.label} item={i} />),
          ])}
        </ContextMenuSubContent>
      </ContextMenuSub>,
    )
  return <>{blocks}</>
}
