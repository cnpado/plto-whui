import type { EditRequest, EditField } from "@/lib/editor"
import { formatCount } from "@/lib/utils"
import { EDIT_FIELDS, editTargets, validate, type EditKey, type EditStore } from "./order-edit"

export function editForm(keys: EditKey[], bundleMates: number): Pick<EditRequest, "fields" | "scope" | "pick"> {
  const fields = keys.map((key): EditField => ({
    id: key, label: EDIT_FIELDS[key].label, required: EDIT_FIELDS[key].required,
    validate: value => validate(key, value),
    lookup: key === "to_zipcd" ? "주소 검색" : undefined,
    previousLabel: key === "to_addr1" ? "이전 주소" : undefined,
    focusAfterPick: key === "to_addr2",
  }))
  return {
    fields,
    scope: bundleMates > 0 ? `이 주문을 포함한 합포장 ${formatCount(bundleMates + 1)}건에 함께 적용됩니다.` : undefined,
    pick: row => ({ to_zipcd: row.postalCode, to_addr1: row.street }),
  }
}

type Entity = Record<string, unknown>

/** 칸(또는 패널 줄) 요소 아래에 편집 창을 띄울 요청을 만든다. */
export function makeEditRequest(store: EditStore, rows: Entity[], entity: Entity, keys: EditKey[], el: Element): EditRequest {
  const r = el.getBoundingClientRect()
  const values: Record<string, string> = {}
  const originals: Record<string, string> = {}
  for (const k of keys) {
    values[k] = store.value(entity, k)
    originals[k] = store.original(entity, k)
  }
  const bundleKey = keys.find((k) => EDIT_FIELDS[k].bundle)
  return {
    rect: { left: r.left, top: r.top, bottom: r.bottom, width: r.width },
    values,
    originals,
    ...editForm(keys, bundleKey ? editTargets(rows, entity, bundleKey).length - 1 : 0),
  }
}

/** 편집 창에서 적용한 값을 보관한다. 묶음 동기화 항목은 같은 묶음 주문에도 쓴다. */
export function applyEdit(store: EditStore, rows: Entity[], entity: Entity, values: Record<string, string>) {
  const address = store.value(entity, "to_addr1")
  for (const [k, v] of Object.entries(values) as [EditKey, string][]) {
    // 주소를 바꾸면 우편번호도 묶음 전체에 함께 맞춘다(이 주문의 우편번호가 그대로여도).
    const withAddress = k === "to_zipcd" && values.to_addr1 !== undefined && values.to_addr1 !== address
    if (v === store.value(entity, k) && !withAddress) continue
    store.set(editTargets(rows, entity, k), k, v)
  }
}

/** 고친 값이 있는 칸에 보일 글자. 주소 칸은 ERP처럼 [우편번호]주소 상세주소. */
export function editedText(store: EditStore, entity: Entity, colKey: string): string {
  if (colKey === "to_addr1") {
    const zip = store.value(entity, "to_zipcd")
    const a1 = store.value(entity, "to_addr1")
    const a2 = store.value(entity, "to_addr2")
    return `${zip ? `[${zip}]` : ""}${a1}${a2 ? ` ${a2}` : ""}`
  }
  return store.value(entity, colKey as EditKey)
}
