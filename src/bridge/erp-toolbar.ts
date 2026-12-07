/*
 * ERP 표 위 도구 줄(.a-content-tabs-box form > .a-row-content) 어댑터.
 *
 * 작업·엑셀·추가 기능… 버튼과 펼침 목록, 오른쪽의 배송처 일괄지정·데이터 정렬·노출항목설정을 읽어 새 표 도구 줄에 다시 그린다.
 * 누르면 ERP 원래 요소를 누른다(ng-click). 무엇이 보이고 쓸 수 있는지는 ERP(ng-if, perm)가 정한다.
 * 페이지당 행 수(select)는 새 표 아래 페이지 영역이 맡으므로 읽지 않는다.
 */

export type ToolEntry =
  | { kind: "item"; label: string; el: HTMLElement; disabled: boolean }
  | { kind: "header"; label: string }
  | { kind: "separator" }
  | { kind: "sub"; label: string; items: ToolEntry[] }

export interface ToolGroup {
  label: string
  /** 펼침 목록이 없는 버튼이면 누를 요소 */
  el: HTMLElement
  disabled: boolean
  /** 펼침 목록. 없으면 null */
  items: ToolEntry[] | null
}

export interface ToolbarSnapshot {
  left: ToolGroup[]
  right: ToolGroup[]
  /** 합포장 「선택 / 전체」. ERP가 보여 주지 않으면 null */
  bundle: { selected: string; total: string } | null
}

const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim()
const shown = (el: Element) => !el.closest(".ng-hide") && (el as HTMLElement).style.display !== "none" && !el.classList.contains("hide")
const isDisabled = (el: Element) =>
  el.hasAttribute("disabled") || el.classList.contains("disabled") || !!el.closest("li.disabled") || el.getAttribute("aria-disabled") === "true"

function readList(ul: Element): ToolEntry[] {
  const out: ToolEntry[] = []
  const push = (e: ToolEntry) => {
    // 구분선이 겹치거나 맨 앞에 오지 않게
    if (e.kind === "separator" && (!out.length || out[out.length - 1].kind === "separator")) return
    out.push(e)
  }
  for (const child of Array.from(ul.children)) {
    if (!shown(child)) continue
    if (child.classList.contains("dropdown-group")) {
      push({ kind: "separator" })
      out.push(...readList(child))
      continue
    }
    if (child.classList.contains("divider")) {
      push({ kind: "separator" })
      continue
    }
    if (child.classList.contains("dropdown-header")) {
      const t = text(child)
      if (t) push({ kind: "header", label: t })
      continue
    }
    const sub = child.querySelector(":scope > ul.dropdown-menu")
    if (child.classList.contains("dropdown-menu-sub") && sub) {
      const items = readList(sub)
      const t = text(child.querySelector(":scope > a"))
      if (t && items.length) push({ kind: "sub", label: t, items })
      continue
    }
    const a = child.querySelector<HTMLElement>(":scope > a")
    const t = text(a)
    if (a && t) push({ kind: "item", label: t, el: a, disabled: isDisabled(a) })
  }
  while (out.length && out[out.length - 1].kind === "separator") out.pop()
  return out
}

function readGroups(scope: Element | null): ToolGroup[] {
  if (!scope) return []
  const out: ToolGroup[] = []
  for (const g of Array.from(scope.querySelectorAll<HTMLElement>(".btn-group"))) {
    if (!shown(g)) continue
    const btn = g.querySelector<HTMLButtonElement>(":scope > button")
    if (!btn || !shown(btn) || btn.type === "submit") continue
    const label = text(btn)
    if (!label) continue
    const ul = g.querySelector(":scope > ul.dropdown-menu")
    const items = ul ? readList(ul) : null
    out.push({ label, el: btn, disabled: isDisabled(btn), items })
  }
  return out
}

/** 새 표가 들어 있는 카드(.a-content-tabs-box)의 ERP 도구 줄. */
export function toolbarRow(gridEl: Element): HTMLElement | null {
  return gridEl.closest(".a-content-tabs-box")?.querySelector<HTMLElement>("form > .a-row-content, :scope > .a-row-content") ?? null
}

export function readToolbar(row: HTMLElement | null): ToolbarSnapshot {
  if (!row) return { left: [], right: [], bundle: null }
  const cols = Array.from(row.children)
  const left = cols.find((c) => !c.classList.contains("text-right")) ?? null
  const right = cols.find((c) => c.classList.contains("text-right")) ?? null
  const boxes = left ? Array.from(left.querySelectorAll(".page-number .page-number-box")).map(text) : []
  // [선택, /, 전체, (합포장:, 선택, /, 전체)]
  const bundle = boxes.length >= 7 ? { selected: boxes[4], total: boxes[6].replace(/\)$/, "") } : null
  return { left: readGroups(left), right: readGroups(right), bundle }
}

/** 도구 줄이 바뀌면(ERP가 다시 그리면) 알린다. */
export function watchToolbar(row: HTMLElement, onChange: () => void): () => void {
  let raf = 0
  const mo = new MutationObserver(() => {
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      onChange()
    })
  })
  mo.observe(row, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "disabled", "style"] })
  return () => {
    mo.disconnect()
    if (raf) cancelAnimationFrame(raf)
  }
}
