/*
 * 구역으로 묶은 상품 수정 창(bridge/product-form.ts)의 배치.
 * 입력칸, 버튼, 옵션 표의 모양은 overlays.ts의 상세 창 규칙을 그대로 쓰고, 여기서는 표 모양 양식을 이름과 입력칸 두 칸으로 푼다.
 */
import { nativeColors as C } from "./overlays"

export function productFormCss(sh: string, font: string): string {
  // 상세 창 규칙이 #id가 든 :is()를 써서 우선순위를 그보다 올린다.
  const p = `${sh} .modal .modal-content[data-whui-product]:not(#whui-none):not(#whui-none)`
  const dialog = `${sh} .modal > .modal-dialog:has([data-whui-product])`
  const body = `${p} > .modal-body`
  const form = `${body} .prodform_add`
  const section = `${form} > section`
  const rows = `${section} > table[data-whui-rows]`
  const row = `${rows} > tbody > tr`
  const half = `${rows} > tbody > tr[data-whui-span=half] > td`
  return `
${dialog} { width: min(1440px, calc(100% - 32px)) !important; max-width: none !important; margin-block: 24px !important; }
/* 창의 높이를 화면에 맞춰 고정하고 본문만 스크롤한다. */
${p} { display: flex; flex-direction: column; height: calc(100vh - 48px); }
${p} > :is(.modal-header, .modal-footer) { flex: none; }
${body} {
  display: grid; grid-template-columns: 184px minmax(0, 1fr); align-content: start; column-gap: 20px;
  flex: 1; height: auto !important; min-height: 0 !important; max-height: none !important; padding: 0 24px 0 12px !important;
  overflow-x: hidden !important; overflow-y: auto !important; scroll-padding-block: 16px;
  background: linear-gradient(${C.border}, ${C.border}) 204px 0 / 1px 100% no-repeat; /* grid4-ok: 구분선 두께 */
}
${body} > * { grid-column: 2; min-width: 0; }
${body} > [data-whui-product-nav] { grid-column: 1; grid-row: 1 / span 9; position: sticky; top: 0; align-self: start; max-height: calc(100vh - 176px); padding-block: 16px; overflow-y: auto; }
${body} > .catalog-info-box { margin: 16px 0 0 !important; }
${body} > .box-content-tabon { margin: 0 !important; padding: 0 0 0 12px !important; height: auto !important; max-height: none !important; border: 0 !important; border-radius: 0 !important; }
${body} > [data-whui-product-activity] { padding: 16px 0 16px 12px; }
${form}:not(:has(> section)) { padding: 16px 0; }
${body} .detail-mode-edit { width: auto; padding: 0 !important; }

/* 구역 */
${section} { padding: 20px 0 24px; border-top: 1px solid ${C.border}; }
${form}:nth-child(1 of .prodform_add:not(.ng-hide)) > section:first-child { border-top: 0; }
${section} > h2 { margin: 0 0 16px; color: ${C.fg}; font: 600 16px/24px ${font}; letter-spacing: -0.02em; }
${section} > .whui-note { margin: 0 0 16px; color: ${C.text}; font: 400 13px/20px ${font}; }
${section} > .whui-note > summary { display: list-item; list-style: inside disclosure-closed; width: fit-content; border-radius: 4px; color: ${C.muted}; cursor: pointer; }
${section} > .whui-note[open] > summary { list-style-type: disclosure-open; }
${section} > .whui-note > summary:hover { color: ${C.fg}; }
${section} > .whui-note > summary:focus-visible { outline: 2px solid ${C.info}; outline-offset: 2px; }
${section} .alert-info { margin: 0 0 16px !important; padding: 0 !important; border: 0 !important; background: transparent !important; color: ${C.muted} !important; font: 400 13px/20px ${font}; }
${section} > .whui-note > .alert-info { margin: 8px 0 0 !important; padding: 12px 16px !important; border-radius: 8px; background: ${C.field} !important; color: ${C.text} !important; }
${section} .alert-info :is(b, font) { color: ${C.dangerFg} !important; font-weight: 500; }

/* 이름과 입력칸 */
${rows} { display: block; margin: 0 !important; border: 0 !important; border-radius: 0; }
${rows} > colgroup { display: none; }
${rows} > tbody { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 32px; }
${row} { display: grid; grid-column: 1 / -1; grid-template-columns: 144px minmax(0, 1fr); column-gap: 16px; align-items: start; }
${row}[data-whui-span=half] { grid-column: auto; }
${row}[data-whui-span=pair] { grid-template-columns: 144px minmax(0, 1fr) 160px minmax(0, 1fr); }
${row}[data-whui-span=pair] > th:nth-of-type(2) { padding-left: 16px !important; }
${row}[data-whui-span=wide] { grid-template-columns: minmax(0, 1fr); row-gap: 4px; }
${row}[data-whui-span=wide] + [data-whui-span=wide] { margin-top: 12px; }
${row}.ng-hide { display: none !important; }
${row} > :is(th, td) { width: auto !important; min-width: 0; padding: 0 !important; border: 0 !important; border-radius: 0 !important; background: transparent !important; box-shadow: none !important; }
${row} > th { display: flex; flex-wrap: wrap; align-items: center; column-gap: 4px; min-height: 32px; color: ${C.text}; font: 500 13px/20px ${font} !important; }
${row} > th > :is(br, div:empty) { display: none; }
${row} > th > :is(span, i) { order: 1; } /* 필수 표시를 이름 바로 뒤에 둔다. */
${row} > th::after { margin-left: 0 !important; }
${row} > td { min-height: 32px; color: ${C.fg}; line-height: 20px; }
${row}:not([data-whui-span]) > td { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
${row}:not([data-whui-span]) > td > div { flex-basis: 100%; }
/* 원본의 표 배치와 비율 폭을 가로 배치로 바꾼다. */
${row} > td .input-group:not(.table-gmp *) { display: flex !important; align-items: center; }
${row} > td .input-group:not(.table-gmp *)::before, ${row} > td .input-group:not(.table-gmp *)::after { display: none; }
${row} > td .input-group:not(.table-gmp *) > .form-control { flex: 1; width: auto; min-width: 0; }
${row} > td .input-group:not(.table-gmp *) > :is(.input-group-addon, .input-group-btn, .help-inline) { flex: none; display: flex; align-items: center; width: auto; }
${row} > td > .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 !important; }
${row} > td > .row::before, ${row} > td > .row::after { display: none; }
${row} > td > .row > [class*=col-] { float: none; min-width: 160px; padding: 0 !important; }
${row} > td > .row > :is(.col-xs-9, div:first-child:not([class*=col-], .fl-r)) { flex: 1; }
${row} > td > .row > .col-xs-2.no-padding { min-width: 280px; }
${row} > td[name=keyword-td] > div:first-child { gap: 8px; }
${row} > td .help-block { white-space: normal !important; }
${row} > td > .border-top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
${row} > td :is(.validation-error-label, .validation-error-label2, .validation-error-label-fix) { color: ${C.dangerFg} !important; font: 400 12px/16px ${font} !important; }

/* 나란히 둔 항목은 원본의 폭 지정을 풀어 칸을 채운다. */
${half} > div, ${half} > gtin-checker, ${half} > div > .input-group { width: 100% !important; max-width: none !important; float: none !important; }
${half} .half-width { width: 100% !important; }
${half} > .row > [class*=col-] { flex: 1; }

/* 이미지: 빈 자리의 그림은 작고 옅게 둔다. */
${section} .subimgbox-p.is-empty img { transform: scale(.5); opacity: .5; }

/* 상세설명 도구 줄 */
${section} > table[data-whui-tools] { display: block; margin: 0 0 12px !important; border: 0 !important; }
${section} > table[data-whui-tools] > tbody { display: block; }
${section} > table[data-whui-tools] > tbody > tr { display: block; }
${section} > table[data-whui-tools] > tbody > tr > th { display: flex; justify-content: flex-end; padding: 0 !important; border: 0 !important; background: transparent !important; }
`
}
