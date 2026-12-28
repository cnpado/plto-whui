/*
 * 플토 「카테고리 템플릿 설정」 창의 모양. 창은 플토 것이고 동작 보정은 bridge/category-dialog.ts가 맡는다.
 * 위는 템플릿 고르기, 아래는 쇼핑몰별 분류다. 보정이 붙은 창([data-whui-category])에만 적용한다.
 */
import { nativeColors as C } from "./overlays"

interface Parts {
  font: string
  icon: { chevron: string; search: string }
  mask: (url: string) => string
}

export function categoryDialogCss(sh: string, { font, icon, mask }: Parts): string {
  // 공통 입력칸·버튼 규칙이 #id가 든 :is()를 써서 우선순위를 그보다 올린다.
  const m = `${sh} .modal[data-whui-category]:not(#whui-none):not(#whui-none)`
  const body = `${m} .modal-content > .modal-body`
  const form = `${body} > table[data-whui-table]`
  const bar = `${form} td > div:first-child`
  const box = `${form} .select-model-open`
  const list = `${box} .select-model-ul`
  const shops = `${body} > .row`
  const search = `${shops} > .row:first-child`
  const head = `${shops} #headerHeight`
  const row = `${shops} #infoSidebar > div > .row`
  const chosen = `${row} .select2-selection--single`
  const detail = `${shops} .shopListShow`
  const lists = `${detail} select[size]`
  const drop = `${sh} .select2-container--open:has([id^="select2-select_box_"]):not(#whui-none):not(#whui-none)`
  const footer = `${m} .modal-content > .modal-footer`
  const note = (state: string, text: string) => `${sh} .modal[data-whui-category="${state}"]:not(#whui-none):not(#whui-none) .modal-content > .modal-footer:not(${detailFooter})::before { content: "${text}"; }`
  const detailFooter = ".shopListShow *"
  return `
/* 안내 */
${body} { font: 13px/20px ${font} !important; color: ${C.text}; }
${body} > h1 { margin: 0 0 4px !important; color: ${C.fg}; font: 600 14px/20px ${font} !important; letter-spacing: -0.01em; }
${body} > h1 > span { color: ${C.infoFg} !important; }
${body} > br { display: none; }
${body} > .text-box { margin: 0 !important; padding: 0 !important; }
${body} > .text-box:first-of-type { margin-bottom: 12px !important; }
${body} > .text-box > li { color: ${C.muted} !important; font: 13px/20px ${font} !important; }
/* 템플릿 고르기: 한 줄짜리 양식 표를 위아래로 쌓아 목록이 창 폭을 쓴다. */
${form} { margin: 20px 0 0 !important; border: 0 !important; border-radius: 0; }
${form}, ${form} > tbody, ${form} > tbody > tr, ${form} > tbody > tr > :is(th,td) { display: block; width: auto !important; }
${form} > tbody > tr > :is(th,td) { padding: 0 !important; border: 0 !important; }
${form} > tbody > tr > th { margin-bottom: 8px; color: ${C.fg} !important; }
${bar} { display: flex; gap: 8px; }
${bar} > .fl-l { flex: 1; float: none !important; width: auto !important; min-width: 0; }
${bar} > div:last-child { flex: none; width: auto !important; }
${bar} .input-group { display: block; position: relative; width: 100%; }
${bar} .input-group-addon {
  position: absolute; z-index: 4; left: 12px; top: 8px; width: 16px; height: 16px; padding: 0 !important; border: 0 !important;
  background: ${C.muted} !important; ${mask(icon.search)} pointer-events: none;
}
${bar} .input-group-addon > * { display: none; }
${bar} .form-control { width: 100% !important; height: 32px !important; padding: 4px 12px 4px 36px !important; border-radius: 8px !important; }
/* 찾기 칸은 필수 입력으로 잡혀 있어 검색어를 지우면 오류로 보인다. */
${bar} .form-control.ng-invalid { background-color: ${C.field} !important; border-color: transparent !important; }
${bar} .form-control.ng-invalid:focus { border-color: ${C.info} !important; }
${bar} .btn { width: auto !important; height: 32px; padding: 4px 12px !important; white-space: nowrap; }
${bar} .btn[aria-pressed=true] { background: ${C.fg} !important; color: ${C.background} !important; }
${box} { height: auto !important; margin-top: 8px !important; padding: 8px !important; border: 1px solid ${C.border} !important; border-radius: 12px; }
${box} .nav-tabs { display: inline-flex; gap: 0; margin: 0 0 8px !important; padding: 2px !important; border: 0 !important; border-radius: 8px; background: ${C.field} !important; }
${box} .nav-tabs::before, ${box} .nav-tabs::after { display: none !important; }
${box} .nav-tabs > li { float: none; margin: 0 !important; }
${box} .nav-tabs > li > a {
  margin: 0 !important; padding: 4px 12px !important; border: 0 !important; border-radius: 6px !important;
  background: transparent !important; color: ${C.muted} !important; font: 500 13px/20px ${font} !important;
}
${box} .nav-tabs > li.active > a { background: ${C.background} !important; color: ${C.fg} !important; font-weight: 600 !important; }
${box} .tab-pane { height: auto !important; }
${list} { height: 216px !important; max-height: none !important; margin: 0 !important; padding: 0 !important; overflow-y: auto; }
${list} > li { border-radius: 8px; cursor: pointer; background: transparent !important; }
${list} > li > a { display: block; padding: 8px 12px !important; background: transparent !important; color: ${C.fg} !important; font: 13px/20px ${font} !important; }
${list} > li:hover { background: ${C.field} !important; }
${list} > li[aria-current] { background: ${C.rowSelected} !important; }
${list} > li[aria-current] > a { font-weight: 600 !important; }
${list} > li .text-danger { margin-left: 8px; color: ${C.muted} !important; font-weight: 400; font-variant-numeric: tabular-nums; }
${list}:not(:has(> li))::after { content: "표시할 템플릿이 없습니다."; display: block; padding: 96px 0; color: ${C.muted}; text-align: center; }
/* 쇼핑몰별 분류 */
${shops} { margin: 24px 0 0 !important; }
${shops} .row { margin-inline: 0 !important; }
${search} { display: flex; align-items: center; gap: 12px; margin-bottom: 12px !important; }
${search}::before, ${search}::after { display: none !important; }
${search} > div { float: none; width: auto; padding: 0 !important; color: ${C.fg}; font-weight: 600; }
${search} > .col-xs-5 { flex: 1; max-width: 480px; }
${search} > .col-xs-3 { margin-left: auto; }
${search} .input-group { display: flex; gap: 4px; }
${search} .input-group-btn { display: block; width: auto; }
${search} .form-control { flex: 1; height: 32px !important; padding: 4px 12px !important; border-radius: 8px !important; }
${search} .input-group-btn > .btn { width: 32px; height: 32px; margin: 0 !important; padding: 0 !important; }
${search} .input-group-btn i { display: none; }
${search} .input-group-btn > .btn::before { content: ""; display: block; width: 16px; height: 16px; margin: auto; background: ${C.muted}; ${mask(icon.search)} }
${search} .form-inline > .btn { height: 32px; padding: 4px 12px !important; font-size: 14px !important; line-height: 20px !important; }
${m}:not([data-whui-category=new]) .modal-body > .row > .row:first-child .form-inline > .btn { background: ${C.field} !important; border-color: transparent !important; color: ${C.fg} !important; }
${head} {
  display: grid; grid-template-columns: 160px 160px minmax(0, 1fr); align-items: center; height: 36px; padding: 0 12px !important;
  border: 0 !important; border-radius: 8px; background: ${C.field} !important; color: ${C.muted} !important; font: 500 12px/16px ${font} !important;
}
${head}::before, ${head}::after, ${row}::before, ${row}::after { display: none !important; }
${head} > div, ${row} > div { float: none; width: auto; padding: 0 8px 0 0 !important; min-width: 0; }
${shops} #infoSidebar { overflow: visible !important; }
${shops} #infoSidebar > div { border-bottom: 1px solid ${C.tableLine}; }
${row} {
  display: grid; grid-template-columns: 160px 160px minmax(0, 1fr); align-items: center; padding: 8px 12px !important;
  border: 0 !important; background: transparent !important; color: ${C.fg}; font: 13px/20px ${font} !important;
}
${row} .asti { display: none; }
${row} > div:nth-child(2) { color: ${C.muted}; overflow-wrap: anywhere; }
${row} > div:last-child { padding: 0 !important; }
${row} .input-group { display: flex; align-items: center; gap: 4px; }
/* 목록이 대신 그려진 원본 select. 창 기준으로 놓여 바깥 스크롤을 늘리므로 줄 안에 둔다. */
${row} .select2-hidden-accessible { position: absolute !important; }
${row} .select2-container { flex: 1; min-width: 0; }
${chosen} { height: 32px !important; padding: 0 !important; }
${chosen} .select2-selection__rendered { padding: 0 32px 0 12px !important; font: 13px/30px ${font} !important; /* grid4-ok: 32px 칸에서 위아래 테두리 1px를 뺀 값 */ color: ${C.fg} !important; }
${chosen} .select2-selection__placeholder { color: ${C.muted} !important; }
/* 검색 전에는 고를 수 없으므로 화살표와 면을 빼고 글자로만 보인다. */
${row} .select2-container--disabled .select2-selection--single { background: transparent !important; opacity: 1 !important; cursor: default; }
${row} .select2-container--disabled .select2-selection__rendered { padding-left: 0 !important; }
${row} .select2-container--disabled .select2-selection__arrow { display: none; }
/* 원본의 상태 테두리: 초록은 저장할 분류, 파랑은 수집한 분류, 빨강은 상세 확인이 필요한 분류. */
${chosen}.border-success { border-color: ${C.success} !important; }
${chosen}[class*="border-blue"] { border-color: ${C.info} !important; }
${chosen}.border-danger { border-color: ${C.danger} !important; background: ${C.dangerBg} !important; }
${row} .select2-container--disabled .select2-selection--single:is(.border-success,[class*="border-blue"],.border-danger) .select2-selection__rendered { padding-left: 12px !important; }
${row} .input-group-btn { display: flex; width: auto; }
/* 이 창에는 고정 기능이 연결되어 있지 않다. 고정된 쇼핑몰만 표시로 남긴다. */
${row} .btn:has(> .pin) { width: 32px; margin: 0 !important; pointer-events: none; }
${row} .btn:has(> .pin:not(.pin-checked)) { display: none; }
${row} .btn[ng-click^="infoOpen"] { position: relative; width: 32px; height: 32px; margin: 0 !important; border-radius: 8px; }
${row} .btn[ng-click^="infoOpen"]:hover { background: ${C.field}; }
${row} .btn[ng-click^="infoOpen"]:focus-visible { outline: 2px solid ${C.info}; outline-offset: 0; }
${row} .btn[ng-click^="infoOpen"] > i { display: none; }
${row} .btn[ng-click^="infoOpen"]::before { content: ""; position: absolute; inset: 8px; background: ${C.muted}; ${mask(icon.chevron)} transform: rotate(90deg); }
/* 쇼핑몰 상세. 쇼핑몰마다 양식이 달라 공통 틀과 단계별 목록만 맞춘다. */
${detail} { margin: 0 0 12px !important; padding: 16px !important; border: 0 !important; border-radius: 12px; background: ${C.rowStripe} !important; }
${detail} .alpha-primary { float: none; width: auto; margin: 0 0 8px !important; padding: 8px 12px !important; border: 0 !important; border-radius: 8px; background: ${C.infoBg} !important; }
${detail} .alpha-primary > h6 { color: ${C.infoFg} !important; font: 500 13px/20px ${font} !important; }
${detail} [style*="color: red"], ${detail} .text-danger { margin-bottom: 8px; color: ${C.dangerFg} !important; }
${detail} .row-box { display: grid; grid-template-columns: 128px minmax(0, 1fr); padding: 8px 0 !important; border: 0 !important; background: transparent !important; }
${detail} .row-box::before, ${detail} .row-box::after { display: none !important; }
${detail} .row-box > .control-label { float: none; width: auto; padding: 8px 12px 8px 0 !important; color: ${C.text}; font: 500 13px/20px ${font} !important; }
${detail} .row-box > .col-xs-10 { float: none; width: auto; padding: 0 !important; }
${lists} { height: 200px; padding: 4px !important; border: 1px solid ${C.border} !important; border-radius: 8px !important; background: ${C.background} !important; font: 13px/20px ${font} !important; }
${lists}:focus { border-color: ${C.info} !important; outline: none; }
${lists}:disabled { background: transparent !important; opacity: .5; }
${lists} > option { padding: 4px 8px !important; border-radius: 4px; color: ${C.fg}; }
${lists} > option:checked { background: ${C.rowSelected} linear-gradient(${C.rowSelected}, ${C.rowSelected}) !important; font-weight: 600; }
${detail} .list-group { border-radius: 8px; }
${detail} .help-block { color: ${C.muted}; font: 12px/16px ${font}; }
${detail} .modal-footer { padding: 8px 0 0 !important; border: 0 !important; background: transparent !important; }
${detail} .modal-footer .checkbox-inline { margin: 0 !important; padding-right: 8px !important; color: ${C.text}; }
/* 드롭다운은 창 밖(body)에 붙는다. */
${drop} .select2-dropdown { overflow: hidden; border: 0 !important; border-radius: 8px !important; background: ${C.background} !important; box-shadow: ${C.elev2} !important; font: 13px/20px ${font}; }
${drop} .select2-search--dropdown { padding: 8px !important; }
${drop} .select2-search__field { height: 32px !important; border: 1px solid transparent !important; border-radius: 8px !important; background: ${C.field} !important; }
${drop} .select2-results__options { padding: 4px !important; }
${drop} .select2-results__option { padding: 8px 12px !important; border-radius: 4px; background: transparent !important; color: ${C.fg} !important; }
${drop} .select2-results__option[aria-selected=true] { background: ${C.rowSelected} !important; font-weight: 600; }
${drop} .select2-results__option--highlighted:not([aria-selected=true]) { background: ${C.field} !important; }
/* 「설정」을 누를 수 없는 이유 */
${footer} > .row { display: contents; }
${footer} > .row::before, ${footer} > .row::after { display: none !important; }
${footer} > .row > .col-xs-12 { display: flex; gap: 8px; float: none; width: auto; padding: 0; }
${footer}:not(${detailFooter})::before { display: block !important; flex: 1; min-width: 0; color: ${C.muted}; font: 13px/20px ${font}; }
${note("empty", "카테고리 템플릿을 선택해 주세요.")}
${note("new", "분류를 정한 뒤 카테고리 템플릿을 저장하면 설정할 수 있습니다.")}
${note("incomplete", "분류가 비어 있거나 빨간색인 쇼핑몰은 상세를 열어 확인해 주세요.")}
`
}
