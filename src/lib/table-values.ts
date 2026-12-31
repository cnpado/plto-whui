import type { ReactNode } from "react"
import type { Tone } from "./display"

/*
 * 공용 표. 화면은 열과 값만 넘기고, 칸의 모양은 종류(kind)가 정한다.
 * 새 모양이 필요하면 화면에서 꾸미지 말고 여기에 종류를 더한다(docs/design-tokens.md 「공용 표」).
 */
export type TableValue =
  | { kind: "text"; text: string; tone?: Tone }
  /** 수량·건수. 숫자가 아니면 받은 글자를 그대로 보인다. */
  | { kind: "number"; value: string | number }
  | { kind: "money"; value: string | number }
  | { kind: "date"; text: string }
  | { kind: "status"; text: string; tone: Tone }
  | { kind: "link"; text: string; onClick: () => void }
  | { kind: "actions"; actions: { label: string; onClick: () => void; disabled?: boolean; /** 고른 항목 */ pressed?: boolean }[] }
  | { kind: "image"; src: string; alt: string }
  | { kind: "check"; label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }
  | { kind: "input"; label: string; value: string; onChange: (value: string) => void; disabled?: boolean; invalid?: boolean }
  | { kind: "select"; label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean }
  /** 플토 셀 템플릿처럼 이미 공용 컴포넌트로 그린 내용. wrap은 버튼이 여럿일 때 자르지 않고 줄을 바꾼다. */
  | { kind: "node"; node: ReactNode; wrap?: boolean }
  /** 이미지와 이름, 배지와 이름, 버튼 여럿처럼 한 칸에 나란히 놓는 내용 */
  | { kind: "group"; items: TableValue[] }

export interface TableColumn {
  key: string
  title: string
  /** 제목에 마우스를 올리면 보이는 도움말 */
  hint?: string
  /** px 또는 원본의 비율("8%") */
  width?: number | string
  align?: "left" | "center" | "right"
  sort?: "asc" | "desc" | null
  onSort?: () => void
}

export interface TableRecord {
  key: string
  cells: TableValue[]
  selected?: boolean
  onSelect?: () => void
}
