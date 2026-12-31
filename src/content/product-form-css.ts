/*
 * 구역으로 묶은 상품 수정 창(bridge/product-form.ts)의 배치.
 * 입력칸, 버튼, 옵션 표의 모양은 overlays.ts의 상세 창 규칙을 그대로 쓰고, 여기서는 표 모양 양식을 이름과 입력칸 두 칸으로 푼다.
 */
import { dialog, nativeColors as C } from "@/styles/theme"

export function productFormCss(sh: string, font: string): string {
  // 상세 창 규칙이 #id가 든 :is()를 써서 우선순위를 그보다 올린다.
  const p = `${sh} :is(.modal, [data-whui-page]) .modal-content[data-whui-product]:not(#whui-none):not(#whui-none)`
  const modal = `${sh} .modal > .modal-dialog:has([data-whui-product])`
  const body = `${p} > .modal-body`
  const form = `${body} .prodform_add`
  const section = `${form} > section`
  const rows = `${section} > table[data-whui-rows]`
  const row = `${rows} > tbody > tr`
  const group = `${row} > td .input-group:not(.table-gmp *, .ng-hide)`
  const shop = `${form} > section[data-whui-section=shop] :is(.box-content, .box-content > div) > .table-p`
  const cell = (kind: string) => `${rows} > tbody > tr > td[data-whui-cell=${kind}]`
  const on = ":not(.ng-hide)"
  const half = `${rows} > tbody > tr[data-whui-span=half] > td`
  return `
${modal} { width: min(${dialog.editor}, calc(100% - 32px)) !important; max-width: none !important; margin-block: 24px !important; }
/* 창의 높이를 화면에 맞춰 고정하고 본문만 스크롤한다. */
${p} { display: flex; flex-direction: column; height: calc(100vh - 48px); }
${p} > :is(.modal-header, .modal-footer) { flex: none; }
${body} {
  display: grid; grid-template-columns: 184px minmax(0, 1fr); align-content: start; column-gap: 20px;
  flex: 1; height: auto !important; min-height: 0 !important; max-height: none !important; padding: 0 24px 0 12px !important;
  overflow-x: hidden !important; overflow-y: auto !important; scroll-padding-block: 16px;
  background: linear-gradient(${C.panel}, ${C.panel}) 0 0 / 204px 100% no-repeat; /* 구역 목록은 돕는 묶음이라 회색 면에 둔다. */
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
${section} > .whui-note > summary:focus-visible { outline: 2px solid ${C.ring}; outline-offset: 2px; }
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
${group} { display: flex !important; align-items: center; }
${group}::before, ${group}::after { display: none; }
${group} > .form-control { flex: 1; width: auto; min-width: 0; }
${group} > :is(.input-group-addon, .input-group-btn, .help-inline) { flex: none; display: flex; align-items: center; width: auto; }
${row} > td > .row { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px; margin: 0 !important; }
${row} > td > .row::before, ${row} > td > .row::after { display: none; }
${row} > td > .row > [class*=col-] { float: none; min-width: 160px; padding: 0 !important; }
${row} > td > .row > :is(.col-xs-9, div:first-child:not([class*=col-], .fl-r)) { flex: 1; }
${row} > td > .row > .col-xs-2.no-padding { min-width: 280px; }
${row} > td[name=keyword-td] > div:first-child { gap: 8px; }
/* 한 줄의 칸은 모두 32px 높이에 8px 간격으로 둔다. 원본의 여백 클래스와 인라인 여백은 5·7·10px가 섞여 있다. */
${group} > .form-control, ${row} > td .form-control { margin-inline: 0 !important; }
${group}:has(> .form-control + .form-control) { gap: 8px; }
${row} > td .help-inline { margin: 0 !important; padding: 0 0 0 8px !important; white-space: nowrap; }
${row} > td .help-inline > * { padding: 0 !important; }
${row} > td .help-block { margin: 4px 0 0 !important; white-space: normal !important; }
${row} > td span.help-block { margin: 0 0 0 8px !important; }
${row} > td .input-group > .col-xs-auto { padding: 0 !important; }
${row} > td > .help-block:has(> button) { margin: 8px 0 0 !important; }
${row} > td > .row > .fl-r > span { margin-left: 0 !important; }
${row} > td > [style*="gap"] > span:not([class]) { flex: none; text-align: center; }
/* 입력칸 위에 적힌 짧은 이름. 왼쪽 항목 이름과 높이를 맞춘다. */
${row} > td > label:first-child:not(.radio-inline, .checkbox-inline) { margin: 0 0 4px !important; padding: 0 !important; font: 400 13px/32px ${font}; }
/* 옵션 종류와 오른쪽 버튼 */
${row}[data-whui-span=wide] > td .radio-list { display: flex; align-items: center; min-height: 32px; margin-bottom: 8px; }
${row}[data-whui-span=wide] > td .radio-list > .fl-r { margin-left: auto; }
${row}[data-whui-span=wide] > td .radio-list > .fl-r > span { margin-bottom: 0 !important; vertical-align: top !important; }
${row}[data-whui-span=wide] > td > .pt-5 { padding-top: 0 !important; }
${row}[data-whui-span=wide] > td > div[style*="height: 30px"]:first-child { height: 32px !important; margin: 0 0 0 8px !important; /* grid4-ok: 원본 인라인 스타일을 찾는 선택자 */ }
/* 비어 있는 칸은 폭을 차지하지 않게 한다. */
${row} > td > .row > [class*=col-]:not(:has(*)) { display: none; }
${row} > td > .border-top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 8px 0 0 !important; padding: 0 !important; border: 0 !important; }
${row} > td > .border-top > .input-group { gap: 8px; }
${row} > td > .border-top > .input-group > span { margin: 0 !important; }
${row} > td :is(.validation-error-label, .validation-error-label2, .validation-error-label-fix) { color: ${C.dangerFg} !important; font: 400 12px/16px ${font} !important; }

/* 공통 열. 전체 폭 줄도 두 칸짜리 줄과 같은 자리에서 시작하고 끝난다.
   1·2 = 왼쪽 입력칸의 반씩, 3 = 사이 여백, 4 = 오른쪽 이름 자리, 5 = 여백 없음, 6·7 = 오른쪽 입력칸의 반씩 */
${rows} > tbody > tr > td[data-whui-cell] {
  display: grid; align-items: center; column-gap: 8px;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 16px 144px 0 minmax(0, 1fr) minmax(0, 1fr);
}
${rows} > tbody > tr > td[data-whui-cell] > * { grid-column: 1 / -1; }
${cell("short")} > div { grid-column: 1 / 3; width: 100% !important; float: none; }
${cell("long")} > * { grid-column: 1 / 5; }
/* 상품명: 입력칸 · 버튼 둘. 글자 수는 입력칸 안 오른쪽 끝에 겹친다. */
${cell("name")} > .row${on}, ${cell("name")} > .row > div${on}:not(.fl-r), ${cell("name")} > .input-group${on}, ${cell("name")} > .row > div > .input-group${on} { display: contents !important; }
${cell("name")} .form-control { grid-area: 1 / 1 / 2 / 5; width: 100% !important; padding-right: 96px !important; }
${cell("name")} .input-group-btn { grid-area: 1 / 6; padding: 0 !important; }
${cell("name")} .input-group-btn:has(> .help-inline) { grid-area: 1 / 1 / 2 / 5; justify-self: end; position: relative; z-index: 3; padding-right: 12px !important; pointer-events: none; }
${cell("name")} > .row > .fl-r { grid-area: 1 / 7; }
${cell("name")} :is(.validation-error-label, .validation-error-label2, .validation-error-label-fix), ${cell("name")} > .text-right { grid-column: 1 / -1; }
${cell("keyword")} > div:first-child${on} { display: contents !important; }
${cell("keyword")} > div:first-child > * { grid-column: 6 / -1; }
${cell("keyword")} > div:first-child > :first-child { grid-column: 1 / 5; }
${cell("keyword")} { align-items: start; }
${cell("keyword")} .bootstrap-tagsinput { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; min-height: 32px; padding: 3px !important; /* grid4-ok: 테두리 1px과 합쳐 4px */ }
${cell("keyword")} .bootstrap-tagsinput > .tag { margin: 0 !important; }
${cell("keyword")} .bootstrap-tagsinput > input { flex: 1 1 264px; width: auto !important; min-width: 0; margin: 0 !important; }
/* 고르는 칸이 이어지는 줄(원산지, 배송비 종류, 해외배송여부) */
${cell("fields")} > .row${on}, ${cell("fields")} > .input-group${on} { display: contents !important; }
${cell("fields")} > :is(.row, .input-group) > [class*=col-] { grid-column: 1 / -1; float: none; width: auto; min-width: 0; margin: 0 !important; padding: 0 !important; }
${cell("fields")} > :is(.row, .input-group) > [class*=col-]:nth-child(1 of ${on}) { grid-column: 1; }
${cell("fields")} > :is(.row, .input-group) > [class*=col-]:nth-child(2 of ${on}) { grid-column: 2; }
${cell("fields")} > :is(.row, .input-group) > [class*=col-]:nth-child(3 of ${on}) { grid-column: 4; }
${cell("fields")} > .row > [class*=col-]:has(> .checkbox) { grid-column: 6 !important; }
${cell("fields")} > .help-block:has(> button) { grid-area: 1 / 7; margin: 0 !important; }
${cell("fields")} > .row > [class*=col-]:has(> .input-group > .col-xs-auto) { grid-column: 2 / 5 !important; }
${cell("fields")} > .row > [class*=col-] > .input-group:has(> .col-xs-auto) { display: grid !important; grid-template-columns: minmax(0, 1fr) auto 176px; }
${cell("fields")} > .row > [class*=col-] > .input-group > .col-xs-auto { padding-left: 24px !important; }
/* 박스 사이즈: 왼쪽 입력칸 폭 안에 세 칸을 나눈다. 50% - 96px가 그 폭이다. */
${cell("box")} > div${on} { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr) 8px) minmax(0, 1fr) calc(50% + 88px); gap: 8px; }
${cell("box")} > div > .input-group { width: auto !important; }
${cell("box")} > div > .input-group > .form-control { padding-inline: 12px 4px !important; }
${cell("box")} > div > .input-group > .input-group-addon { padding: 0 8px 0 0 !important; }
${cell("box")} > div > .help-block { margin-left: 24px !important; }
${cell("action")} { row-gap: 4px; }
${cell("action")} > label:first-child { margin: 0 !important; }
${cell("action")} > .input-group${on} { display: contents !important; }
${cell("action")} > .input-group > .form-control { grid-column: 1 / 3; width: 100% !important; }
${cell("action")} > .input-group > .input-group-btn { grid-column: 4 / -1; padding: 0 !important; }
${cell("model")} > .whui-label { grid-area: 1 / 4; color: ${C.text}; font: 500 13px/20px ${font}; }
${cell("model")} > div:nth-of-type(1)${on}, ${cell("model")} > div:nth-of-type(1) > .input-group${on} { display: contents !important; }
${cell("model")} > div:nth-of-type(1) > .input-group > .form-control { grid-row: 1; width: 100% !important; }
${cell("model")} > div:nth-of-type(1) > .input-group > .form-control:nth-of-type(1) { grid-column: 1 / 3; }
${cell("model")} > div:nth-of-type(1) > .input-group > .form-control:nth-of-type(2) { grid-column: 6; }
${cell("model")} > div:nth-of-type(1) > .input-group > .form-control:nth-of-type(3) { grid-column: 7; }
/* 대표 SKU상품: 다른 줄처럼 이름과 입력칸으로 둔다. */
${row}[data-whui-span=wide] > td [data-whui-pick] { display: grid; grid-template-columns: 144px minmax(0, 1fr); column-gap: 16px; align-items: center; padding: 0 !important; border: 0 !important; }
${row}[data-whui-span=wide] > td [data-whui-pick]::before, ${row}[data-whui-span=wide] > td [data-whui-pick]::after { display: none; }
${row}[data-whui-span=wide] > td [data-whui-pick] > [class*=col-] { float: none; width: auto; padding: 0 !important; color: ${C.text}; font: 500 13px/20px ${font}; }

/* 나란히 둔 항목은 원본의 폭 지정을 풀어 칸을 채운다. */
${half} > div, ${half} > gtin-checker, ${half} > div > .input-group { width: 100% !important; max-width: none !important; float: none !important; }
${half} > div { padding: 0 !important; }
${half} > .no-padding:has(> .text-muted) { display: flex; align-items: center; gap: 8px; }
${half} > .no-padding[style*="flex"], ${half} .form-valid-check-input-group { gap: 8px; }
${half} > .no-padding[style*="flex"] > * { flex: 1 1 0; min-width: 0; }
${half} .form-valid-check-input-group > .form-valid-check-input-box { flex: 1; min-width: 0; }
${half} :is(.half-width, .third-width) { width: 100% !important; }
${half} > .row > [class*=col-] { flex: 1; }

/* 이미지: 빈 자리의 그림은 작고 옅게 둔다. */
${section} .subimgbox-p.is-empty img { transform: scale(.5); opacity: .5; }
${section} .subimgbox > span, ${section} .subimgbox > span > span { display: block; padding: 0 !important; color: ${C.text}; font: 400 12px/16px ${font} !important; }

/* 쇼핑몰 설정 표: 제목과 값의 시작점을 맞추고 가운데 높이에 둔다. */
${shop} > tbody > tr > :is(th, td) { padding: 8px 16px !important; text-align: left !important; vertical-align: middle !important; }
${shop} > tbody > tr > td > .input-group, ${shop} ol-template-search > .row > .col-xs-12 > .input-group { display: flex; width: 100% !important; margin-inline: 0 !important; }
${shop} :is(td, .col-xs-12) > .input-group > .form-control { flex: 1; width: auto; min-width: 0; }
${shop} :is(td, .col-xs-12) > .input-group > :is(.input-group-addon, .input-group-btn) { flex: none; display: flex; align-items: center; width: auto; }
${shop} ol-template-search > .row > .col-xs-12 { float: none; padding-inline: 0 !important; }

/* 상세설명 도구 줄. 이미지 드로어에 템플릿 칸이 있으면 같은 일을 하는 플토의 템플릿 이름, 해제, 버튼을 숨긴다. */
${p} [data-whui-template] [data-whui-tools] [ng-click*="addcontent"][ng-click*="상세설명"] { display: none !important; }
${section} > table[data-whui-tools] { display: block; margin: 0 0 12px !important; border: 0 !important; }
${section} > table[data-whui-tools] > tbody { display: block; }
${section} > table[data-whui-tools] > tbody > tr { display: block; }
${section} > table[data-whui-tools] > tbody > tr > th { display: flex; justify-content: flex-end; padding: 0 !important; border: 0 !important; background: transparent !important; }
`
}
