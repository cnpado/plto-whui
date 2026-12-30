/*
 * 화면의 ERP 작업(머리말 처리 버튼 + 표 도구 줄 메뉴)을 결(bridge/row-actions.ts)에 따라 자리별로 나눈다.
 * - selection: 선택 처리 메뉴(도구 줄 「선택한 n건 처리 ▾」·행 우클릭 「처리」). 진행·쇼핑몰로 보내기·출력·고쳐 쓰기·연락.
 * - file / manage / contact: 도구 줄 오른쪽 「엑셀 ▾」「관리 ▾」「연락 ▾」(연락은 선택 없이 쓸 수 있는 것이 있을 때만).
 * - view: 데이터 정렬처럼 표를 보는 방식(ERP 버튼 그대로). columnSetting: 노출항목설정(표 설정 창 안).
 * - leftover: 표에 없는 작업은 ERP 묶음 그대로 남긴다(처음 보는 화면에서 작업이 사라지지 않게).
 * 누르면 ERP 원래 요소를 그대로 누른다.
 */
import type { ErpGrid } from "@/bridge/erp-grid"
import { readToolButtons, type MirrorButton } from "@/bridge/erp-search"
import { readToolbar, toolbarRow, type ToolEntry, type ToolGroup, type ToolbarSnapshot } from "@/bridge/erp-toolbar"
import { actionInfo, SELECTION_KINDS, type ActionInfo, type SelectionKind } from "@/bridge/row-actions"

export interface ActionItem {
  label: string
  info: ActionInfo
  disabled: boolean
  badge?: string | null
  /** 누를 ERP 요소. 하위 목록(sub)이 있으면 없다. */
  el?: HTMLElement
  sub?: { label: string; el: HTMLElement; disabled: boolean }[]
}

export interface ActionModel {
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

export function productSendAction(model?: ActionModel) {
  if (model?.noun !== "상품") return
  return model.selection.send.find(item => norm(item.label) === "상품전송")
}

/** ERP 요소는 메뉴가 닫히고 포커스가 정리된 뒤 누른다(대개 확인 창·모달을 연다). */
export const runAction = (el: HTMLElement) => window.setTimeout(() => el.click(), 0)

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

export function buildActionModel(headerTools: MirrorButton[], tb: ToolbarSnapshot, noun = "주문"): ActionModel {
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

/** 선택 처리 메뉴에 든 작업 이름(공백 없이). 우클릭 메뉴에서 ERP의 같은 항목을 빼는 데 쓴다. */
export function selectionLabels(model: ActionModel): Set<string> {
  return new Set(SELECTION_KINDS.flatMap((k) => model.selection[k].map((i) => norm(i.label))))
}

export function hasSelectionActions(model: ActionModel) {
  return SELECTION_KINDS.some((k) => model.selection[k].length > 0)
}

/** 표 하나가 있는 화면의 작업을 지금 DOM에서 바로 읽는다(우클릭 메뉴를 열 때). */
export function readActionModel(grid: ErpGrid): ActionModel {
  const view = grid.gridEl.closest<HTMLElement>('[ui-view^="main."]')
  return buildActionModel(view ? readToolButtons(view) : [], readToolbar(toolbarRow(grid.gridEl)), gridNoun(grid).noun)
}
