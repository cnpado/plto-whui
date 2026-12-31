/*
 * ERP 알림·팝업·작업 창의 공통 겉모습(스킨).
 *
 * ERP는 세 가지 틀로 모든 알림·창을 띄운다. 창마다 새로 만들지 않고, 틀마다 CSS 한 벌로 모양만 바꾼다.
 * - 오른쪽 위 알림: PNotify(.ui-pnotify). 성공·오류·주의·정보 4종.
 * - 가운데 확인·안내 팝업: SweetAlert v1(.sweet-alert) — 안내, 확인, 입력, 버튼 여러 개(.swalExtendButton) 모두 같은 틀.
 *   일부는 SweetAlert2(.swal2-popup).
 * - 작업 창: Bootstrap 모달(.modal). 주문수집·노출항목설정 등 모두 머리(.modal-header)·본문·바닥(.modal-footer) 구조.
 *   머리·바닥·버튼·창 테두리는 다시 꾸미고, 본문은 기본 여백과 글꼴·입력칸 모양을 맞춘다.
 *
 * 단일 확인 버튼의 초기 포커스와 빠진 접근성 이름을 보완한다. 버튼과 단축키 동작은 ERP가 처리한다.
 * ERP가 새 알림·창을 더해도 같은 틀이면 그대로 적용된다. 새 화면 틀을 끄면(html[data-whui-shell] 없음) ERP 원래 모양으로 돌아간다.
 * 값은 app.css 토큰과 같은 색·크기를 쓴다(문서 쪽이라 CSS 변수를 못 쓴다). 그림자는 docs/design-tokens.md 「면 단계」를 따른다:
 * 알림은 층 2(elev2), 가운데 창은 overlay 가림막 + 층 3(elev3).
 */

import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon"
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon"
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon"
import CancelCircleIcon from "@hugeicons/core-free-icons/CancelCircleIcon"
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon"
import InformationCircleIcon from "@hugeicons/core-free-icons/InformationCircleIcon"
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon"
import type { IconShapes } from "@/components/icons"
import { categoryDialogCss } from "./category-dialog-css"
import { FIELD, FIELD_FOCUS } from "./native-field-css"
import { nativeTableCss } from "./native-tables"
import { productAddCss } from "./product-add-css"
import { productToolsCss } from "./product-tools-css"
import { productFormCss } from "./product-form-css"

import { dialog, FONT, fonts, nativeColors as C, radius as R, fontSize } from "@/styles/theme"

/** 버튼 포커스: 1px 띄운 2px 선(components/ui/button과 같은 모양) */
const FOCUS = `0 0 0 1px ${C.background}, 0 0 0 3px ${C.ring}`

/** Hugeicons 도형을 CSS mask로 쓴다(색은 background-color). 선 두께는 components/icons와 같은 2. */
function icon(shapes: IconShapes, color = "black"): string {
  const body = shapes.map(([tag, { key: _, ...attrs }]) => {
    const text = Object.entries<string | number>({ ...attrs, strokeWidth: 2 })
      .map(([name, value]) => `${name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}="${value === "currentColor" ? color : value}"`)
    return `<${tag} ${text.join(" ")}/>`
  }).join("")
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">${body}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

const ICON = {
  success: icon(CheckmarkCircle02Icon),
  error: icon(CancelCircleIcon),
  /** 체크 표시와 라디오 점은 면 위에 바로 그리므로 색을 넣는다. */
  check: icon(Tick02Icon, "white"),
  chevron: icon(ArrowRight01Icon),
  notice: icon(Alert02Icon),
  info: icon(InformationCircleIcon),
  x: icon(Cancel01Icon),
}

const mask = (url: string) => `-webkit-mask: ${url} center / contain no-repeat; mask: ${url} center / contain no-repeat;`

/** 버튼 공통 모양(button.tsx default 크기). */
const BUTTON_FACE = `
  border-radius: ${R.control} !important; font: 500 ${fonts.body} !important; letter-spacing: -0.01em !important;
  box-shadow: none !important; text-shadow: none !important; outline: none !important; cursor: pointer;`
const BTN = `${BUTTON_FACE} height: 32px !important; min-width: 0 !important; padding: 0 12px !important; margin: 0 !important;`
const PRIMARY = `background: ${C.fg} !important; color: ${C.background} !important; border: 1px solid ${C.fg} !important;`
const OUTLINE = `background: ${C.field} !important; color: ${C.fg} !important; border: 1px solid transparent !important;`

// 표 위의 접이식 안내와 조건 줄. 내부 .a-content-hint는 문장 일부이므로 상자 규칙에서 제외한다.
export function listNoticeCss(view: string) {
  const root = `${view} .a-content-nav-tabs-box`
  const box = `${root} > .alert:is(.a-content-hint,.a-content-warn)`
  const settings = `${root} > .a-content-hint.alert-primary:not(.alert):has(> .btn-group select)`
  const toggle = `${box} > div:first-child > button.btn-xxs`
  const action = `${box} span.cursor-pointer[ng-click]`
  return `
${box}, ${settings} {
  color: ${C.fg} !important; font: 400 ${fonts.table} !important;
  background: ${C.infoBg} !important; padding: 8px 12px !important; margin: 0 0 8px !important;
  border: 0 !important; border-radius: ${R.control} !important;
}
${box}.a-content-warn { background: ${C.warningBg} !important; }
${box} > div:first-child { display: flex; align-items: center; gap: 8px; }
${box} > div:first-child::before {
  content: ""; flex: none; width: 16px; height: 16px; background: ${C.muted}; ${mask(ICON.info)}
}
${box}.a-content-warn > div:first-child::before { background: ${C.warningFg}; ${mask(ICON.notice)} }
${box} > div > label { font: 600 ${fonts.table} !important; margin: 0 !important; }
${box} > div > span[style*="font-size"] { font: ${fonts.table} !important; }
${box} span[style*="font-weight"], ${box} .text-warning, ${box}.a-content-warn span[style*="color:"] {
  font-weight: 600 !important; color: ${C.fg} !important;
}
${box} ul { margin: 0; }
${box} > div + div::after { content: ""; display: block; clear: both; }
${toggle}, ${action} {
  ${BUTTON_FACE} box-sizing: border-box; border: 0 !important; background: ${C.background} !important;
  color: ${C.fg} !important; height: 28px; padding: 0 8px !important;
  font: 500 ${fonts.label} !important; letter-spacing: normal !important;
}
${toggle} { flex: none; margin-left: auto !important; width: 28px; padding: 0 !important; }
${action} { display: inline-flex; align-items: center; margin: 0 0 0 8px !important; }
${action}.label { background: ${C.fg} !important; color: ${C.background} !important; }
${toggle}:focus-visible { box-shadow: ${FOCUS} !important; }
${toggle}:hover, ${action}:hover { background: ${C.fieldHover} !important; }
${action}.label:hover { background: ${C.primaryHover} !important; }
${settings} .text-size-base { font: ${fonts.table} !important; }
${settings} select {
  ${FIELD} background-color: ${C.background} !important; height: 32px !important;
  margin-left: 8px !important; padding: 0 8px !important;
}
${settings} select:focus { ${FIELD_FOCUS} }
`
}

export function overlayCss(sh: string): string {
  return `${toastCss(sh)}${sweetCss(sh)}${swal2Css(sh)}${modalCss(sh)}${nativeControlsCss(sh)}${listNoticeCss(`${sh} [data-whui-view="on"]`)}${nativeTableCss(sh, FONT)}${detailModalCss(sh)}${categoryDialogCss(sh)}${productFormCss(sh)}${productAddCss(sh)}${productToolsCss(sh)}`
}

// React로 옮기지 않은 ERP 양식. 원본의 표시 여부·폭·위치·이벤트는 그대로 두고 창과 같은 규칙을 쓴다.
function nativeControlsCss(sh: string) {
  const scope = `${sh} :is([ui-view^="main."], .modal-body, #whui-frame > [slot])`
  // 종류를 :is()로 묶으면 브라우저가 모든 요소에 규칙을 대 본다. 하나씩 풀어 쓰면 해당 클래스가 있는 요소만 본다.
  // :not(whui-none)은 묶어 쓸 때와 우선순위를 맞춘다.
  const each = (kinds: string[], rest: string) => (state = "") => kinds.map((kind) => `${scope} ${kind}${rest}${state}`).join(", ")
  // 새 버튼으로 바꿔 보이지 않는 원본은 건너뛴다. 옵션이 많은 상품에서는 수백 개다.
  // 원본이 배경 그림을 직접 넣은 버튼(상세페이지 만들기)은 글자도 흰색이라 배경을 바꾸지 않는다.
  const button = each(["button.btn", "a.btn", "input.btn", "span.defalut-btn", "button.label", ".grid-pagination-button:not(whui-none)"],
    `:where(:not([data-whui-replaced])):not(.btn-link,.close,.a-sidebar-btn,[contenteditable] *,.note-editor *,.ui-datepicker *,[style*="background: url"])`)
  const primary = (state = "") => button(`:is(.btn-primary,.btn-success,.btn-info,.a-btn-black,.current-page,[ng-click^="inqConfirm"])${state}`)
  const field = each(["input.form-control", "textarea.form-control", "select.form-control", ".select2-selection--single:not(whui-none)"],
    `:not(.select2-hidden-accessible,[type=checkbox],[type=radio],[type=file],[type=color],[contenteditable] *)`)
  const shown = ":not(.ng-hide,.hide)"
  const required = `th:has(> .ast${shown}), th:has(> .fa-asterisk${shown}), th div:has(> .fa-asterisk${shown})`
  const tabs = `${scope} .a-content-nav-tabs > li:not(.text)`
  return `
${button()} { ${BUTTON_FACE} ${OUTLINE} }
${button(":hover")} { background: ${C.fieldHover} !important; }
${button(":is(.btn-xs,.btn-xxs,.btn-xxxs,.grid-pagination-button)")} { font-size: ${fontSize.label} !important; line-height: 16px !important; }
${button(":is(.btn-danger,.a-btn-red,.btn-delete)")} { color: ${C.dangerFg} !important; background: ${C.dangerBg} !important; }
${primary()} { ${PRIMARY} }
${primary(":hover")} { background: ${C.primaryHover} !important; border-color: transparent !important; }
${button(":focus-visible")} { box-shadow: ${FOCUS} !important; }
${button(":is(:disabled,.disabled,[aria-disabled=true])")} { opacity: .5 !important; cursor: not-allowed; }
${field()} { ${FIELD} }
${field(":hover")} { background-color: ${C.fieldHover} !important; }
${field(":is(:focus,:focus-visible)")} { ${FIELD_FOCUS} }
${field(":is(.ng-invalid.ng-dirty,[aria-invalid=true])")} { background: ${C.dangerBg} !important; border-color: ${C.danger} !important; }
${field(":is(.ng-invalid.ng-dirty,[aria-invalid=true]):focus")} { outline-offset: 1px !important; box-shadow: none !important; }
${field(":disabled")} { opacity: .5 !important; }
${field("::placeholder")}, ${scope} .bootstrap-tagsinput > input::placeholder { color: ${C.muted} !important; opacity: 1 !important; }
/* 필수 항목: 앞의 별표 대신 이름 뒤에 빨간 점을 둔다. 표시 여부(ng-show)는 원본 별표를 따른다. */
${scope} th > .ast, ${scope} :is(th,th div) > .fa-asterisk { display: none !important; }
${scope} :is(${required})::after {
  content: ""; content: "" / "필수"; display: inline-block; width: 4px; height: 4px; margin-left: 4px;
  border-radius: 50%; background: ${C.danger}; vertical-align: middle;
}
${scope} input[type=radio] { accent-color: ${C.fg}; }
${scope} input[type=checkbox] { accent-color: ${C.fg}; }
${tabs}:has(> a) { background: transparent !important; border: 0 !important; padding: 0 !important; }
${tabs} > a { color: ${C.muted} !important; background: transparent !important; border: 0 !important;
  border-radius: 0 !important; font: 600 ${fonts.body} !important; padding: 8px 12px !important; }
${tabs} > a:hover { color: ${C.fg} !important; }
${tabs}.active > a { color: ${C.fg} !important; box-shadow: inset 0 -2px ${C.fg} !important; }
${tabs} > a span { color: ${C.muted} !important; }
`
}

/** 오른쪽 위 알림(PNotify). 쌓이는 위치·사라지는 시각·마우스를 올리면 멈추기는 ERP 그대로. */
function toastCss(sh: string): string {
  const n = `${sh} .ui-pnotify`
  const box = `${n} .ui-pnotify-container`
  return `
${n} { width: 360px !important; right: 20px !important; }
${box} {
  display: grid !important; grid-template-columns: 20px minmax(0, 1fr); column-gap: 12px; row-gap: 2px; align-items: start;
  position: relative !important; min-height: 0 !important; padding: 16px 40px 16px 16px !important;
  background: ${C.background} !important; color: ${C.fg} !important; border: 0 !important; border-radius: ${R.surface} !important;
  box-shadow: ${C.elev2} !important; font-family: ${FONT} !important; text-align: left !important;
}
${box} .ui-pnotify-icon { grid-column: 1; grid-row: 1 / span 2; float: none !important; width: 20px; height: 20px; margin: 0 !important; }
${box} .ui-pnotify-icon > span { display: none !important; }
${box} .ui-pnotify-icon::before { content: ""; display: block; width: 20px; height: 20px; background: ${C.info}; ${mask(ICON.info)} }
${box}.brighttheme-success .ui-pnotify-icon::before { background: ${C.success}; ${mask(ICON.success)} }
${box}.brighttheme-error .ui-pnotify-icon::before { background: ${C.danger}; ${mask(ICON.error)} }
${box}.brighttheme-notice .ui-pnotify-icon::before { background: ${C.warning}; ${mask(ICON.notice)} }
${box} .ui-pnotify-title {
  grid-column: 2; margin: 0 !important; padding: 0 !important; color: ${C.fg} !important;
  font: 600 ${fonts.body} !important; letter-spacing: -0.01em !important;
}
${box} .ui-pnotify-text {
  grid-column: 2; margin: 0 !important; padding: 0 !important; color: ${C.text} !important;
  font: ${fonts.table} !important; overflow-wrap: anywhere;
}
${box} .ui-pnotify-title:empty + .ui-pnotify-text { color: ${C.fg} !important; font-size: ${fontSize.body} !important; line-height: 20px !important; }
${box} .ui-pnotify-sticker { display: none !important; }
${box} .ui-pnotify-closer {
  position: absolute !important; top: 12px; right: 12px; float: none !important; margin: 0 !important; padding: 0 !important;
  width: 24px; height: 24px; border-radius: ${R.control};
}
/* ERP는 닫기 단추를 꺼 두었다(closer: false). 단추와 닫기 동작은 남아 있으니 마우스를 올리면 보인다. */
${n}:hover .ui-pnotify-closer { display: block !important; visibility: visible !important; }
${box} .ui-pnotify-closer:hover { background: ${C.accent}; }
${box} .ui-pnotify-closer > span { display: none !important; }
${box} .ui-pnotify-closer::before { content: ""; position: absolute; inset: 4px; background: ${C.muted}; ${mask(ICON.x)} }
`
}

/** 가운데 확인·안내 팝업(SweetAlert v1). 버튼·Enter·Esc 동작은 ERP 그대로. */
function sweetCss(sh: string): string {
  const s = `${sh} .sweet-alert`
  return `
${sh} .sweet-overlay { background: ${C.overlay} !important; }
${s} {
  left: 50% !important; top: 50% !important; margin: 0 !important; transform: translate(-50%, -50%);
  width: ${dialog.short} !important; max-width: calc(100vw - 48px) !important; max-height: calc(100vh - 48px); overflow: auto;
  padding: 24px !important; border: 0 !important; border-radius: ${R.surface} !important; background: ${C.background} !important;
  box-shadow: ${C.elev3} !important; text-align: left !important; font-family: ${FONT} !important;
}
${s}.showSweetAlert { animation: whui-pop 0.15s ease-out !important; }
${s}.hideSweetAlert { animation: none !important; }
@keyframes whui-pop { from { opacity: 0; transform: translate(-50%, -48%) scale(0.98); } to { opacity: 1; transform: translate(-50%, -50%); } }
${s} .sa-icon { display: none !important; }
${s} h2 {
  margin: 0 0 8px !important; padding: 0 !important; text-align: left !important; color: ${C.fg} !important;
  font: 600 ${fonts.title} !important; letter-spacing: -0.02em !important;
}
${s} h2:empty { display: none !important; }
${s} > p, ${s} .lead {
  margin: 0 !important; padding: 0 !important; text-align: left !important; color: ${C.text} !important;
  font: ${fonts.body} !important; overflow-wrap: anywhere;
}
${s} fieldset { margin: 0 !important; padding: 0 !important; border: 0 !important; }
${s} fieldset input { height: 32px !important; margin: 12px 0 0 !important; padding: 0 12px !important; ${FIELD} }
${s} fieldset input:focus { ${FIELD_FOCUS} }
${s} .sa-input-error { display: none !important; }
${s} .sa-error-container { margin: 0 !important; padding: 0 12px !important; background: ${C.dangerBg} !important; border-radius: ${R.control}; }
${s} .sa-error-container.show { margin-top: 8px !important; padding: 8px 12px !important; }
${s} .sa-error-container .icon { display: none !important; }
${s} .sa-error-container p { margin: 0 !important; color: ${C.dangerFg} !important; font: ${fonts.table} !important; }
${s} .sa-button-container { display: flex !important; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 8px; margin-top: 20px !important; }
${s} .sa-confirm-button-container { display: inline-flex !important; gap: 8px; margin: 0 !important; }
${s} .sa-button-container button, ${s} .divbutton { ${BTN} }
${s} .divbutton { line-height: 30px !important; /* grid4-ok: 32px 버튼의 위아래 테두리 1px를 뺀 값 */ }
${s} button.confirm, ${s} .divbutton { ${PRIMARY} }
${s} button.cancel { ${OUTLINE} }
${s} button.confirm:hover, ${s} .divbutton:hover { background: ${C.primaryHover} !important; border-color: transparent !important; }
${s} button.cancel:hover { background: ${C.fieldHover} !important; }
${s} button.confirm:focus, ${s} button:focus-visible, ${s} .divbutton:focus-visible { box-shadow: ${FOCUS} !important; }
`
}

/** 가운데 팝업(SweetAlert2). 버튼은 취소 · 확인 순서(오른쪽이 확인)로 둔다. */
function swal2Css(sh: string): string {
  const p = `${sh} .swal2-popup`
  return `
${sh} .swal2-container.swal2-backdrop-show { background: ${C.overlay} !important; }
${p} {
  width: ${dialog.short} !important; max-width: calc(100vw - 48px) !important; padding: 24px !important; border-radius: ${R.surface} !important;
  background: ${C.background} !important; border: 0 !important; box-shadow: ${C.elev3} !important; font-family: ${FONT} !important;
  text-align: left !important; grid-template-columns: minmax(0, 1fr) !important;
}
${p} .swal2-icon { display: none !important; }
${p} .swal2-title {
  margin: 0 0 8px !important; padding: 0 !important; text-align: left !important; color: ${C.fg} !important;
  font: 600 ${fonts.title} !important; letter-spacing: -0.02em !important;
}
${p} .swal2-html-container {
  margin: 0 !important; padding: 0 !important; text-align: left !important; color: ${C.text} !important;
  font: ${fonts.body} !important; overflow-wrap: anywhere;
}
${p} .swal2-input, ${p} .swal2-select, ${p} .swal2-textarea { margin: 12px 0 0 !important; padding: 0 12px !important; ${FIELD} }
${p} .swal2-input, ${p} .swal2-select { height: 32px !important; }
${p} .swal2-checkbox { margin: 12px 0 0 !important; justify-content: flex-start !important; background: none !important; font: ${fonts.body} !important; }
${p} .swal2-validation-message { margin: 8px 0 0 !important; background: ${C.dangerBg} !important; color: ${C.dangerFg} !important; border-radius: ${R.control}; font: ${fonts.table} !important; }
${p} .swal2-actions { flex-direction: row-reverse !important; justify-content: flex-start !important; gap: 8px; width: 100% !important; margin: 20px 0 0 !important; padding: 0 !important; }
${p} .swal2-actions button { ${BTN} }
${p} .swal2-confirm { ${PRIMARY} }
${p} .swal2-cancel, ${p} .swal2-deny { ${OUTLINE} }
${p} .swal2-confirm:hover { background: ${C.primaryHover} !important; border-color: transparent !important; }
${p} .swal2-cancel:hover, ${p} .swal2-deny:hover { background: ${C.fieldHover} !important; }
${p} .swal2-confirm:focus, ${p} .swal2-actions button:focus-visible { box-shadow: ${FOCUS} !important; }
${p} .swal2-close { color: ${C.muted} !important; box-shadow: none !important; }
`
}

// SweetAlert는 같은 DOM을 다시 열기도 한다. 한 번 열린 동안에는 사용자의 Tab 이동을 존중한다.
let focusedAction: HTMLButtonElement | undefined
export function syncAlertFocus(doc: Document) {
  const visible = (el: Element) => el.checkVisibility({ checkVisibilityCSS: true })
  const alerts = [...doc.querySelectorAll(".sweet-alert:not(.hideSweetAlert), .swal2-popup:not(.swal2-hide,.swal2-toast)")].filter(visible)
  const alert = alerts.length === 1 ? alerts[0] : undefined
  if (!alert) {
    focusedAction = undefined
    return
  }
  // 입력이나 여러 선택지가 있으면 ERP가 정한 순서를 따른다.
  if ([...alert.querySelectorAll("input, textarea, select, [contenteditable=true], .divbutton")].some(visible)) return
  const buttons = [...alert.querySelectorAll<HTMLButtonElement>("button.confirm, button.swal2-confirm")].filter(visible)
  const action = buttons.length === 1 ? buttons[0] : undefined
  if (!action || action === focusedAction || action.matches(":disabled, .disabled, [aria-disabled=true]")) return
  action.focus({ preventScroll: true })
  if (doc.activeElement === action) focusedAction = action
}

// 원본에 이름이 없는 작업 창만 보완한다. 제목이 늦게 들어오는 경우 다음 화면 갱신에서 연결한다.
const workModal = ".modal:not(.notice-modal-window)"
let titleSeq = 0
export function labelWorkModals() {
  for (const modal of document.querySelectorAll(`${workModal}.in, ${workModal}.show, ${workModal}.modal-open`)) {
    const header = modal.querySelector(".modal-header")
    if (!header || header.closest(".modal") !== modal) continue
    const title = header.querySelector<HTMLElement>(".modal-title, h1, h2, h3, h4, h5, h6")
    if (title?.textContent?.trim() && !modal.hasAttribute("aria-label") && !modal.hasAttribute("aria-labelledby")) {
      if (!title.id) title.id = `whui-modal-title-${++titleSeq}`
      modal.setAttribute("aria-labelledby", title.id)
    }
    const close = header.querySelector(".close:not([aria-label],[aria-labelledby],[title])")
    if (close && /^[×✕xX]?$/u.test(close.textContent?.trim() ?? "")) close.setAttribute("aria-label", "닫기")
  }
}

/** 원본 작업 창의 외곽. 본문 스크롤과 입력 양식의 배치는 ERP가 관리한다. */
function modalCss(sh: string): string {
  // 업무 탭에 그려진 등록 양식(data-whui-page)도 창과 같은 틀을 쓴다.
  const work = `${sh} :is(${workModal}, [data-whui-page]) .modal-content`
  const m = `${sh} :is(.modal, [data-whui-page])`
  const c = `${m} .modal-content`
  return `
${sh} .modal-backdrop { background-color: ${C.overlay} !important; }
${sh} .modal-backdrop.in { opacity: 1 !important; }
/* 작은 작업 창은 원래 폭을 유지하고, 좁은 화면에서도 양쪽에 16px을 남긴다. */
${sh} ${workModal} > .modal-dialog {
  box-sizing: border-box; min-width: 0 !important;
  max-width: min(${dialog.table}, calc(100% - 32px)) !important;
  margin-inline: auto !important;
}
${c} {
  border: 0 !important; border-radius: ${R.surface} !important; background: ${C.background} !important;
  box-shadow: ${C.elev3} !important; font-family: ${FONT} !important; color: ${C.fg};
}
/* 같은 창의 안쪽 양식만 장식을 벗긴다. 별도 .modal-dialog의 외곽은 유지한다. */
${work} .modal-content.modal-style:not(.modal-dialog, .modal-dialog > .modal-content) {
  border: 0 !important; box-shadow: none !important;
}
${work} .modal-header {
  box-sizing: border-box; padding: 8px 12px 8px 20px !important;
}
${work} .modal-header .close {
  width: 32px !important; height: 32px !important;
}
${work} .modal-header .close::before { inset: 8px; }
${work} .modal-header .close:focus-visible { outline: 2px solid ${C.ring}; outline-offset: 2px; }
${work} > .modal-body:not(.no-padding):not([style*="padding"]) { padding: 20px !important; }
/* 부분 수정 창은 안내와 전송 버튼이 한 행에 담겨 있다. */
${work} .modal-footer > .row:has(.work-EditProd, .work-EditProdAll) {
  flex: 1 1 100%; min-width: 0; margin-inline: 0;
}
${c} .modal-header {
  display: flex !important; align-items: center; gap: 8px; min-height: 52px; padding: 12px 12px 12px 20px !important;
  background: ${C.background} !important; color: ${C.fg} !important; border: 0 !important; border-bottom: 1px solid ${C.border} !important;
  border-radius: ${R.surface} ${R.surface} 0 0 !important;
}
${c} .modal-header::before, ${c} .modal-header::after { display: none !important; }
${c} .modal-header .modal-title {
  order: 0; flex: 1; min-width: 0; margin: 0 !important; color: ${C.fg} !important;
  font: 600 ${fonts.title} !important; letter-spacing: -0.02em !important;
}
${c} .modal-header .close {
  order: 1; position: relative; float: none !important; flex: none; width: 24px; height: 24px; margin: 0 0 0 auto !important; padding: 0 !important;
  border-radius: ${R.control}; font-size: 0 !important; color: transparent !important; opacity: 1 !important; text-shadow: none !important; background: none;
}
${c} .modal-header .close:hover { background: ${C.accent} !important; }
${c} .modal-header .close::before { content: ""; position: absolute; inset: 4px; background: ${C.muted}; ${mask(ICON.x)} }
${c} .modal-header .close > * { display: none !important; }
${c} .modal-body { font-family: ${FONT} !important; }
${c} .modal-footer {
  display: flex !important; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 8px;
  padding: 12px 20px !important; background: ${C.background} !important; border: 0 !important; border-top: 1px solid ${C.border} !important;
  border-radius: 0 0 ${R.surface} ${R.surface} !important;
}
${c} .modal-footer::before, ${c} .modal-footer::after { display: none !important; }
${c} .modal-footer .btn { ${BTN} }
${c} .modal-footer .btn + .btn { margin-left: 0 !important; }
${c} .modal-footer .btn-primary, ${c} .modal-footer .btn-success, ${c} .modal-footer .btn-info { ${PRIMARY} }
${c} .modal-footer .btn-default { ${OUTLINE} }
${c} .modal-footer .btn-primary:hover, ${c} .modal-footer .btn-success:hover, ${c} .modal-footer .btn-info:hover { background: ${C.primaryHover} !important; border-color: transparent !important; }
${c} .modal-footer .btn-default:hover { background: ${C.fieldHover} !important; }
${c} .modal-footer .btn:disabled, ${c} .modal-footer .btn.disabled { opacity: 0.5 !important; }
${c} .modal-footer .btn:focus-visible { box-shadow: ${FOCUS} !important; }
`
}

/** 우클릭 → E로 여는 주문·상품 상세. 원본 탭 전환, 표 열 너비, 편집기 내부 스타일은 유지한다. */
function detailModalCss(sh: string): string {
  // 창에 붙인 표시(detail-dialog.tsx)로 고른다. 여기서 자손을 :has()로 찾으면 창 안의 어떤 변화에도 전체 스타일을 다시 계산해,
  // 옵션이 많은 상품에서 매번 0.1초 가까이 멈춘다.
  const detail = `${sh} :is(${workModal} .modal-full > .modal-content > form, form[data-whui-rebuilt]) > .modal-content.style_b[data-whui-form]`
  const body = `${detail} > .modal-body`
  const tabs = `${body} > .nav-tabs-lg`
  const panel = `${body} > .box-content-tabon`
  const order = `${panel} .shipment-payment-form`
  const orderTable = `${order} .n-table-gmp-detail`
  const orderCell = `${orderTable} > tbody > tr > :is(th,td)`
  // 공통 입력칸 규칙보다 앞서도록 우선순위를 높인다.
  const orderLocked = `${orderTable} :is(input,textarea,select).form-control:is([readonly],:disabled):not(#whui-none):not(#whui-none)`
  const product = `${panel} .prodform_add`
  const formTable = `${product} :is(.table-p,.table-gmp)`
  const topRow = `${formTable} > :is(thead,tbody:first-child,colgroup + tbody) > tr[data-whui-top][data-whui-top]`
  /** 이름 칸과 입력 칸이 나란한 줄(열 제목만 있는 줄 제외). data-whui-* 표시는 form-marks.ts가 붙인다. */
  const labelled = `${product} .table-p > tbody > tr[data-whui-labelled]`
  const optionTable = `${product} #testRows`
  const optionScroll = `${product} div[style*="overflow-x: auto"]:has(> #testRows)`
  const names = (width: number) => `${optionTable}[data-whui-names="${width}px"] > * > tr`
  const nameCell = `:is(th,td)[ng-if="attr1"]`
  const skuCell = `:is(th,td):nth-child(4)[ng-if="sol_stock_auth"]`
  const pinned = `position: sticky; z-index: 5; left: 41px; /* grid4-ok: 표 테두리 1px + 체크 칸 40px */ box-shadow: 1px 0 ${C.border};`
  // 공통 입력칸 규칙(nativeControlsCss)은 #id가 든 :is() 때문에 우선순위가 높다. 이어 붙은 모서리만 그보다 앞서게 한다.
  const joined = `${product} .input-group:not(#whui-none)`
  const table = `${panel} .prodform_add .table-p`
  return `
${sh} [data-whui-replaced]:not(.modal-footer),
${sh} .modal-footer[data-whui-replaced] > button.btn { display: none !important; }
${sh} .modal-footer:not([data-whui-replaced]) > [data-whui-actions] { display: none !important; }
/* 드롭다운 원본. 필수 항목 검사가 포커스를 줄 수 있도록 없애지 않고 투명하게 둔다. */
${sh} select[data-whui-proxied]:not(#whui-none):not(#whui-none) {
  position: absolute !important; width: 1px !important; min-width: 0 !important; height: 1px !important; padding: 0 !important;
  border: 0 !important; opacity: 0 !important; pointer-events: none !important;
}
${detail} { border: 0 !important; box-shadow: none !important; }
${detail} > .modal-header .modal-title { padding: 0 !important; overflow-wrap: anywhere; }
${detail} > .modal-footer { margin: 0 !important; }
${tabs} {
  display: flex; padding: 0 !important; margin: 0 !important; overflow-x: auto; scrollbar-width: none;
  border: 0 !important; background: transparent !important;
}
${tabs}::before, ${tabs}::after { display: none !important; }
${tabs} > li { margin: 0 !important; border: 0 !important; background: transparent !important; }
${tabs} > li > a {
  margin: 0 !important; padding: 8px 12px !important; border: 0 !important; border-radius: 0 !important; white-space: nowrap;
  background: transparent !important; color: ${C.muted} !important; font: 600 ${fonts.body} !important;
}
${tabs} > li:not(.disabled) > a:hover { color: ${C.fg} !important; }
${tabs} > li.active > a { color: ${C.fg} !important; box-shadow: inset 0 -2px ${C.fg} !important; }
${tabs} > li > a:focus-visible { outline: 2px solid ${C.ring} !important; outline-offset: 0; }
${panel} { margin: 16px 0 0 !important; border: 0 !important; box-shadow: none !important; }
${panel} > .detail-mode-edit { padding: 0 !important; color: ${C.fg}; }
${table} { border-color: ${C.border} !important; }
${table} > :is(thead, tbody) > tr > :is(th, td) {
  padding: 12px 16px !important; border-color: ${C.border} !important;
  font-family: ${FONT}; font-size: ${fontSize.table}; line-height: 20px; overflow-wrap: anywhere;
}
${table} > :is(thead, tbody) > tr > th {
  background-color: ${C.field} !important; color: ${C.text}; font-weight: 600;
}
${table} .input-group-addon {
  padding: 8px 12px !important; background: ${C.field} !important; border-color: ${C.border} !important;
  color: ${C.text}; font: 500 ${fonts.table};
}
${order} h3.text-bold {
  margin: 0 0 8px !important; color: ${C.fg}; font: 600 ${fonts.title} !important;
}
/* 표마다 공용 표 모양(native-tables)의 카드가 있으므로 원본의 바깥 상자는 여백과 선을 비운다. */
${order} .alpha-grey.border-on {
  padding: 0 !important; margin: 0 0 24px !important; background: transparent !important; border: 0 !important;
}
${orderTable} { margin-bottom: 0 !important; }
${orderCell} { color: ${C.fg}; vertical-align: middle !important; text-align: left !important; white-space: normal !important; }
${orderTable} > tbody > tr > th > .icon-help { color: ${C.subtle} !important; }
${orderTable} :is(input,select).form-control { height: 32px !important; padding-block: 4px !important; }
${orderTable} .input-group-btn > .btn { height: 28px; vertical-align: middle; margin-left: 0 !important; margin-right: 4px; padding: 4px 8px !important; border-radius: ${R.control} !important; }
${orderTable} .input-group-btn > .btn[ptgui-zipcode] { ${BUTTON_FACE} ${OUTLINE} height: 32px; margin-left: 8px !important; padding: 4px 12px !important; }
${orderTable} .input-group-btn > .btn[ptgui-zipcode]:hover { background: ${C.fieldHover} !important; }
/* 추가 구매 옵션: 이름, 수량, 단위를 한 줄에 둔다. */
${orderTable} .form-inline { display: flex; align-items: center; gap: 8px; }
${orderTable} .form-inline > .form-control { margin: 0 !important; }
${orderTable} .form-inline > .form-control:first-of-type { flex: 1; min-width: 0; }
/* 고칠 수 없는 칸은 면 없이 글자만 둬 고칠 수 있는 칸과 구분한다. 글자의 시작점은 다른 값과 맞춘다. */
${orderLocked} { padding-inline: 0 !important; background: transparent !important; color: ${C.fg} !important; opacity: 1 !important; box-shadow: none !important; border-color: transparent !important; }
${orderLocked}::placeholder { color: transparent !important; }
/* 발송이 끝나 고칠 수 없다는 안내 */
${panel} > .detail-mode-edit > p.text-red {
  margin: 0 0 16px !important; padding: 8px 12px; border-radius: ${R.control}; background: ${C.dangerBg}; color: ${C.dangerFg} !important;
  font: 500 ${fonts.table};
}
${orderTable}:is(.mt-15,.mt-20) { margin-top: 16px !important; }
${order} .btn-link.pt-5 {
  color: ${C.infoFg} !important; padding: 4px 8px !important; border-radius: ${R.control}; font: 500 ${fonts.table};
}
${order} .btn-link.pt-5:hover { background: ${C.infoBg} !important; }
/* 긴 양식에서도 탭을 유지한다. 메모·로그를 열면 같은 호스트에 본문까지 들어간다. */
${body}:has(> .box-content-tabon) {
  scroll-padding-top: 64px;
}
/* 탭마다 내용 길이가 달라도 하단 버튼이 움직이지 않도록 ERP의 최대 높이와 같은 높이를 유지한다. */
${body} { min-height: calc(100vh - 200px); }
/* 이전 주문을 고르기 전의 빈 미리보기 상자 */
${order} #preOrder-detail-box:not(:has(.order-detail-summary)) { display: none; }
${body}:has(> .box-content-tabon:not([data-whui-replaced])) > [data-whui-detail-tabs] {
  position: sticky; top: -20px; z-index: 10; /* 본문의 위 여백 20px까지 덮는다 */ background: ${C.background};
  padding-block: 8px; margin-block: -8px;
}
/* 상품 매칭 표는 열 제목도 tbody 안에 있다. */
${product} .table-gmp,
${product} .table-gmp > :is(thead,tbody) > tr > :is(th,td) {
  border-color: ${C.border} !important; line-height: 20px !important;
}
${product} .table-gmp > :is(thead,tbody) > tr > th {
  background: ${C.field} !important; color: ${C.text} !important;
  font: 600 ${fonts.label} !important; padding: 8px 4px !important;
}
${product} :is(.icon-help,.pui-sync,.icon-pencil5),
${product} :is(.icon-help,.pui-sync,.icon-pencil5)::before { color: ${C.subtle} !important; }
${product} .table-gmp > tbody > tr > td { padding: 4px 8px !important; }
${product} .table-gmp > tbody > tr:hover > td { background-color: ${C.field}; }
/* 입력칸·단위·버튼 높이는 공통 컨트롤과 같은 32px. */
${product} :is(input,select).form-control, ${product} .input-group > .input-group-btn > .btn {
  height: 32px !important; padding-block: 4px !important;
}
/* 단위와 입력칸을 한 칸처럼 잇는다. */
${product} .input-group > .input-group-addon {
  box-sizing: border-box; height: 32px; padding: 0 12px !important; border: 0 !important; border-radius: 0 ${R.control} ${R.control} 0 !important;
}
${product} .input-group > .input-group-addon:first-child { border-radius: ${R.control} 0 0 ${R.control} !important; }
${joined} > .input-group-addon:first-child ~ .form-control { border-top-left-radius: 0 !important; border-bottom-left-radius: 0 !important; }
${joined}[data-whui-suffixed] > .form-control { border-top-right-radius: 0 !important; border-bottom-right-radius: 0 !important; }
${product} .input-group > .col-xs-auto > .help-block { margin-block: 4px; }
/* 입력칸 옆 버튼. 옵션 표 안은 칸이 좁아 4px만 띄운다. */
${product} .input-group > .form-control ~ .input-group-btn:has(> .btn) { padding-left: 8px; }
${product} .input-group > .input-group-btn:first-child:has(> .form-control) { padding-right: 8px; }
${product} .table-gmp .input-group > .form-control ~ .input-group-btn:has(> .btn) { padding-left: 4px; }
/* 체크·라디오는 글자와 가운데를 맞춘다. 표시 방식은 ng-hide가 관리하므로 label의 display는 바꾸지 않는다. */
${product} :is(.radio-inline,.checkbox-inline) { padding-left: 0 !important; }
${product} :is(.radio-inline,.checkbox-inline) + :is(.radio-inline,.checkbox-inline) { margin-left: 16px !important; }
${product} :is(.radio-inline,.checkbox-inline) > input:is([type=checkbox],[type=radio]) {
  display: inline-block; vertical-align: -3px; position: static !important; float: none !important; margin: 0 8px 0 0 !important;
}
/* 접기 버튼만 있는 줄을 오른쪽에 띄워 다음 내용과 같은 줄에 둔다. */
${product} .table-p td > div[style*="height: 30px"]:first-child:has(> div:only-child > .btn-link) { float: right; margin: 4px 0 0 8px; /* grid4-ok: 원본 인라인 스타일을 찾는 선택자 */ }
/* 칸을 고를 때는 태그(th, td)를 꼭 적는다. "> *"나 "> :first-child"로 끝나면 줄에 마우스가 오갈 때마다 줄 안의 모든 요소를 다시 계산한다.
   양식 표와 옵션 표의 외곽을 상자와 같은 모서리로 둔다. 합쳐진 테두리는 둥글게 할 수 없어 바깥 선은 표가, 안쪽 선은 칸이 그린다.
   칸이 모자란 줄(단위 가격) 위에서는 윗줄이 아래 선을 그린다. */
${formTable} { border-collapse: separate !important; border-spacing: 0; border: 1px solid ${C.border} !important; border-radius: ${R.surface}; }
${formTable} > :is(thead,tbody) > tr > :is(th,td) { border-width: 1px 0 0 1px !important; border-style: solid !important; border-color: ${C.border} !important; }
${formTable} > tbody > tr[data-whui-short-next] > :is(th,td):nth-child(n + 3) { box-shadow: 0 1px ${C.border}; }
${formTable} > :is(thead,tbody) > tr > :is(th,td):first-child { border-left-width: 0 !important; }
${topRow} > :is(th,td) { border-top-width: 0 !important; }
${topRow} > :is(th,td):first-child { border-top-left-radius: 11px; }
${topRow} > :is(th,td):last-child { border-top-right-radius: 11px; }
${formTable} > tbody:last-child > tr[data-whui-bottom][data-whui-bottom] > :is(th,td):first-child { border-bottom-left-radius: 11px; }
${product} .row.border-on { border: 1px solid ${C.border} !important; border-radius: ${R.surface}; }
${product} span.defalut-btn { box-sizing: border-box; height: 32px; padding: 4px 12px !important; } /* 원본 클래스 이름의 철자 그대로 */
${product} .btn[style*="background: url"] { border-radius: ${R.control} !important; }
${product} .table-gmp .thumbnail { border-radius: ${R.control} !important; }
${product} .table-p td > .input-group ~ br:is(:last-child,:has(+ br:last-child)) { display: none; }
/* 옵션명이 하나면 옵션값 칸을 넓혀 긴 값도 읽을 수 있게 한다. */
${optionTable}[data-whui-names="230px"] > colgroup > col[ng-if="attr1"] { width: 360px; }
/* 조합형 옵션 표를 옆으로 밀어도 체크 칸과 옵션명을 남긴다. 옵션명은 한 칸에 230px씩 붙는다. 고정 폭이 표 폭의 절반을 넘으면
   (두 개는 좁은 화면, 세 개부터는 항상) 대신 SKU코드를 고정한다. */
${optionTable} > * > tr > :is(th,td):first-child { position: sticky; z-index: 5; left: 1px; box-shadow: -1px 0 ${C.border}, 1px 0 ${C.border}; }
${names(230)} > ${nameCell}, ${optionTable}:not([data-whui-names="230px"]) > * > tr > ${skuCell} { ${pinned} }
@media (min-width: 1400px) {
  ${names(460)} > ${nameCell} { ${pinned} }
  ${names(460)} > ${skuCell} { position: static; box-shadow: none; }
}
${optionTable} > tbody > tr:not(.duplicate-option-row, :hover) > td { background-color: ${C.background}; }
${optionTable} > tbody > tr.duplicate-option-row > td { background-color: ${C.dangerBg}; }
/* 표 아래 버튼도 표 전체 폭 안에서 왼쪽에 머문다. */
${optionScroll} { display: grid; grid-template-columns: minmax(100%, max-content); }
${optionScroll} > .mt-10 { position: sticky; left: 0; justify-self: start; }
/* 인증정보의 회색 상자는 입력칸과 같은 색이라 바탕을 비운다. */
${product} .p-10.grey:has(.form-control) { background: transparent !important; }
/* 라벨 칸은 면과 세로선 없이 글자만 두고, 32px 컨트롤이 있는 줄에서는 첫 줄을 그 가운데에 맞춘다. */
${labelled} > :is(th,td) { border-left-width: 0 !important; }
${labelled} > th { background: transparent !important; }
${labelled}[data-whui-labelled=control] > th { padding-top: 18px !important; /* grid4-ok: 칸 여백 12px + (32 - 20) / 2 */ }
${labelled} > td > .radio-list :is(.radio-inline,.checkbox-inline), ${labelled} > td .checkbox.pt-8 { line-height: 32px; }
${labelled} > td .checkbox.pt-8 { padding-top: 0 !important; margin-top: 0; min-height: 32px; }
${product} .border-top.border-top-grey-100 { border: 0 !important; margin-top: 4px !important; padding: 0 !important; }
/* 기타 상세설명 접이식 상자 */
${product} .p-10.grey:not(:has(.form-control)) { background: transparent !important; padding: 0 !important; color: ${C.fg}; font: 600 ${fonts.body}; letter-spacing: -0.01em; }
${product} .box-content > .panel { border: 1px solid ${C.border} !important; border-radius: ${R.surface} !important; margin-bottom: 8px !important; box-shadow: none !important; overflow: hidden; }
${product} .box-content > .panel > .accordion-control-g > .row { border-color: ${C.border} !important; color: ${C.fg}; font: 500 ${fonts.table}; }
${product} .box-content > .panel > .accordion-control-g:last-child > .row:last-child { border-bottom: 0 !important; }
${product} .accordion-control-g[href] .col-xs-8::before {
  content: ""; display: inline-block; width: 16px; height: 16px; margin-right: 8px; vertical-align: -3px;
  background: ${C.muted}; ${mask(ICON.chevron)} transition: transform .15s;
}
${product} .panel[data-whui-open] > .accordion-control-g .col-xs-8::before { transform: rotate(90deg); }
${product} .box-content > .panel > .accordion-control-g > .row:hover { background: ${C.field} !important; }
${product} .help-block:not(.text-danger,.has-error *), ${product} .text-muted { color: ${C.muted}; }
/* 키워드 자동완성과 삭제 이벤트는 기존 플러그인에서 처리한다. */
${product} .bootstrap-tagsinput {
  background: ${C.field} !important; border: 1px solid transparent !important; border-radius: ${R.control} !important;
  padding: 3px 0 0 3px !important; min-height: 32px; box-shadow: none !important;
}
${product} .bootstrap-tagsinput:focus-within { ${FIELD_FOCUS} }
${product} .bootstrap-tagsinput > :is(.tag,input) {
  box-sizing: border-box; margin: 0 4px 3px 0 !important; padding: 2px 8px !important;
  font: 500 ${fonts.table} !important; color: ${C.fg} !important;
}
${product} .bootstrap-tagsinput > input { height: 24px !important; max-width: calc(100% - 4px); }
${product} .bootstrap-tagsinput > .tag {
  background: ${C.background} !important; padding-right: 28px !important; border-radius: ${R.tag} !important;
  max-width: calc(100% - 4px); overflow-wrap: anywhere;
}
${product} .bootstrap-tagsinput > .tag [data-role=remove] {
  inset: 50% 4px auto auto !important; margin: 0 !important; transform: translateY(-50%);
  width: 20px; height: 20px; line-height: 20px; text-align: center; color: ${C.muted} !important;
}
${product} .bootstrap-tagsinput > .tag [data-role=remove]::after { color: inherit !important; }
${product} .bootstrap-tagsinput > .tag [data-role=remove]:hover { color: ${C.fg} !important; background: ${C.accent}; }
/* 상품의 체크·라디오 입력은 ng-model과 label 연결을 유지한다. */
${product} input:is([type=checkbox], [type=radio]):not(.cke *) {
  appearance: none; box-sizing: border-box; width: 16px !important; height: 16px !important; vertical-align: middle; cursor: pointer;
  border: 1px solid ${C.input} !important; border-radius: ${R.tag}; background: ${C.background} center / 12px no-repeat !important;
}
${product} input[type=radio]:not(.cke *) { border-radius: 50%; }
${product} input[type=checkbox]:checked:not(.cke *) { border-color: ${C.fg} !important; background-color: ${C.fg} !important; background-image: ${ICON.check} !important; }
${product} input[type=radio]:checked:not(.cke *) { border-color: ${C.fg} !important; background: radial-gradient(circle, ${C.fg} 4px, transparent 4.5px) !important; }
${product} input:is([type=checkbox], [type=radio]):disabled:not(.cke *) { opacity: .5; cursor: not-allowed; }
${product} input:is([type=checkbox], [type=radio]):focus-visible {
  outline: 2px solid ${C.ring}; outline-offset: 2px;
}
${product} :is(.radio-inline, .checkbox-inline) { line-height: 24px; }
${product} .row:has(> .default-imgbox) { margin-inline: 0 !important; }
${product} .default-imgbox { padding-inline: 0 !important; }
${product} .default-imgbox > .subimgbox:not(.ui-sortable-helper) {
  margin: 0 8px 8px 0 !important; padding: 0 !important;
}
${product} .subimgbox-p .thumbnail {
  margin: 0 !important; padding: 4px !important; border: 1px solid ${C.border} !important;
  border-radius: ${R.surface} !important; background-color: ${C.background} !important; box-shadow: none !important;
}
${product} .subimgbox-p.is-empty .thumbnail {
  border-style: dashed !important; background-color: ${C.field} !important;
}
${product} .subimgbox-p .thumbnail:hover { border-color: ${C.info} !important; }
${product} .cke_chrome { border: 1px solid ${C.border} !important; border-radius: ${R.surface}; box-shadow: none !important; }
${product} .cke_top { background: ${C.field} !important; border-bottom-color: ${C.border} !important; }
${product} > .alert-info {
  margin: 0 0 16px !important; padding: 12px 16px !important; border-radius: ${R.surface};
  border: 1px solid ${C.infoLine} !important; background: ${C.infoBg} !important;
  color: ${C.infoFg} !important; font: 400 ${fonts.table};
}
${product} > .alert-info > .alert-heading { margin: 0 0 4px; color: inherit; font: 600 ${fonts.body}; }
`
}
