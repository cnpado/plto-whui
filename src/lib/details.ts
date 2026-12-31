import type { CellValue } from "./cell"
import type { StatusValue, Tone } from "./display"

export type SummaryEdit = {
  label: string
  blocked: string | null
  change?: { original: string; value: string }
  open: (anchor: Element) => void
}

export type SummaryField = {
  label?: string
  value: CellValue
  strong?: boolean
  copy?: string
  edit?: SummaryEdit
  emphasis?: boolean
  prefix?: { text: string; tone: NonNullable<Tone> }
  action?: { icon: "truck"; label: string; run: (event: Event) => void }
}

export type SummaryBlock = {
  image?: string
  caption?: string
  status?: StatusValue
  title?: SummaryField
  fields: SummaryField[]
}

export type LookupSource = {
  label: string
  number: string
  heading: SummaryField[]
  range?: { initial: string; extended: string; more: string }
  loading: string
  empty: string
  partial: string
  load: (extended: boolean) => Promise<{ read: () => SummaryBlock[]; partial: boolean }>
  external?: { label: string; run: (event: Event) => void }
  navigate: { label: string; run: () => void }
}
