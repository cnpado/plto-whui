type Row = { isSelected: boolean; visible?: boolean; entity: { shop_cd?: unknown } }

// ui-grid의 getSelectedRows는 모든 현재 행을 대상으로 한다. 접힘과 필터는 선택을 해제하지 않는다.
export function countSelection(rows: readonly Row[], products: boolean) {
  let selectedCount = 0
  let selectedMasters = 0
  let hiddenSelected = 0
  for (const row of rows) {
    if (!row.isSelected) continue
    selectedCount++
    if (products && row.entity.shop_cd === "Z000") selectedMasters++
    if (row.visible === false) hiddenSelected++
  }
  return { selectedCount, selectedMasters, hiddenSelected }
}

/** 선택이 이 행 하나뿐인지 확인한다. 다시 조회하면 행 객체가 바뀌므로 key 값이 같은 행도 같은 행으로 본다. */
export function onlySelected(rows: readonly { isSelected: boolean; entity: Record<string, unknown> }[], target: { entity: Record<string, unknown> }, key: string) {
  const selected = rows.filter(r => r.isSelected)
  if (selected.length !== 1) return false
  const id = String(target.entity[key] ?? "")
  return selected[0] === target || (!!id && id !== "0" && String(selected[0].entity[key] ?? "") === id)
}

// getSelectedCount는 행이 교체될 때 이전 값이 남을 수 있다.
// 선택을 강제로 해제하거나 복원하지 않고 ui-grid의 파생 카운터만 보정한다.
export function reconcileSelection(rows: readonly Row[], selection?: { selectedCount?: number }) {
  if (typeof selection?.selectedCount !== "number") return
  const { selectedCount } = countSelection(rows, false)
  if (selection.selectedCount !== selectedCount) selection.selectedCount = selectedCount
}
