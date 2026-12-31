import { useRef, useEffect, type ReactNode } from "react"
import { CircleHelp } from "@/components/icons"

import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu"
import { formatCount } from "@/lib/utils"
import type { ErpMenuEntry, ErpRow } from "@/bridge/erp-grid"
import { CategoryMenu, type CategoryMenuProps } from "./CategoryMenu"
import type { RowAction } from "./RowActions"
import { SelectionContextItems } from "./SelectionActions"
import { hasSelectionActions, productSendAction, runAction, selectionLabels, type ActionModel } from "./action-model"

export interface RowMenuState {
  detail: RowAction | null
  add: RowAction | null
  /** 이 상품을 옆에 두고 새 상품을 등록하기 */
  reference?: RowAction | null
  /** 쇼핑몰의 상품 판매 페이지 열기. 링크가 없는 행은 null. */
  shop?: RowAction | null
  row: ErpRow
  /** ERP가 만든 메뉴. 준비하지 못했으면 null. */
  entries: ErpMenuEntry[] | null
  /** 메뉴가 적용될 선택 건수(우클릭한 행 포함) */
  selected: number
  unit: "건" | "개"
  /** 그중 지금 화면에 보이지 않는 건수 */
  offscreen: number
  /** 고른 행이 없어 우클릭한 행만 임시 대상으로 쓰는 메뉴 */
  temporary?: boolean
  /** 화면의 작업(도구 줄 「선택한 n건 처리」와 같은 목록을 「처리」 묶음으로 보인다) */
  actions?: ActionModel
  /** 상품 분류에 넣기. 분류가 있는 화면에서만 준다. */
  assign?: CategoryMenuProps
}

/**
 * 「처리」 묶음에 이미 있는 작업을 ERP 메뉴에서 뺀다(ERP의 주문관리·고객관리는 도구 줄 작업 ▾과 같은 항목이다).
 * 비게 된 하위 메뉴와, 뒤따르는 항목이 없는 제목·겹친 구분선도 정리한다.
 */
export function withoutDuplicates(entries: ErpMenuEntry[], labels: Set<string>): ErpMenuEntry[] {
  const norm = (t: string) => t.replace(/\s+/g, "")
  const kept: ErpMenuEntry[] = []
  for (const e of entries) {
    if (e.kind === "item" && labels.has(norm(e.text))) continue
    if (e.kind === "sub") {
      const children = withoutDuplicates(e.children, labels)
      if (children.some((c) => c.kind === "item" || c.kind === "sub")) kept.push({ ...e, children })
      continue
    }
    kept.push(e)
  }
  const out: ErpMenuEntry[] = []
  kept.forEach((e, i) => {
    if (e.kind === "separator" && (!out.length || out[out.length - 1].kind === "separator")) return
    // 제목은 바로 다음이 항목일 때만 남긴다(구분선이 오면 그 묶음은 비었다).
    if (e.kind === "label") {
      const next = kept[i + 1]
      if (!next || (next.kind !== "item" && next.kind !== "sub")) return
    }
    out.push(e)
  })
  while (out.length && (out[out.length - 1].kind === "separator" || out[out.length - 1].kind === "label")) out.pop()
  return out
}

/** 항목이 이만큼보다 많으면 제목(주문관리·고객관리…)으로 나뉜 묶음을 하위 메뉴로 접는다. 화면 아래로 넘치지 않게. */
const FOLD_OVER = 10

const countItems = (entries: ErpMenuEntry[]): number =>
  entries.reduce((n, e) => n + (e.kind === "item" ? 1 : e.kind === "sub" ? countItems(e.children) : 0), 0)

/** 제목 아래 항목들을 그 제목의 하위 메뉴 하나로 바꾼다. 제목 앞 항목과 제목 없는 묶음은 그대로 둔다. */
export function foldSections(entries: ErpMenuEntry[]): ErpMenuEntry[] {
  if (countItems(entries) <= FOLD_OVER) return entries
  const out: ErpMenuEntry[] = []
  let section: { kind: "sub"; text: string; children: ErpMenuEntry[] } | null = null
  for (const e of entries) {
    if (e.kind === "label") {
      section = { kind: "sub", text: e.text, children: [] }
      out.push(section)
    } else if (e.kind === "separator") {
      section = null
      out.push(e)
    } else if (section) {
      section.children.push(e)
    } else {
      out.push(e)
    }
  }
  return out.filter((e) => e.kind !== "sub" || e.children.length > 0)
}

function renderEntries(entries: ErpMenuEntry[], prefix = ""): ReactNode[] {
  return entries.map((e, i) => {
    const key = `${prefix}${i}`
    switch (e.kind) {
      case "separator":
        return <ContextMenuSeparator key={key} />
      case "label":
        return (
          <ContextMenuLabel key={key} className="px-2 pt-2 pb-1 text-caption font-medium text-muted-foreground">
            {e.text}
          </ContextMenuLabel>
        )
      case "sub":
        return (
          <ContextMenuSub key={key}>
            <ContextMenuSubTrigger className="text-table">{e.text}</ContextMenuSubTrigger>
            <ContextMenuSubContent className="min-w-48">{renderEntries(e.children, `${key}.`)}</ContextMenuSubContent>
          </ContextMenuSub>
        )
      case "item":
        return (
          <ContextMenuItem
            key={key}
            disabled={!e.enabled}
            title={e.tooltip}
            className="text-table"
            onSelect={(ev) => {
              const native = ev as unknown as Event
              // 메뉴가 닫히고 포커스가 정리된 뒤 ERP 동작(대개 확인 창·모달)을 연다.
              window.setTimeout(() => e.run(native), 0)
            }}
          >
            {e.text}
            {e.tooltip && <CircleHelp className="ml-auto size-4 text-muted-foreground" />}
          </ContextMenuItem>
        )
    }
  })
}

export function rowMenuShortcut(e: Pick<KeyboardEvent, "code" | "key" | "altKey" | "metaKey" | "ctrlKey" | "shiftKey" | "isComposing">) {
  if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.isComposing) return
  if (e.code === "KeyQ" || e.key.toLowerCase() === "q") return "send"
  if (e.code === "KeyE" || e.key.toLowerCase() === "e") return "detail"
  if (e.code === "KeyV" || e.key.toLowerCase() === "v") return "shop"
}

export function RowContextMenuContent({
  menu,
  onAction,
  onSelectOnly,
  onShowOriginal,
}: {
  menu: RowMenuState | null
  /** 선택한 행에 적용되는 작업을 골랐을 때. 메뉴가 닫히기 전에 부른다. */
  onAction: () => void
  onSelectOnly: () => void
  onShowOriginal?: () => void
}) {
  const detailRef = useRef<HTMLDivElement>(null)
  const sendRef = useRef<HTMLDivElement>(null)
  const shopRef = useRef<HTMLDivElement>(null)
  const send = productSendAction(menu?.actions)
  const sendEl = send?.el
  const sendDisabled = !menu?.selected || send?.disabled
  const disabled = !menu?.detail || menu.detail.disabled
  useEffect(() => {
    if (!menu?.detail && !menu?.shop && !sendEl) return
    function shortcut(e: KeyboardEvent) {
      const action = rowMenuShortcut(e)
      const item = action && { send: sendRef, detail: detailRef, shop: shopRef }[action].current
      if (!item?.isConnected || e.composedPath().some(n => n instanceof HTMLElement &&
          (n.isContentEditable || n.matches("input,textarea,select")))) return
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat && !item.hasAttribute("data-disabled")) item.click()
    }
    window.addEventListener("keydown", shortcut, true)
    return () => window.removeEventListener("keydown", shortcut, true)
  }, [menu, sendEl])
  if (!menu) return null
  // 구분선은 「처리」와 겹치는 것을 뺀 뒤에도 남는 항목이 있을 때만 긋는다.
  const entries = menu.entries && foldSections(menu.actions ? withoutDuplicates(menu.entries, selectionLabels(menu.actions)) : menu.entries)
  const selection = menu.actions && hasSelectionActions(menu.actions) ? menu.actions : null
  const hasTools = menu.detail || sendEl || menu.shop || menu.add || menu.reference || menu.selected > 1 || menu.assign || selection
  return (
    <ContextMenuContent className="w-60" onContextMenu={(e) => e.preventDefault()}
      // 하위 메뉴와 키보드 실행도 click으로 온다. 그 행의 버튼을 바로 누르는 항목(상세·추가)은 선택이 필요 없어 뺀다.
      onClickCapture={e => {
        const item = (e.target as Element).closest("[role=menuitem]")
        if (item && !item.matches("[data-disabled],[aria-haspopup],[data-row-only]")) onAction()
      }}>
      <div className="px-2 pt-2 pb-1 text-label text-muted-foreground">
        {menu.temporary ? "우클릭한 행에만 적용" : <>선택 <b className="font-semibold text-foreground">{formatCount(menu.selected)}</b>{menu.unit}에 적용</>}
        {menu.offscreen > 0 && <span className="text-warning-fg"> · 화면 밖 {formatCount(menu.offscreen)}{menu.unit} 포함</span>}
      </div>
      {menu.detail && <ContextMenuItem ref={detailRef} data-row-only className="text-table" disabled={disabled}
        aria-keyshortcuts="E" onSelect={event => {
          if (!disabled) window.setTimeout(() => menu.detail?.click(event), 0)
        }}>
        {menu.detail.label}
        <ContextMenuShortcut>E</ContextMenuShortcut>
      </ContextMenuItem>}
      {sendEl && <ContextMenuItem ref={sendRef} className="text-table" disabled={sendDisabled}
        aria-keyshortcuts="Q" onSelect={() => {
          if (!sendDisabled) runAction(sendEl)
        }}>
        상품전송
        <ContextMenuShortcut>Q</ContextMenuShortcut>
      </ContextMenuItem>}
      {menu.shop && <ContextMenuItem ref={shopRef} data-row-only className="text-table" disabled={menu.shop.disabled}
        aria-keyshortcuts="V" onSelect={event => window.setTimeout(() => menu.shop?.click(event), 0)}>
        {menu.shop.label}
        <ContextMenuShortcut>V</ContextMenuShortcut>
      </ContextMenuItem>}
      {menu.add && <ContextMenuItem data-row-only className="text-table" disabled={menu.add.disabled || menu.selected > 1}
        onSelect={event => window.setTimeout(() => menu.add?.click(event), 0)}>{menu.add.label}</ContextMenuItem>}
      {menu.reference && <ContextMenuItem data-row-only className="text-table" disabled={menu.reference.disabled}
        onSelect={event => window.setTimeout(() => menu.reference?.click(event), 0)}>{menu.reference.label}</ContextMenuItem>}
      {menu.selected > 1 && (
        <ContextMenuItem
          className="text-table"
          onSelect={(ev) => {
            // 메뉴를 닫지 않고, 이 행만 선택한 상태로 다시 구성한다.
            ev.preventDefault()
            onSelectOnly()
          }}
        >
          이 행만 선택
        </ContextMenuItem>
      )}
      {menu.assign && <CategoryMenu {...menu.assign} />}
      {selection && <SelectionContextItems model={selection} />}
      {hasTools && (!entries || entries.length > 0) && <ContextMenuSeparator />}
      {entries ? (
        entries.length ? (
          renderEntries(entries)
        ) : hasTools ? null : (
          <ContextMenuLabel className="text-label font-normal text-muted-foreground">쓸 수 있는 작업이 없습니다.</ContextMenuLabel>
        )
      ) : (
        <>
          <ContextMenuLabel className="text-label font-normal text-muted-foreground">플토 메뉴를 불러오지 못했습니다.</ContextMenuLabel>
          {onShowOriginal && <ContextMenuItem className="text-table" onSelect={onShowOriginal}>
            원래 표 보기
          </ContextMenuItem>}
        </>
      )}
    </ContextMenuContent>
  )
}
