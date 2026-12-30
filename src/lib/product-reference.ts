/** 상품을 등록할 때 옆에 두고 보는 참고 상품. 플토를 읽고 쓰는 일은 bridge/product-reference.ts가 한다. */

export type ReferenceItem = {
  /** 쇼핑몰 상품 번호(ol_shop_no) */
  id: string
  /** 마스터상품 번호 */
  product: number
  name: string
  shop: string
  code: string
  image: string
  shopCode: string
  account: string
}
export type ReferenceField = {
  id: string
  label: string
  /** 항목이 있는 등록 단계(플토 탭 번호) */
  tab: number
  value: string
  /** 상품마다 달라야 하거나 한 번에 넣을 수 없어 보여 주기만 하는 항목 */
  fixed?: boolean
}
export type Reference = ReferenceItem & {
  brand: string
  fields: ReferenceField[]
  /** 형식을 비교할 상품명. 지금은 같은 브랜드의 상품이고, 나중에 추천으로 바꿔 끼울 수 있다. */
  names: string[]
  images: string[]
  detail: string
}
/** 등록 양식에 지금 적힌 값. 비었거나 처음 값 그대로면 빈 글자이고, 고른 쇼핑몰에 따라 양식에 없는 항목은 빠진다. */
export type ReferenceView = Record<string, string>
export type ReferenceSource = {
  subscribe(listener: () => void): () => void
  view(): ReferenceView
  recent(): ReferenceItem[]
  /** 낱말이 비면 최근에 등록한 상품 */
  search(word: string): Promise<ReferenceItem[]>
  load(item: ReferenceItem): Promise<Reference>
  /** 양식에 넣는다. 되돌릴 수 있으면 되돌리는 함수를 준다. 사용자가 그만두면 null. */
  fill(reference: Reference, ids: string[]): Promise<{ undo?: () => void } | null>
  rename(name: string): { undo: () => void }
  /** 넣은 값이 양식에 남아 있는지. 저장하지 않고 닫을 때 묻는 데 쓴다. */
  filled(): boolean
  /** 상품 목록에서 「참고해서 등록」으로 고른 상품을 받는다. */
  onRequest(listener: (item: ReferenceItem) => void): () => void
  /** 항목의 입력칸 */
  control(id: string): HTMLElement | null
}
export const NAME = "name"

export type ReferenceSplit = { blank: ReferenceField[]; done: ReferenceField[]; fixed: ReferenceField[] }
/** 지금 단계에서 보일 항목을 비어 있는 것, 채운 것, 직접 적을 것으로 나눈다. */
export function splitFields(fields: readonly ReferenceField[], tab: number, values: ReferenceView): ReferenceSplit {
  const out: ReferenceSplit = { blank: [], done: [], fixed: [] }
  for (const field of fields) {
    if (field.tab !== tab || values[field.id] === undefined) continue
    out[field.fixed ? "fixed" : values[field.id] ? "done" : "blank"].push(field)
  }
  return out
}

const RECENT = 5
export function addRecent(list: readonly ReferenceItem[], item: ReferenceItem): ReferenceItem[] {
  return [item, ...list.filter((v) => v.id !== item.id)].slice(0, RECENT)
}
