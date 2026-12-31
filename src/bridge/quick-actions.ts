/*
 * ERP 위쪽 헤더(숨김)의 「퀵수집」「퀵등록」 버튼과 퀵수집 옆 설정(톱니바퀴) 버튼. 누르면 ERP 원래 버튼을 누른다.
 * 퀵수집은 이 브라우저에 저장한 항목이 있으면 ERP가 창 없이 바로 수집한다. 저장한 항목은 설정 버튼으로만 바꿀 수 있다.
 * 계정에 따라 ERP가 숨기거나 만들지 않은 버튼은 빼고, 누를 때마다 버튼을 다시 찾는다(ERP가 헤더를 다시 그릴 수 있다).
 */
const SELECTORS = {
  collect: "#navbarHeight .btn-quick-collect",
  setup: "#navbarHeight .btn-quick-collect ~ .btn-setting",
  add: "#navbarHeight .btn-quick-add",
} as const

export type QuickAction = keyof typeof SELECTORS

/** ready: 바로 쓸 수 있음, off: ERP가 흐리게 표시(누르면 ERP가 처리), disabled: 누를 수 없음 */
export type QuickState = "ready" | "off" | "disabled"

type ButtonLike = Pick<HTMLButtonElement, "disabled" | "closest" | "classList">

/** ERP 버튼의 상태. 없거나 ERP가 숨겼으면 null. */
export function quickState(el: ButtonLike | null): QuickState | null {
  if (!el || el.closest(".ng-hide,[hidden]")) return null
  if (el.disabled) return "disabled"
  return el.classList.contains("btn-disabled") ? "off" : "ready"
}

const find = (action: QuickAction) => document.querySelector<HTMLButtonElement>(SELECTORS[action])

export const readQuick = (action: QuickAction) => quickState(find(action))

export function runQuick(action: QuickAction) {
  const el = find(action)
  const state = quickState(el)
  if (el && state && state !== "disabled") el.click()
}

export function isCollectKey(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey" | "defaultPrevented">) {
  return e.key === "F10" && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && !e.defaultPrevented
}

export function erpDialogOpen() {
  const native = document.querySelectorAll(".modal, .sweet-alert, .swal2-popup")
  return Array.from(native).some(el => el.checkVisibility({ checkVisibilityCSS: true }))
}

/** ERP 작업 창·확인 팝업이나 새 화면의 모달이 떠 있는지. 그 위에서 단축키로 다른 작업을 시작하지 않는다. */
export function dialogOpen() {
  if (erpDialogOpen()) return true
  const own = 'dialog[open], [aria-modal="true"]'
  return Array.from(document.querySelectorAll("*")).some(el => el.shadowRoot?.querySelector(own))
}
