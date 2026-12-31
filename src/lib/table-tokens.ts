import { pixels } from "@/styles/theme"

/** shadcn 표·가상 행과 원본 표의 공통 치수. 값은 app.css에서 한 번만 정한다. */
export const TABLE = {
  headHeight: pixels("table-head-height"), rowHeight: pixels("table-row-height"), groupGap: pixels("table-group-gap"),
  cellX: pixels("table-cell-x"), cellY: pixels("table-cell-y"), formX: pixels("table-form-x"), formY: pixels("table-form-y"),
} as const
