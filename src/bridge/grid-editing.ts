import type { CellDraft, EditCell } from "@/lib/editor"
import { fallbackPhone } from "@/lib/orderer-phone"
import { formatCount } from "@/lib/utils"
import { watchDetailOpen } from "./detail-target"
import type { ErpColumn, ErpGrid, ErpRow, ErpSnapshot } from "./erp-grid"
import { applyEdit, editedText, makeEditRequest } from "./grid-edit"
import { COLUMN_EDITS, editBlockReason, editTargets, validate, type EditStore } from "./order-edit"
import { beforeRefresh } from "./table-refresh"
import { cleanText } from "./template"

type DraftOf = (row: ErpRow, key: string) => CellDraft | null
const none = { kind: "none" } as const

/** 권한·저장 함수가 같은 조회 결과 안에서 바뀔 수 있어 그릴 때마다 확인한다. */
export function gridEditRestriction(grid: ErpGrid) {
  return grid.isOrderList ? grid.orderEditUnsupported() : null
}

/** 주문, 상품, 통합 출고가 같은 편집기를 쓴다. 직접 고칠 수 없는 열은 원본 작업을 확인한다. */
export function gridEditor(grid: ErpGrid, snap: ErpSnapshot, store: EditStore, unsupported: string | null, custom?: DraftOf) {
  const order = grid.isOrderList
  const entities = () => snap.rows.map(row => row.entity)
  let indexed: Map<string, ErpRow["entity"]> | undefined
  const currentEntities = () => indexed ??= new Map(snap.rows.map(row => [String(row.entity.uniq), row.entity]))

  function at(row: ErpRow, col: string): EditCell {
    if (custom) {
      const draft = custom(row, col)
      if (!draft) return none
      const { original, value, validate } = draft
      return { kind: "inline", value, validate, change: value !== original ? { original, value } : undefined }
    }
    const keys = order && COLUMN_EDITS[col]
    if (!keys) return none
    const { entity } = row
    const reason = unsupported ?? store.pendingReason(entity) ?? editBlockReason(entity)
    const change = keys.some(k => store.changed(String(entity.uniq), k)) ? {
      original: keys.map(k => store.original(entity, k)).filter(Boolean).join(" "),
      value: editedText(store, entity, col),
    } : undefined
    if (reason) return { kind: "blocked", reason, change }
    const key = keys[0]
    if (keys.length === 1) return {
      kind: "inline", change, get value() { return store.value(entity, key) },
      validate: text => validate(key, text),
    }
    return { kind: "popover", change, request: anchor => makeEditRequest(store, entities(), entity, keys, anchor) }
  }

  function open(row: ErpRow, key: string, product: boolean, showDetail: () => void) {
    if (key === "widget") return true
    if (grid.serviceKind) { showDetail(); return true }
    if (order || snap.selectedCount > 1 || !grid.stillAttached()) return false
    const button = grid.templateButton(row, "widget", "수정") ?? grid.detailButton(row)
    if (!button || button.disabled) return false
    if (product) watchDetailOpen(grid, row, true)
    button.click(new MouseEvent("click"))
    return true
  }

  function copy(row: ErpRow, column: ErpColumn) {
    const { entity } = row
    const keys = order && COLUMN_EDITS[column.key]
    const dirty = !!keys && keys.some(k => store.changed(String(entity.uniq), k))
    const mobile = column.key === "order_tel" ? fallbackPhone(entity.order_tel, entity.order_htel) : null
    return custom?.(row, column.key)?.value ??
      (dirty ? editedText(store, entity, column.key) : mobile ?? cleanText(grid.plainValue(row, column)).trim())
  }

  function commit(row: ErpRow, col: string, value: string) {
    if (custom) return custom(row, col)?.commit(value)
    const key = COLUMN_EDITS[col][0]
    if (value !== store.value(row.entity, key)) applyEdit(store, entities(), row.entity, { [key]: value })
  }

  function hint(row: ErpRow, col: string) {
    const key = !custom && order && COLUMN_EDITS[col]?.[0]
    const count = key ? editTargets(entities(), row.entity, key).length : 0
    return count > 1 ? `합포장 ${formatCount(count)}건에 함께 적용됩니다.` : undefined
  }

  function guard(visible: () => boolean, editing: boolean, warn: () => void) {
    const view = grid.gridEl.closest('[ui-view^="main."]')
    if (!view) return
    const block = (event: Event) => {
      if (!visible()) return
      if (snap.loading) return event.preventDefault()
      if (!editing) {
        if (!order || !store.size) return
        const edited = new Set(store.list().map(d => d.uniq))
        if (!snap.rows.some(row => edited.has(String(row.entity.uniq)))) return
      }
      event.preventDefault()
      warn()
    }
    view.addEventListener(beforeRefresh, block)
    return () => view.removeEventListener(beforeRefresh, block)
  }

  return {
    at, hint, open, copy, commit, guard, currentEntities,
    sheet: order && !custom,
    skipReadOnly: !!custom,
    apply: (row: ErpRow, values: Record<string, string>) => applyEdit(store, entities(), row.entity, values),
  }
}
