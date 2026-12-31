/*
 * 「카테고리 템플릿 설정」 창에서 플토가 그리는 쇼핑몰 상세의 모양.
 * 창의 나머지는 새 화면(ui/CategoryTemplateDialog)이다. 상세는 쇼핑몰마다 양식이 달라 공통 틀과 단계별 목록만 맞춘다.
 */
import { dialog, nativeColors as C } from "@/styles/theme"

export function categoryDialogCss(sh: string, font: string): string {
  // 공통 입력칸·버튼 규칙이 #id가 든 :is()를 써서 우선순위를 그보다 올린다.
  const m = `${sh} .modal[data-whui-category]:not(#whui-none):not(#whui-none)`
  const slot = `${m} [data-whui-category-host] > fieldset`
  const detail = `${slot} .shopListShow`
  const lists = `${detail} select[size]`
  return `
${m} .modal-dialog { width: min(${dialog.table}, calc(100% - 32px)) !important; }
${slot} { min-width: 720px; margin: 0; padding: 0 !important; border: 0; max-height: none !important; overflow: visible !important; }
${detail} { margin: 0 !important; padding: 16px !important; border: 0 !important; background: transparent !important; color: ${C.text}; font: 13px/20px ${font} !important; }
${detail} .alpha-primary { float: none; width: auto; margin: 0 0 8px !important; padding: 8px 12px !important; border: 0 !important; border-radius: 8px; background: ${C.infoBg} !important; }
${detail} .alpha-primary > h6 { color: ${C.infoFg} !important; font: 500 13px/20px ${font} !important; }
${detail} [style*="color: red"], ${detail} .text-danger { margin-bottom: 8px; color: ${C.dangerFg} !important; }
${detail} .row-box { display: grid; grid-template-columns: 96px minmax(0, 1fr); margin: 0 !important; padding: 8px 0 !important; border: 0 !important; background: transparent !important; }
${detail} .row-box::before, ${detail} .row-box::after { display: none !important; }
${detail} .row-box > .control-label { float: none; width: auto; padding: 8px 12px 8px 0 !important; color: ${C.text}; font: 500 13px/20px ${font} !important; }
${detail} .row-box > .col-xs-10 { float: none; width: auto; padding: 0 !important; }
${lists} { height: 200px; padding: 4px !important; border: 1px solid ${C.border} !important; border-radius: 8px !important; background: ${C.background} !important; font: 13px/20px ${font} !important; }
${lists}:focus { outline: 2px solid ${C.ring} !important; outline-offset: -2px; }
${lists}:disabled { background: transparent !important; opacity: .5; }
${lists} > option { padding: 4px 8px !important; border-radius: 4px; color: ${C.fg}; }
${lists} > option:checked { background: ${C.rowSelected} linear-gradient(${C.rowSelected}, ${C.rowSelected}) !important; font-weight: 600; }
${detail} .list-group { border-radius: 8px; background: ${C.background}; }
${detail} .help-block { color: ${C.muted}; font: 12px/16px ${font}; }
${detail} .modal-footer { padding: 8px 0 0 !important; border: 0 !important; background: transparent !important; }
${detail} .btn-default { background: ${C.background} !important; }
${detail} .btn-default:hover { background: ${C.fieldHover} !important; }
${detail} .modal-footer .checkbox-inline { margin: 0 !important; padding-right: 8px !important; color: ${C.text}; }
`
}
