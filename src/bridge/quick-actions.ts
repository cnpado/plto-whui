/*
 * ERP 위쪽 헤더(숨김)의 「퀵수집」「퀵등록」 버튼. 누르면 ERP 원래 버튼을 누른다.
 * 계정에 따라 ERP가 숨기거나 만들지 않은 버튼은 빼고, 누를 때마다 버튼을 다시 찾는다(ERP가 헤더를 다시 그릴 수 있다).
 */
const SELECTORS = {
  collect: "#navbarHeight .btn-quick-collect",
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
