/*
 * 화면의 ERP 작업(머리말 처리 버튼 + 표 도구 줄 메뉴)을 결(bridge/row-actions.ts)에 따라 자리별로 나눈다.
 * - selection: 선택 처리 메뉴(도구 줄 「선택한 n건 처리 ▾」·행 우클릭 「처리」). 진행·쇼핑몰로 보내기·출력·고쳐 쓰기·연락.
 * - file / manage / contact: 도구 줄 오른쪽 「엑셀 ▾」「관리 ▾」「연락 ▾」(연락은 선택 없이 쓸 수 있는 것이 있을 때만).
 * - view: 데이터 정렬처럼 표를 보는 방식(ERP 버튼 그대로). columnSetting: 노출항목설정(표 설정 창 안).
 * - leftover: 표에 없는 작업은 ERP 묶음 그대로 남긴다(처음 보는 화면에서 작업이 사라지지 않게).
 * 누르면 ERP 원래 요소를 그대로 누른다.
 */
import { formatCount } from "@/lib/utils"
import type { SelectionSummary, ToolbarSource, MenuEntry, SelectionMenu, ToolCommand, ToolMenu, ToolbarActions } from "@/lib/menu"
import type { ErpGrid, ErpSnapshot } from "@/bridge/erp-grid"
import { readToolButtons, type MirrorButton } from "@/bridge/erp-search"
import { readToolbar, toolbarRow, watchToolbar, type ToolEntry, type ToolGroup, type ToolbarSnapshot } from "@/bridge/erp-toolbar"
import { actionInfo, actionNote, changesStatus, editLabel, KIND_LABEL, rowActionNeed, SELECTION_KINDS, type ActionInfo, type SelectionKind } from "@/bridge/row-actions"

interface ActionItem {
  label: string
  info: ActionInfo
  disabled: boolean
  badge?: string | null
  /** 누를 ERP 요소. 하위 목록(sub)이 있으면 없다. */
  el?: HTMLElement
  sub?: { label: string; el: HTMLElement; disabled: boolean }[]
}

interface ActionModel {
  /** 화면의 대상: 주문·상품·문의. 「주문 편집」처럼 메뉴 이름에 붙인다. */
  noun: string
  selection: Record<SelectionKind, ActionItem[]>
  file: ActionItem[]
  manage: ActionItem[]
  view: ToolGroup[]
  columnSetting: ToolGroup | null
  leftover: ToolGroup[]
}

const SELECTION = new Set<string>(SELECTION_KINDS)
const norm = (s: string) => s.replace(/\s+/g, "")

function productSendAction(model?: ActionModel) {
  if (model?.noun !== "상품") return
  return model.selection.send.find(item => norm(item.label) === "상품전송")
}

function flatItems(entries: ToolEntry[]): { label: string; el: HTMLElement; disabled: boolean }[] {
  return entries.flatMap((e) => (e.kind === "item" ? [{ label: e.label, el: e.el, disabled: e.disabled }] : e.kind === "sub" ? flatItems(e.items) : []))
}

/** 남은 항목 정리: 뒤따르는 항목이 없는 제목, 맨 앞·뒤·겹친 구분선을 뺀다. */
function tidy(entries: ToolEntry[]): ToolEntry[] {
  const out: ToolEntry[] = []
  entries.forEach((e, i) => {
    if (e.kind === "separator" && (!out.length || out[out.length - 1].kind === "separator")) return
    if (e.kind === "header") {
      const next = entries[i + 1]
      if (!next || (next.kind !== "item" && next.kind !== "sub")) return
    }
    out.push(e)
  })
  while (out.length && (out[out.length - 1].kind === "separator" || out[out.length - 1].kind === "header")) out.pop()
  return out
}

const PRODUCT_VIEWS = new Set(["main.online_product_list", "main.prod_product_list"])

/** 주문·상품·문의가 아닌 목록의 대상 이름. 「매입처 편집」처럼 메뉴 이름에 붙는다. */
const VIEW_NOUNS: Record<string, string> = {
  "main.prod_set_list": "세트",
  "main.stock_inventory_list": "재고",
  "main.stock_inventory_inout": "내역",
  "main.stock_warehouse_list": "배송처",
  "main.settings_supplier_list": "매입처",
  "main.setForm_template_list": "템플릿",
  "main.work": "작업",
  "main.log_map_history": "매칭",
}

/** 표의 대상 이름(주문·상품·문의)과 셀 단위(건·개). */
export function gridNoun(grid: ErpGrid): { noun: string; unit: "건" | "개" } {
  const view = grid.gridEl.closest('[ui-view^="main."]')?.getAttribute("ui-view") ?? ""
  if (PRODUCT_VIEWS.has(view)) return { noun: "상품", unit: "개" }
  if (VIEW_NOUNS[view]) return { noun: VIEW_NOUNS[view], unit: "건" }
  if (grid.serviceKind === "inquiry") return { noun: "문의", unit: "건" }
  return { noun: "주문", unit: "건" }
}

function collect(headerTools: MirrorButton[], tb: ToolbarSnapshot, noun = "주문"): ActionModel {
  const model: ActionModel = {
    noun,
    selection: { create: [], stock: [], advance: [], purchase: [], send: [], print: [], edit: [], contact: [] },
    file: [],
    manage: [],
    view: [],
    columnSetting: null,
    leftover: [],
  }
  const seen = new Set<string>()
  const place = (item: ActionItem): boolean => {
    const k = norm(item.label)
    if (seen.has(k)) return true
    const { kind, need } = item.info
    if (SELECTION.has(kind)) {
      if (need === "none") return false
      model.selection[kind as SelectionKind].push(item)
    } else if (kind === "file") model.file.push(item)
    else if (kind === "manage") model.manage.push(item)
    else return false
    seen.add(k)
    return true
  }

  // 머리말 처리 버튼: 선택 처리 메뉴에 들어갈 것만(선택과 무관한 것은 머리말에 그대로 있다).
  for (const t of headerTools) {
    const info = actionInfo(t.label)
    if (info && SELECTION.has(info.kind) && info.need !== "none")
      place({ label: t.label, info, disabled: t.disabled, badge: t.badge, el: t.el })
  }

  for (const g of [...tb.left, ...tb.right]) {
    const info = actionInfo(g.label)
    if (info?.kind === "view") {
      if (/노출항목/.test(g.label)) model.columnSetting = g
      else model.view.push(g)
      continue
    }
    if (!g.items) {
      if (!(info && place({ label: g.label, info, disabled: g.disabled, el: g.el }))) model.leftover.push(g)
      continue
    }
    // 묶음째 한 작업인 것(배송처 일괄지정 ▸ 배송처 목록)
    if (info) {
      if (!place({ label: g.label, info, disabled: g.disabled, sub: flatItems(g.items) })) model.leftover.push(g)
      continue
    }
    const rest: ToolEntry[] = []
    for (const e of g.items) {
      if (e.kind === "item") {
        const ei = actionInfo(e.label)
        if (ei && place({ label: e.label, info: ei, disabled: e.disabled, el: e.el })) continue
      } else if (e.kind === "sub") {
        const ei = actionInfo(e.label)
        if (ei && place({ label: e.label, info: ei, disabled: false, sub: flatItems(e.items) })) continue
      }
      rest.push(e)
    }
    const left = tidy(rest)
    if (left.some((e) => e.kind === "item" || e.kind === "sub")) model.leftover.push({ ...g, items: left })
  }
  return model
}

const NEED_SELECTION = "행을 선택하면 쓸 수 있습니다."
const OPTIONAL_HINT = "선택이 없을 때는 조건에 맞는 전체에 동작합니다."

const hintOf = (i: ActionItem, count: number) => {
  const hint = i.info.need === "required" && !count ? NEED_SELECTION : i.info.need === "optional" ? OPTIONAL_HINT : undefined
  return [actionNote(i.label), hint].filter(Boolean).join(" ") || undefined
}
const offOf = (i: ActionItem, count: number) => i.disabled || (i.info.need === "required" && !count)

/** 제목으로 나눌 작업과 하위 메뉴에 넣을 작업. */
const OPEN_KINDS = ["create", "stock", "advance", "purchase", "print"] as const
const SUB_KINDS = ["send", "edit", "contact"] as const

const subLabel = (k: SelectionKind, noun: string) => (k === "edit" ? editLabel(noun) : KIND_LABEL[k])

/**
 * 하위 메뉴 안의 작은 묶음. 쇼핑몰 전송은 상태를 바꾸는 것 / 그 밖의 전송 / 스케줄러 예약으로 나눠 사이에 구분선을 둔다.
 * 다른 결은 한 묶음.
 */
function subGroups(k: SelectionKind, items: ActionItem[]): ActionItem[][] {
  if (k !== "send") return [items]
  const sched = (i: ActionItem) => /스케줄러/.test(i.label)
  return [
    items.filter((i) => !sched(i) && changesStatus(i.label)),
    items.filter((i) => !sched(i) && !changesStatus(i.label)),
    items.filter(sched),
  ].filter((g) => g.length > 0)
}

function entry(item: ActionItem, count: number): MenuEntry {
  const enabled = !offOf(item, count)
  if (item.sub) return {
    kind: "sub", text: item.label, enabled,
    children: item.sub.map(s => ({ kind: "item", text: s.label, enabled: !s.disabled, run: () => s.el.click() })),
  }
  return {
    kind: "item", text: item.label, enabled, badge: item.badge, tooltip: hintOf(item, count),
    run: () => item.el?.click(),
  }
}

/** 두 진입점의 순서, 권한, 선택 범위와 하위 묶음은 항상 한 번에 정한다. */
function selectionMenu(model: ActionModel, count: number): SelectionMenu {
  const entries: MenuEntry[] = []
  for (const kind of OPEN_KINDS) {
    const items = model.selection[kind]
    if (!items.length) continue
    if (entries.length) entries.push({ kind: "separator" })
    entries.push({ kind: "label", text: KIND_LABEL[kind] }, ...items.map(i => entry(i, count)))
  }
  const subs = SUB_KINDS.filter(k => model.selection[k].length)
  if (entries.length && subs.length) entries.push({ kind: "separator" })
  for (const k of subs) {
    const children: MenuEntry[] = []
    for (const group of subGroups(k, model.selection[k])) {
      if (children.length) children.push({ kind: "separator" })
      children.push(...group.map(i => entry(i, count)))
    }
    entries.push({ kind: "sub", text: subLabel(k, model.noun), children })
  }
  const labels = new Set(SELECTION_KINDS.flatMap(k => model.selection[k].map(i => norm(i.label))))
  const item = productSendAction(model)
  const button = item?.el
  // 바로가기도 원래 메뉴와 동일하게 닫힘과 초점 복원이 끝난 뒤 실행한다.
  const shortcut = item && button ? {
    label: item.label, disabled: offOf(item, count), tooltip: hintOf(item, count),
    run: () => { window.setTimeout(() => button.click(), 0) },
  } : undefined
  return { entries, labels, shortcut }
}

const icons: [RegExp, ToolMenu["icon"]][] = [
  [/^작업/, "task"], [/엑셀/, "file"], [/추가 ?기능/, "extra"], [/사은품/, "gift"], [/배송처/, "warehouse"], [/정렬/, "sort"],
]

function remaining(e: ToolEntry): MenuEntry {
  switch (e.kind) {
    case "separator": return e
    case "header": return { kind: "label", text: e.label }
    case "sub": return { kind: "sub", text: e.label, children: e.items.map(remaining) }
    case "item": return { kind: "item", text: e.label, enabled: !e.disabled, run: () => e.el.click() }
  }
}

const command = ({ label, disabled, el }: Pick<ToolGroup, "label" | "disabled" | "el">): ToolCommand =>
  ({ label, disabled, run: () => el.click() })

const settings = (group: ToolGroup) => group.items ? flatItems(group.items).map(command) : [command(group)]

export function buildActionModel(header: MirrorButton[], tb: ToolbarSnapshot, noun: string, count: number): ToolbarActions {
  const model = collect(header, tb, noun)
  const stage = header.filter(t => rowActionNeed(t.label) !== "required").map(t => ({
    ...command(t), badge: t.badge,
    tooltip: rowActionNeed(t.label) === "optional" ? OPTIONAL_HINT : undefined,
  }))
  const menus: ToolMenu[] = [
    { label: KIND_LABEL.file, icon: "file", items: model.file.map(i => entry(i, count)) },
    { label: KIND_LABEL.manage, icon: "settings", items: model.manage.map(i => entry(i, count)) },
  ]
  const contact = model.selection.contact
  const overflow: ToolMenu[] = contact.some(i => i.info.need === "optional")
    ? [{ label: "메시지", icon: "message", items: contact.map(i => entry(i, count)) }] : []
  const extra = model.file.some(item => item.label === "통합 엑셀 다운")
    ? { label: "송장 등록", disabled: false, run: () => { window.dispatchEvent(new Event("whui:shipments")) } } : undefined
  return {
    selection: selectionMenu(model, count), stage, menus: menus.filter(m => m.items.length), overflow, extra,
    columnSetting: model.columnSetting ? settings(model.columnSetting) : undefined,
    sortTools: model.view.length ? model.view.flatMap(settings) : undefined,
    remaining: model.leftover.map(g => {
      const icon = icons.find(([re]) => re.test(g.label))?.[1]
      return g.items ? { icon, label: g.label, disabled: g.disabled, items: g.items.map(remaining) } : { ...command(g), icon }
    }),
  }
}

function watchTools(grid: ErpGrid, update: (snapshot: ToolbarSnapshot) => void) {
  const row = toolbarRow(grid.gridEl)
  const read = () => update(readToolbar(row))
  read()
  return row ? watchToolbar(row, read) : undefined
}

function headerButtons(grid: ErpGrid) {
  const view = grid.gridEl.closest<HTMLElement>('[ui-view^="main."]')
  return view ? readToolButtons(view) : []
}

function toolbarActions(grid: ErpGrid, tb: ToolbarSnapshot, enabled: boolean, count: number) {
  const { noun, unit } = gridNoun(grid)
  const actions = buildActionModel(enabled ? headerButtons(grid) : [], tb, noun, count)
  const openLabel = noun === "상품" ? "상품 메모·로그 다시 열기" :
    grid.serviceKind === "work" ? "작업 결과 열기" : grid.serviceKind === "inquiry" ? "문의 상세 열기" : "주문 상세 열기"
  const bundle = noun === "상품" ? null : tb.bundle
  const aggregate = bundle ? {
    label: "합포장", value: formatCount(bundle.selected), unit: "건", active: bundle.selected !== "0",
  } : undefined
  return { ...actions, noun, unit, openLabel, aggregate }
}

/** 우클릭은 대상 행을 먼저 선택한 뒤 그 시점의 사용 가능 작업을 읽는다. */
export function readActionModel(grid: ErpGrid): SelectionMenu {
  return selectionMenu(collect(headerButtons(grid), readToolbar(toolbarRow(grid.gridEl)), gridNoun(grid).noun), 1)
}

const empty: ToolbarSnapshot = { left: [], right: [], bundle: null }

export function toolbarSource(grid: ErpGrid, allPages: boolean): ToolbarSource {
  const read = (count: number) => toolbarActions(grid, empty, false, count)
  return {
    empty: read,
    watch(update) {
      if (allPages) { update(read); return }
      return watchTools(grid, tools => update(count => toolbarActions(grid, tools, true, count)))
    },
  }
}

export function selectionSummary(grid: ErpGrid, snap: ErpSnapshot, allPages: boolean, temporary: boolean): SelectionSummary {
  const count = temporary ? 0 : snap.selectedCount
  const masters = temporary ? 0 : snap.selectedMasters ?? 0
  const hidden = temporary ? 0 : snap.hiddenSelected
  return {
    count, total: snap.totalItems, loading: snap.loading,
    detail: masters > 0 ? `마스터 ${formatCount(masters)} · 쇼핑몰 ${formatCount(count - masters)}` : undefined,
    filter: masters > 0 && count > masters ? {
      label: "마스터 제외", tooltip: "쇼핑몰 상품만 선택 상태로 남깁니다", disabled: false, run: () => grid.deselectMasters(),
    } : undefined,
    hidden: hidden ? `${allPages ? "다른 페이지" : "숨긴 행"} ${formatCount(hidden)}${gridNoun(grid).unit} 포함` : undefined,
  }
}
