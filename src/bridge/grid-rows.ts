import type { ErpRow } from "./erp-grid"

type Entity = ErpRow["entity"]

// ERP의 그룹 제목은 첫 데이터 행을 복사한 뒤 별도 템플릿으로 그린다.
// 실제 마스터 상품(ui-grid-family-parent-row)과 합포장 대표 행은 업무 행이다.
export function isGroupHeading(entity: Entity) {
  return entity.groupRowYn === true ||
    /(?:^|\s)ui-grid-group-header-row(?:\s|$)/.test(entity._uiGridData?.uiGridClass ?? "")
}

function idField(view: string) {
  switch (view) {
    case "main.online_product_list": return "ol_shop_no"
    case "main.prod_product_list": return "prod_no"
    case "main.setForm_template_list": return "template_no"
    default: return null
  }
}

/** 원본의 순서와 행 객체를 보존한다. 우클릭과 선택은 ERP의 원래 행 인덱스를 사용한다. */
export function businessRows(rows: ErpRow[], data: Entity[], view: string): ErpRow[] {
  const field = idField(view)
  if (!field) return rows.filter(row => !isGroupHeading(row.entity))

  // 재조회 시 ui-grid가 이전 행을 제거하기 전에 새 행을 붙일 수 있다.
  // 현재 응답에 속하는 행을 우선하고, 실제 관리 번호가 확인되는 경우에만 합친다.
  const current = new Set(data)
  const byId = new Map<string, number>()
  const result: ErpRow[] = []
  for (const row of rows) {
    const e = row.entity
    if (isGroupHeading(e)) continue
    const id = e[field]
    if (!/^[1-9]\d*$/.test(String(id))) {
      result.push(row)
      continue
    }
    const key = String(e.sol_no ?? "") + ":" + id
    const index = byId.get(key)
    if (index === undefined) {
      byId.set(key, result.length)
      result.push(row)
      continue
    }
    const old = result[index]
    if (!current.has(old.entity) && current.has(e)) result[index] = row
    else if (old.entity === e && row.isSelected) result[index] = row
  }
  return result
}
