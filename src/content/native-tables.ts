import { TABLE as T } from "@/lib/table-tokens"
import { nativeColors as C, fontOf, fontSize, fonts } from "@/styles/theme"

/*
 * 플토 원본 표를 공용 표 모양 하나로 맞춘다(docs/design-tokens.md 「플토 원본 표」).
 * 플토는 같은 역할의 표에 화면마다 다른 클래스를 쓰므로, 이름 대신 제목칸(th)의 놓임새로 역할을 가린다.
 * 내용과 입력칸, 정렬, 선택은 원본 그대로다. 모양만 바꾸므로 값이나 저장에 영향을 주지 않는다.
 */
export type TableRole = "form" | "list"

/** 줄마다 제목칸 수와 내용칸 수. 이름과 값이 나란하면 양식, 제목 줄이 따로 있으면 목록이다. */
export function tableRole(rows: { heads: number; cells: number }[]): TableRole | undefined {
  const side = rows.filter(row => row.heads && row.cells).length
  const head = rows.filter(row => row.heads && !row.cells).length
  return side > head ? "form" : head ? "list" : undefined
}

const SCOPE = ".modal:not(.notice-modal-window), [ui-view^='main.']"
/** 인쇄물, 달력, 편집기와 공지 본문처럼 제 모양이 필요한 표. 상품 수정 창은 detailModalCss가 따로 맞춘다. */
const SKIP = ".table-lg, .table-paybill, .table-paybill-total, .chat-md-table, .ui-grid *, .ui-datepicker *, .daterangepicker *, " +
  ".datepicker *, .datepicker, .note-editor *, .cke *, .handsontable *, [contenteditable=true] *, [ng-bind-html] *, .modal .prodform_add *, [data-whui-rebuilt] .prodform_add *"

export function syncNativeTables() {
  for (const table of document.querySelectorAll<HTMLTableElement>("table:not([data-whui-table])")) {
    if (!table.rows.length || !table.closest(SCOPE)) continue
    const role = table.matches(SKIP) ? undefined : tableRole(Array.from(table.rows, row => {
      const heads = [...row.cells].filter(cell => cell.tagName === "TH").length
      return { heads, cells: row.cells.length - heads }
    }))
    // 역할이 없는 표(배치용)는 줄이 늦게 들어올 수 있어 표시하지 않고 다음에 다시 본다.
    if (role) table.setAttribute("data-whui-table", role)
  }
}

export function nativeTableCss(sh: string, font: string): string {
  // 공용 표(ui/DataTable)에 이어진 표는 화면 밖에 있으므로 여기 규칙이 닿아도 보이지 않는다.
  // 플토의 표 규칙에는 !important와 긴 선택자가 섞여 있어 우선순위를 올린다. 칸에 직접 적은 !important는 그대로 이긴다.
  const table = (role = "") => `${sh} table[data-whui-table${role && `="${role}"`}]:not(#whui-none)`
  const all = table()
  const form = table("form")
  const list = table("list")
  const rows = "> :is(thead,tbody,tfoot) > tr"
  const top = (t: string) => `${t} > :is(thead,tbody:first-child,colgroup + tbody) > tr:nth-child(1 of :not(.ng-hide,.hide))`
  const grid = `${sh} .modal:not(#whui-none) .ui-grid`
  return `@media screen {
${all} {
  border-collapse: separate !important; border-spacing: 0 !important; border: 1px solid ${C.border} !important; border-radius: 12px;
  background: ${C.background} !important; font-family: ${font};
}
${all} ${rows} > :is(th,td) {
  border-width: 1px 0 0 !important; border-style: solid !important; border-color: ${C.tableLine} !important;
  font-family: ${font}; font-size: ${fontSize.table} !important; line-height: 20px !important;
}
${top(all)} > :is(th,td) { border-top-width: 0 !important; }
${all} ${rows} > th { color: ${C.text} !important; font-weight: 600 !important; }
/* 양식 표: 이름과 값이 나란한 줄. 이름 칸은 면과 세로선 없이 글자색으로만 가른다. */
${form} ${rows} > :is(th,td) { height: auto !important; padding: ${T.formY}px ${T.formX}px !important; background: transparent; overflow-wrap: anywhere; }
${form} ${rows} > th { background: transparent !important; }
/* 목록 표: 제목 줄 36px, 본문 줄 36px 이상. 상태를 나타내는 줄 색은 원본을 따른다. */
${list} { border-width: 0 !important; }
${list} ${rows} > :is(th,td) { padding: ${T.cellY}px ${T.cellX}px !important; vertical-align: middle !important; }
${list} ${rows} > td { height: ${T.rowHeight}px; }
${list} ${rows} > th { background: ${C.field} !important; color: ${C.muted} !important; font-weight: 500 !important; font-size: ${fontSize.label} !important; line-height: 16px !important; }
${list} > thead > tr > th, ${top(list)} > th { height: ${T.headHeight}px; }
${top(list)} > th:first-child { border-radius: 8px 0 0 8px; }
${top(list)} > th:last-child { border-radius: 0 8px 8px 0; }
${list}.table-striped > tbody > tr:not([class*="selected"]) { background: transparent !important; }
${list} > tbody > tr:not([class*="selected"],[class*="duplicate"]):hover { background: ${C.field} !important; }
/* 제목과 본문이 두 표로 나뉜 DataTables는 하나로 잇는다. 본문 쪽 제목 줄은 폭을 재는 용도로 숨어 있다. */
${sh} .dataTables_scrollHead table[data-whui-table]:not(#whui-none) { border-radius: 12px 12px 0 0; }
${sh} .dataTables_scrollBody table[data-whui-table]:not(#whui-none) { border-top: 0 !important; border-radius: 0 0 12px 12px; }
${sh} .dataTables_scrollBody table[data-whui-table]:not(#whui-none) > thead > tr > th { height: 0 !important; padding-block: 0 !important; border: 0 !important; }
/* 작업 창 안의 그리드(pa-ui-grid). 줄 높이와 열 폭은 원본이 계산하므로 색과 선, 글자만 맞춘다. */
${grid} .ui-grid-header { border-bottom-color: transparent !important; }
${grid} :is(.ui-grid-top-panel,.ui-grid-header-cell) { background: ${C.field} !important; }
${grid} .ui-grid-header-cell { border-right-color: transparent !important; color: ${C.muted} !important; }
${grid} .ui-grid-header-cell .ui-grid-cell-contents { color: ${C.muted} !important; font: 500 ${fontOf("label", "20px")} !important; }
${grid} .ui-grid-pinned-container-left .ui-grid-top-panel,
${grid} .ui-grid-contents-wrapper:not(:has(.ui-grid-pinned-container-left)) .ui-grid-render-container-body .ui-grid-top-panel { border-top-left-radius: 8px; }
${grid} .ui-grid-render-container-body .ui-grid-top-panel { border-top-right-radius: 8px; }
${grid} .ui-grid-row .ui-grid-cell { border-right-color: transparent !important; border-bottom-color: ${C.tableLine} !important; font-family: ${font}; font-size: ${fontSize.table}; }
${grid} .ui-grid-vertical-bar { background: transparent !important; }
${grid} .ui-grid-row.ui-grid-row-selected .ui-grid-cell { background: ${C.rowSelected} !important; }
${grid} .ui-grid-empty-data, ${grid} .ui-grid-empty-data * { color: ${C.muted} !important; font: ${fonts.body} !important; }
}
`
}
