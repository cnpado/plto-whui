/*
 * 상품 등록 화면, SKU상품 등록·상세 창, 쇼핑몰 상품(일반·단일) 추가 창(bridge/product-add.ts)의 배치.
 * 구역 목록과 이름·입력칸 두 칸 배치는 상품 수정 창(product-form-css.ts)과 같고, 여기에는 그 양식에만 있는 항목을 둔다.
 */
import { dialog, nativeColors as C } from "@/styles/theme"

export function productAddCss(sh: string, font: string): string {
  const up = ":not(#whui-none):not(#whui-none)"
  const frame = (kind = "") => `${sh} [data-whui-rebuilt] > .modal-content[data-whui-product${kind && `=${kind}`}]${up}`
  const page = `${sh} [data-whui-page] > .modal-content[data-whui-product]${up}`
  const add = `${sh} [data-whui-page] > .modal-content[data-whui-product=register]${up}`
  const section = `${frame()} .prodform_add > section`
  const row = `${section} > table[data-whui-rows] > tbody > tr`
  const register = `${frame("register")} .prodform_add > section`
  const category = `${register}[data-whui-section=category]`
  const pick = `${category} > table[data-whui-rows] > tbody > tr > td > .row`
  const shops = `${category} [data-whui-shops]`
  const sku = `${frame("sku")} .prodform_add > section`
  const cost = `${sku} .table-gmp-detail`
  const size = `${row} > td[data-whui-cell=size]`
  const name = `${row} > td[data-whui-cell=name]`
  const s = `${sh} .modal .modal-content[data-whui-steps]${up}`
  const step = `${s} [data-whui-step]`
  const stepRow = `${s} table[data-whui-rows] > tbody > tr`
  const multi = `:is(${register}, ${step}) .select2-container`
  return `
/* 업무 탭 화면: 탭 아래 남은 자리를 채우고 본문만 스크롤한다. */
${page} {
  position: fixed; top: var(--whui-tab-height, 0px); right: 0; bottom: 0; left: 64px; height: auto; margin: 0 !important;
  border-radius: 0 !important; box-shadow: none !important;
}
${page} > :is(.modal-header, .modal-footer) { border-radius: 0 !important; }

/* 쇼핑몰 상품 등록: 업무 탭 안에 창으로 띄운다. 넓은 화면에서도 입력칸이 늘어지지 않고, 오른쪽에 참고 상품을 둔다. */
${sh} [data-whui-page]:has(> [data-whui-product=register])::before { content: ""; position: fixed; inset: var(--whui-tab-height, 0px) 0 0 64px; background: ${C.panel}; }
${add} {
  display: grid; grid-template: auto auto minmax(0, 1fr) auto / minmax(0, 1fr); top: calc(var(--whui-tab-height, 0px) + 16px); bottom: 16px;
  width: min(${dialog.table}, calc(100vw - 96px)); margin-inline: auto !important; border: 1px solid ${C.border} !important; border-radius: 12px !important; overflow: hidden;
}
${add}[data-whui-reference] { grid-template-columns: minmax(0, 1fr) 400px; width: min(${dialog.editor}, calc(100vw - 96px)); }
${add} > :is(.modal-header, [data-whui-product-steps], .modal-footer) { grid-column: 1 / -1; min-width: 0; }
${add} > .modal-header { border-bottom: 0 !important; } /* 선은 단계 탭 아래에 하나만 둔다. */
${add} > .modal-body { display: block; grid-row: 3; grid-column: 1; min-width: 0; padding: 0 20px !important; background: transparent; }
${add} > .modal-body > .box-content-tabon { padding: 0 !important; }
${add} > [data-whui-product-aside] { grid-row: 3; grid-column: 2; min-height: 0; }
${add} > [data-whui-product-aside][hidden] { display: none; }
/* 단계에 구역이 하나면 탭 이름이 제목을 대신한다. */
${register}:is([data-whui-section=category], [data-whui-section=image], [data-whui-section=detail], [data-whui-section=shop]) > h2 { display: none; }
@media (max-width: 1360px) { ${add}[data-whui-reference] { grid-template-columns: minmax(0, 1fr) 320px; } }
@media (max-width: 1240px) { ${add}[data-whui-reference] .prodform_add > section > table[data-whui-rows] > tbody > tr[data-whui-span=half] { grid-column: 1 / -1; } }

${frame("sku")} .tab-content > .tab-pane:not(.prodform_add) { padding: 16px 0; } /* 플토의 메모와 로그 */
/* 구역 안의 작은 제목 줄(기타 상세설명, 쇼핑몰 개별 이미지 등)과 오른쪽 검색칸 */
${section} > .row.p-10.grey { display: flex; align-items: center; gap: 16px; margin: 24px 0 8px !important; padding: 0 !important; background: transparent !important; color: ${C.fg}; font: 600 14px/20px ${font}; }
${section} > .row.p-10.grey::before, ${section} > .row.p-10.grey::after { display: none; }
${section} > .row.p-10.grey > [class*=col-] { float: none; flex: 1; width: auto; min-width: 0; padding: 0 !important; line-height: 32px !important; }
${section} > .row.p-10.grey > .col-xs-2 { flex: 0 0 288px; }
${section} > .row.p-10.grey .input-group { display: flex; align-items: center; gap: 8px; margin: 0 !important; }
${section} > .row.p-10.grey .input-group > .input-group-addon { flex: none; width: auto; padding: 0 !important; background: transparent !important; color: ${C.text}; font: 500 13px/32px ${font}; }
${section} > .row.p-10.grey .input-group > .col-xs-4 { float: none; width: 240px; padding: 0 !important; }
/* 쇼핑몰마다 따로 적는 값의 접이식 상자 */
${section} .panel-group { margin: 8px 0 0 !important; }
${row} > td > .row + .row:has(.panel-group) > div { flex: 1; min-width: 0; }
${section} .panel-group > .panel { border: 1px solid ${C.border} !important; border-radius: 8px !important; box-shadow: none !important; overflow: hidden; }
${section} .panel-group .type-section { padding: 4px 12px !important; background: transparent !important; }
${section} .panel-group .panel-title, ${section} .panel-group .panel-title > a { color: ${C.text} !important; font: 500 13px/24px ${font} !important; }
${section} .panel-group .panel-body { padding: 12px !important; border: 0 !important; background: ${C.panel} !important; }
${section} .panel-group .panel-body .form-control { padding-right: 12px !important; }

/* 상품명 입력칸에 바로 붙은 버튼은 다른 줄의 버튼과 같은 열에 둔다. */
${name} > .row > div > .input-group > span:not(.input-group-btn, .input-group-addon) { grid-area: 1 / 6; margin: 0 !important; }
${name} > .row > .fl-r { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px 8px; float: none; }

/* 쇼핑몰과 카테고리 */
${pick} > .col-xs-9 { min-width: 0; }
${pick} > .col-xs-3 { flex: none; display: flex; gap: 8px; width: auto; }
${pick} > .col-xs-9 > .input-group:first-child { display: flex !important; }
${pick} > .col-xs-9 > .input-group:first-child > .input-group-addon { display: none; }
${pick} > .col-xs-9 > :is(.row, .catalog-reg-type) { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; margin: 8px 0 0 !important; color: ${C.text}; font: 400 13px/24px ${font}; }
${pick} > .col-xs-9 > .row::before, ${pick} > .col-xs-9 > .row::after { display: none; }
${pick} > .col-xs-9 > .row > [class*=col-] { float: none; width: auto; padding: 0 !important; }
${pick} > .col-xs-9 .radio-inline { margin-left: 0 !important; }
${category} > .row { margin: 24px 0 0 !important; }
${category} > .row > .row { display: flex; align-items: center; gap: 8px; margin: 0 0 8px !important; }
${category} > .row > .row::before, ${category} > .row > .row::after { display: none; }
${category} > .row > .row > [class*=col-] { float: none; width: auto; padding: 0 !important; color: ${C.text}; font: 500 13px/20px ${font}; }
${category} > .row > .row > .col-xs-4 { flex: none; line-height: 20px !important; }
${category} > .row > .row > .col-xs-4 > div { float: none !important; }
${category} > .row > .row > .col-xs-5 { flex: 0 1 400px; }
${category} > .row > .row > .col-xs-3 { flex: none; margin-left: auto; }
${category} > .row > .row .input-group { display: flex; }
${category} > .row > .row .input-group > .form-control { flex: 1; width: auto; min-width: 0; }
${category} > .row > .row .input-group > .input-group-btn { flex: none; display: flex; width: auto; }
/* 쇼핑몰별 카테고리 목록. 본문과 함께 스크롤하도록 플토가 넣는 높이를 푼다. */
${shops} { float: none; width: auto; border: 1px solid ${C.border}; border-radius: 12px; overflow: hidden; }
${shops} > #headerHeight, ${shops} > #infoSidebar > div > .row { display: grid; grid-template-columns: 160px 160px minmax(0, 1fr); align-items: center; column-gap: 16px; margin: 0 !important; padding: 8px 16px !important; border: 0 !important; }
${shops} > #headerHeight { background: ${C.field} !important; }
${shops} > #headerHeight > div { color: ${C.text}; font: 600 12px/20px ${font}; }
${shops} > #infoSidebar { height: auto !important; margin: 0 !important; overflow: visible !important; }
${shops} > #infoSidebar > div > .row { border-top: 1px solid ${C.border} !important; }
${shops} :is(#headerHeight, #infoSidebar > div > .row)::before, ${shops} :is(#headerHeight, #infoSidebar > div > .row)::after { display: none; }
${shops} :is(#headerHeight, #infoSidebar > div > .row) > [class*=col-] { float: none; width: auto; min-width: 0; padding: 0 !important; overflow-wrap: anywhere; }
${shops} > #infoSidebar > div > .row > [class*=col-] { color: ${C.fg}; font: 400 13px/20px ${font}; }
${shops} > #infoSidebar > div > .row .input-group { display: flex; align-items: center; gap: 8px; height: auto; }
${shops} > #infoSidebar > div > .row .input-group > span:not(.input-group-btn) { flex: 1; min-width: 0; }
${shops} > #infoSidebar > div > .row .input-group > .input-group-btn { flex: none; display: flex; align-items: center; width: auto; padding: 0 !important; }

/* SKU상품: 규격과 무게를 한 줄에 둔다. */
${size} > .row:not(.ng-hide) { display: grid !important; grid-column: 1 / -1; grid-template-columns: repeat(4, minmax(0, 1fr)) auto; gap: 8px; }
${size} > .row > [class*=col-] { width: auto; min-width: 0; padding: 0 !important; }
${row} > td > .p-10:has(> .radio-inline) { padding: 4px 0 !important; }
${sku} td .p-10:has(> .radio-inline) { padding: 4px 0 !important; }
${row}[data-whui-bare] > th { display: none; }
${row}[data-whui-span=pair] > td > .row[class*=col-] { float: none; width: auto; padding: 0 !important; }
${sku} .table-gmp { margin: 0 !important; }
${sku} td .row:has(> .table-gmp) { margin: 0 !important; }
${sku}[data-whui-section=image] > table > tbody > tr > td > .row > .col-xs-2 { flex: none; width: auto; min-width: 0; }
${sku}[data-whui-section=image] > table > tbody > tr > td > .row > .col-xs-10 { flex: 1; width: auto; }
${sku}[data-whui-section=image] .text-red { margin-top: 8px; color: ${C.muted} !important; font: 400 12px/16px ${font}; }
/* 원가, 공급가, 판매가 */
${sku}[data-whui-section=price] > table > tbody > tr > td > .row > div[style*="space-between"] { align-items: flex-start; gap: 16px; }
${cost} { flex: 1; width: auto !important; border: 1px solid ${C.border} !important; border-collapse: separate !important; border-spacing: 0; border-radius: 12px; overflow: hidden; }
${cost} :is(th, td) { border: 0 !important; }
${cost} th { padding: 8px !important; background: ${C.field} !important; color: ${C.text} !important; font: 600 12px/16px ${font} !important; text-align: left !important; }
${cost} > tbody > tr > td { padding: 8px !important; vertical-align: top !important; }
${cost} > tbody > tr > td > div > .form-control { float: none; width: 100%; }
${cost} .cost-table { width: 100%; margin: 8px 0 0; }
${cost} .cost-table > tbody > tr > td { padding: 0 4px 0 0 !important; }

/* 쇼핑몰(계정)을 여러 개 고르는 칸 */
${multi} { flex: 1; width: 100% !important; min-width: 0; }
${multi} .select2-selection--multiple { min-height: 32px; padding: 3px 8px !important; /* grid4-ok: 테두리 1px과 합쳐 4px */ border: 1px solid transparent !important; border-radius: 8px !important; background: ${C.field} !important; box-shadow: none !important; font: 400 13px/20px ${font} !important; }
${multi}.select2-container--focus .select2-selection--multiple { outline: 2px solid ${C.ring} !important; outline-offset: -2px; }

/* 쇼핑몰 상품(일반·단일) 추가 창: 단계마다 구역 제목을 두고, 이름과 입력칸을 나란히 놓는다. */
${sh} .modal > .modal-dialog:has([data-whui-steps]) { width: min(${dialog.table}, calc(100% - 32px)) !important; max-width: none !important; }
${s} > .modal-body { padding: 16px 24px 24px !important; }
${s} > .modal-body > h1 { margin: 0 0 4px !important; color: ${C.fg}; font: 500 14px/20px ${font} !important; }
${s} > .modal-body > h1 > span { color: ${C.fg} !important; font: 600 14px/20px ${font} !important; }
${step} { margin: 20px 0 0 !important; padding: 20px 0 0 !important; border: 0 !important; border-top: 1px solid ${C.border} !important; background: transparent !important; }
${step} h5 { margin: 0 0 8px !important; padding: 0 !important; color: ${C.fg} !important; font: 600 16px/24px ${font} !important; letter-spacing: -0.02em; }
${step} h5::before { display: none !important; }
${step} > .row { margin-inline: 0 !important; }
${step} > :is(.pl-20, .mb-20) { padding-left: 0 !important; }
${s} .whui-note { margin: 0 0 12px; color: ${C.text}; font: 400 13px/20px ${font}; }
${s} .whui-note > summary { display: list-item; list-style: inside disclosure-closed; width: fit-content; border-radius: 4px; color: ${C.muted}; cursor: pointer; }
${s} .whui-note[open] > summary { list-style-type: disclosure-open; }
${s} .whui-note > summary:hover { color: ${C.fg}; }
${s} .whui-note > summary:focus-visible { outline: 2px solid ${C.ring}; outline-offset: 2px; }
${s} .whui-note > ul { margin: 8px 0 0 !important; padding: 12px 16px 12px 32px !important; border: 0 !important; border-radius: 8px; background: ${C.field} !important; color: ${C.text}; font: 400 13px/20px ${font}; list-style: disc; }
${s} .whui-note > ul > li { color: ${C.text}; font: 400 13px/20px ${font}; }
${s} .whui-caution { margin: 0 0 12px; }
${s} .whui-caution > p, ${s} .whui-caution > p > span { margin: 0; color: ${C.dangerFg} !important; font: 400 13px/20px ${font}; }
${step} > ul.text-box { margin: 0 !important; padding: 0 !important; border: 0 !important; background: transparent !important; list-style: none; color: ${C.muted}; font: 400 13px/20px ${font}; }
${s} table[data-whui-rows] { display: block; margin: 0 0 12px !important; border: 0 !important; }
${s} table[data-whui-rows] > colgroup { display: none; }
${s} table[data-whui-rows] > tbody { display: grid; row-gap: 12px; }
${stepRow} { display: grid; grid-template-columns: 144px minmax(0, 1fr) auto; column-gap: 16px; align-items: start; }
${stepRow}.ng-hide { display: none !important; }
${stepRow} > :is(th, td) { width: auto !important; min-width: 0; padding: 0 !important; border: 0 !important; background: transparent !important; }
${stepRow} > th { min-height: 32px; color: ${C.text}; font: 500 13px/20px ${font} !important; padding-block: 4px !important; text-align: left !important; overflow-wrap: anywhere; white-space: normal !important; }
${stepRow} > td { min-height: 32px; color: ${C.fg}; font: 400 13px/20px ${font}; }
${stepRow} > td:nth-child(2):last-child { grid-column: 2 / -1; }
${stepRow} > td > .row { margin: 0 !important; }
${stepRow} > td > .row > :is(.col-xs-14p, .col-xs-12) { float: none; width: 100%; padding: 0 !important; }
${stepRow} > td > .row .fl-l { margin: 8px 0 0 !important; }
${step} > .col-xs-12.text-right { display: flex; align-items: center; gap: 16px; float: none; margin: 0 0 12px !important; text-align: left; }
${step} > .col-xs-12.text-right::before, ${step} > .col-xs-12.text-right::after { display: none; }
${step} > .col-xs-12.text-right > .col-xs-2 { flex: none; float: none; width: 144px; margin: 0 !important; padding: 0 !important; color: ${C.text}; font: 500 13px/20px ${font}; }
${step} > .col-xs-12.text-right > .col-xs-10 { flex: 1; float: none; width: auto; padding: 0 !important; gap: 8px; }
${step} > .col-xs-12.text-right > .col-xs-10 > .btn { margin: 0 !important; }
`
}
