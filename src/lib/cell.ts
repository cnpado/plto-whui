import type { Tone } from "./display"

/** 표와 상세의 줄 안에서 쓰는 표시값. 실행과 지연 조회는 연결이 제공한다. */
export type CellHint = {
  key: string
  label: string
  tone: NonNullable<Tone>
  title: string
  text: string
  load: () => Promise<{ label: string; present: boolean }[]>
  open?: (event: Event) => void
}

export type CellValue = string | null | CellValue[] | (
  { title?: string } & (
    | { kind: "plain" | "subtle" | "note" | "time" | "medium"; text: string }
    | { kind: "phone"; text: string; fallback?: boolean }
    | { kind: "chip"; text: string }
    | { kind: "logo"; src: string }
    | { kind: "dot"; tone: Tone; compact?: boolean }
    | { kind: "status" | "wrap"; children: CellValue; tone: Tone }
    | { kind: "button" | "link" | "open"; children: CellValue; tone: Tone; disabled: boolean; run: (event: Event) => void }
    | { kind: "details"; items: CellHint[] }
  )
)
