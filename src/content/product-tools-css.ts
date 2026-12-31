/* 상품 정보 일괄 수정 창과 SKU상품 매칭 창의 배치. 표시는 bridge/product-tools.ts가 붙인다. */
import { nativeColors as C } from "@/styles/theme"

export function productToolsCss(sh: string, font: string): string {
  const up = ":not(#whui-none):not(#whui-none)"
  const batch = `${sh} .modal [data-whui-batch]${up}`
  const list = `${batch} > .modal-body > .modal-table`
  const row = `${list} > tbody > tr`
  const line = `${row} > td > .row`
  const sku = `${sh} .modal [data-whui-sku-pick]${up}`
  const tab = `${sku} > .modal-body > .box-tab > .nav-tabs-lg`
  const pane = `${sku} > .modal-body > .box-tab > .box-content-tabon`
  return `
/* 일괄 수정: 안내는 작게, 항목은 한 줄에 하나씩. 고른 항목만 입력칸을 편다. */
${batch} > .modal-body > h1 { margin: 0 0 8px !important; color: ${C.fg}; font: 500 14px/20px ${font} !important; }
${batch} > .modal-body > :is(span.text-box, ul.text-box:not(.text-box-list)) { display: none; }
${batch} > .modal-body > ul.text-box-list { margin: 0 0 16px !important; padding: 0 0 0 16px !important; border: 0 !important; background: transparent !important; list-style: disc; }
${batch} > .modal-body > ul.text-box-list > li { margin: 0 !important; padding: 0 !important; background: none !important; color: ${C.text} !important; font: 400 13px/20px ${font} !important; }
${batch} > .modal-body > ul.text-box-list > li::before { display: none; }
${batch} > .modal-body > ul.text-box-list > li :is(b, font) { color: inherit !important; font-weight: inherit !important; }
${list} { margin: 0 !important; border: 0 !important; }
${row} > td { padding: 0 !important; border: 0 !important; border-top: 1px solid ${C.border} !important; }
${line} { display: flex; flex-wrap: wrap; margin: 0 !important; padding: 8px 0; }
${line}::before, ${line}::after { display: none; }
${line} > .col-xs-3 { float: none; flex: 0 0 176px; width: 176px; padding: 0 16px 0 0 !important; }
${line} > .col-xs-3 > label { display: flex; align-items: center; gap: 8px; min-height: 32px; margin: 0 !important; color: ${C.fg}; font: 500 13px/20px ${font}; cursor: pointer; }
${line} > .col-xs-3 > label > input { flex: none; margin: 0 !important; }
${line} > .col-xs-3:not(:has(> label)) { padding-left: 24px !important; color: ${C.text}; font: 500 13px/32px ${font}; }
${line} > :is(.col-xs-9, .col-xs-7) { float: none !important; flex: 1 1 0; width: auto; min-width: 0; margin-top: 0 !important; padding: 0 !important; }
/* 끝수 상세설정은 입력칸 아래 다음 줄에 둔다. */
${line} > .col-xs-9 ~ .col-xs-9 { flex: 1 1 100%; margin: 8px 0 0 176px !important; }
${line} > .col-xs-2 { float: none; flex: none; width: auto; padding: 0 0 0 16px !important; font: 400 13px/32px ${font}; }
${line} .help-block, ${line} .help-block-line { margin: 4px 0 0 !important; padding: 0; border: 0; color: ${C.muted} !important; font: 400 12px/16px ${font} !important; }
${row}.whui-off > td > .row { padding: 0; }
${row}.whui-off > td > .row > .col-xs-3 { flex: 1 1 100%; width: auto; padding: 0 !important; }
${row}.whui-off > td > .row > .col-xs-3 > label { min-height: 36px; font-weight: 400; }
${row}.whui-off > td > .row > :not(.col-xs-3:first-child) { display: none !important; }
${batch} > .modal-footer > [data-whui-picked] { flex: 1 1 0; min-width: 0; margin: 0 !important; color: ${C.text}; font: 400 13px/20px ${font}; }
${batch} > .modal-footer > [data-whui-picked] > b { font-weight: 500; color: ${C.fg}; }
${batch} > .modal-footer > [data-whui-picked] > b ~ b::before { content: ", "; }
/* 주 버튼을 오른쪽 끝에 둔다. */
${batch} > .modal-footer > .btn-primary { order: 1; }

/* SKU상품 매칭: 겹친 상자와 파란 선을 빼고 밑줄 탭과 목록만 남긴다. */
${sku} > .modal-body > ul.text-box { display: none; }
${sku} > .modal-body > .box-tab { margin: 0 !important; padding: 0 !important; border: 0 !important; }
${tab} { display: flex; align-items: center; gap: 0; margin: 0 0 12px !important; padding: 0 !important; border: 0 !important; background: transparent !important; }
${tab}::before, ${tab}::after { display: none !important; }
${tab} > li { float: none !important; margin: 0 !important; border: 0 !important; background: transparent !important; }
${tab} > li.fl-r { margin-left: auto !important; }
${tab} > li > a { margin: 0 !important; padding: 8px 12px !important; border: 0 !important; border-radius: 0 !important; background: transparent !important; color: ${C.muted} !important; font: 600 14px/20px ${font} !important; }
${tab} > li > a:hover { color: ${C.fg} !important; }
${tab} > li.active > a { color: ${C.fg} !important; box-shadow: inset 0 -2px ${C.fg} !important; }
${tab} > li > a:focus-visible { outline: 2px solid ${C.ring} !important; }
${pane} { margin: 0 !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; }
${pane} > .panel-body { padding: 0 !important; }
${pane} .ui-grid-cell-contents a { color: ${C.fg} !important; }
${pane} .ui-grid-cell-contents a:hover { text-decoration: underline; }
/* 이미지가 없는 상품의 가위표 그림 대신 빈 자리만 둔다. */
${pane} img[src$="noimage.png"] { object-position: -100px 0; object-fit: none; border-radius: 4px; background: ${C.field}; }
${sku} > .modal-footer .btn-primary { order: 1; }
${sku} > .modal-footer > .text-right { display: flex; justify-content: flex-end; gap: 8px; }
`
}
