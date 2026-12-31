export interface AddressRow {
  postalCode: string
  street: string
  lot: string
}

export interface AddressPage {
  rows: AddressRow[]
  total: number
  pages: number
}

export interface AddressSource {
  search(keyword: string, page: number): Promise<AddressPage>
  pick(row: AddressRow): void
  close(): void
}

export interface EditField {
  id: string
  label: string
  required?: boolean
  validate: (value: string) => string | null
  lookup?: string
  previousLabel?: string
  focusAfterPick?: boolean
}

export interface EditRequest {
  fields: EditField[]
  rect: { left: number; top: number; bottom: number; width: number }
  values: Record<string, string>
  originals: Record<string, string>
  scope?: string
  pick: (row: AddressRow) => Record<string, string>
}

export type CellDraft = {
  original: string
  value: string
  validate: (value: string) => string | null
  commit: (value: string) => void
}

export type EditCell = {
  change?: { original: string; value: string }
} & (
  | { kind: "none" }
  | { kind: "blocked"; reason: string }
  | { kind: "inline"; value: string; validate: CellDraft["validate"] }
  | { kind: "popover"; request: (anchor: Element) => EditRequest }
)
