import { LAYER } from "@/lib/layers"
import { fonts, nativeColors } from "@/styles/theme"

/** PageHeader가 펼친 플토 원본 검색 조건과 미리보기에서 같은 규칙을 쓴다. */
export function detailSearchCss(view: string) {
  const drawer = `${view}[data-whui-detail="open"] left-content`
  return `
${drawer} {
  display: block !important; position: fixed !important; z-index: ${LAYER.detailSearch} !important;
  top: var(--whui-detail-top, 140px) !important; right: 16px !important; width: 448px !important;
  max-height: calc(100vh - var(--whui-detail-top, 140px) - 12px) !important; overflow: auto !important;
  background: ${nativeColors.background} !important; border: 0 !important; border-radius: 12px !important;
  box-shadow: ${nativeColors.elev3} !important;
}
${drawer} { height: auto !important; min-height: 0 !important; }
/* 안쪽 상자의 바탕·테두리·스크롤을 없애 흰 드로어 하나로 보이게 한다. 스크롤은 드로어에서만 한다. */
${drawer} > .a-sidebar-secondary,
${drawer} .sidebar-content,
${drawer} .a-sidebar-nav-box {
  width: 100% !important; min-height: 0 !important; padding: 0 !important; border: 0 !important;
  background: transparent !important; overflow: visible !important;
}
${drawer} .tab-pane { padding: 0 16px !important; }
${drawer} .a-search:not(.ng-hide) { display: flex !important; flex-direction: column; }
${drawer} .a-search .a-row-search { margin: 0 !important; }
${drawer} .a-search .a-row-search > .col-xs-12 { float: none !important; width: 100% !important; padding: 0 !important; }
${drawer} .a-search h6 { margin: 0 !important; padding: 16px 0 8px !important; color: ${nativeColors.muted} !important; font: 500 ${fonts.label} !important; }
/* 조회 범위 설명에만 적용한다. 플토가 표시하는 검증 오류와 경고는 유지한다. */
${drawer} .a-search > .search-help-text:not(.text-danger,.has-error,[role]) {
  color: ${nativeColors.muted} !important; font: 400 ${fonts.label} !important;
}
/* 조건 칸은 두 열. 숨긴 항목(ng-hide)은 자리를 차지하지 않는다. */
${drawer} .a-search > .a-row-search:not(.a-row-search-btn-group) > .col-xs-12:has(> div > select) {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
}
${drawer} .a-search > div:not(.a-row-search) .a-row-search > .col-xs-12 + .col-xs-12 { margin-top: 8px !important; }
${drawer} .a-search :is(select.form-control:not(.select2-hidden-accessible), .select2-selection--single) { height: 32px !important; margin: 0 !important; }
${drawer} .a-search .select2-container { display: block !important; }
${drawer} .a-search .select2-selection--single { display: flex !important; align-items: center; padding: 0 !important; }
${drawer} .a-search .select2-selection__rendered { flex: 1; min-width: 0; }
/* 검색·초기화는 스크롤해도 보이도록 맨 아래에 붙인다. 검색은 공통 주 버튼 모양을 그대로 쓴다. */
${drawer} .a-search > .a-row-search-btn-group:not(.ng-hide) {
  display: flex !important; order: 1; gap: 8px; position: sticky; bottom: 0; z-index: 1;
  padding: 16px 0 !important; background: ${nativeColors.background} !important;
}
${drawer} .a-row-search-btn-group::before, ${drawer} .a-row-search-btn-group::after { display: none !important; }
${drawer} .a-row-search-btn-group > [class*="col-"] { float: none !important; flex: 1; width: auto !important; padding: 0 !important; }
${drawer} .a-row-search-btn-group .btn { height: 32px !important; padding: 0 12px !important; }
${drawer} .sidebar-content.hide { display: block !important; }
${drawer} .a-sidebar-nav-box { height: auto !important; }
${drawer} .left-content-toggle,
${drawer} .sidebar-content > .row.a-row,
${drawer} .a-sidebar-nav-tabs,
${drawer} .a-search > .a-row-search:has([ng-model="searchForm.search_word"]),
${drawer} .a-search > div:has([ng-model="searchForm.sdate"]) { display: none !important; }
`
}
