import { toneOf, type Tone } from "./template"

/** 플토의 읽기 전용 목록 표에서 읽은 내용. 줄이 없고 안내만 있으면 rows가 비어 있다. */
export interface NativeList {
  columns: { title: string; width?: string }[]
  rows: { text: string; tone: Tone }[][]
}

const shown = (el: Element) => !el.matches(".ng-hide,.hide,[hidden]")
const text = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim()

/** 구조가 예상과 다르면 null. 이때는 원본 표를 그대로 보인다. */
export function readNativeList(table: HTMLTableElement): NativeList | null {
  const head = table.tHead?.rows[0]
  if (!head || table.querySelector("input,select,textarea,button,a,[ng-click],[rowspan],table table")) return null
  const cols = [...table.querySelectorAll(":scope > colgroup > col")]
  const columns = [...head.cells].map((cell, i) => ({ title: text(cell), width: cols[i]?.getAttribute("width") ?? undefined }))
  const rows: NativeList["rows"] = []
  for (const body of table.tBodies) for (const row of body.rows) {
    if (!shown(row)) continue
    // 「내역이 없습니다」처럼 한 칸으로 합친 줄은 내용이 아니다.
    if (row.cells.length === 1 && row.cells[0].colSpan > 1) continue
    if (row.cells.length !== columns.length) return null
    rows.push([...row.cells].map(cell => ({
      text: text(cell),
      tone: toneOf([cell, ...cell.querySelectorAll("*")].flatMap(el => [...el.classList])),
    })))
  }
  return { columns, rows }
}
