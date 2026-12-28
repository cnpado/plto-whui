/*
 * ERP 전체 틀(왼쪽 메뉴·현재 화면) 어댑터.
 *
 * 새 왼쪽 레일과 ☰ 메뉴는 ERP가 이미 그려 둔 왼쪽 메뉴(.a-sidebar .a-sidebar-ul)를 읽어서 다시 그린다.
 * 권한·솔루션 종류에 따라 ERP가 숨긴 항목은 그대로 빠지고, 누르면 ERP 원래 링크를 누른다(mainlink: 탭 열기·이동).
 */

import { memoMember } from "./memo-account"
import { orderListStates } from "./order-navigation"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

export interface MenuItem {
  label: string
  /** 「작업 관리 0」 같은 끝 숫자(진행 중 작업 수 등) */
  badge: string | null
  tabCount?: string | null
  /** 이동할 ERP 화면 이름(main.xxx). 결제 요청처럼 화면이 아닌 동작이면 null */
  state: string | null
  anchor: HTMLElement
}

export interface MenuSection {
  /** ERP test-id (navi-order …) */
  key: string
  /** 레일 글자 (주문, 문의 …) */
  label: string
  /** ☰ 메뉴 제목 (주문 관리 …) */
  title: string
  items: MenuItem[]
  /** 하위 메뉴 없이 바로 이동하는 항목(문의) */
  direct: MenuItem | null
}

const visible = (el: Element) => !el.classList.contains("ng-hide") && getComputedStyle(el).display !== "none"
const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim()
const stateOf = (el: Element) => el.getAttribute("ng-click")?.match(/mainlink\(\s*'([\w.]+)'/)?.[1] ?? null

/** 메뉴 건수가 없으면 이미 열린 목록의 조회 건수만 사용한다. 별도 조회는 하지 않는다. */
function viewCounts() {
  const counts = new Map<string, string>()
  const ng = (window as Any).angular
  if (!ng) return counts
  for (const view of document.querySelectorAll<HTMLElement>('[ui-view^="main."]')) {
    const state = view.getAttribute("ui-view")!
    for (const el of view.querySelectorAll("pa-ui-grid > .ui-grid")) {
      if (el.closest(".modal, [role=dialog]")) continue
      try {
        const grid = ng.element(el).controller("uiGrid")?.grid
        const total = grid?.appScope?.$parent?.searchData?.totalCount ?? grid?.options?.totalItems
        if (total != null && total !== "" && Number.isSafeInteger(Number(total)) && Number(total) >= 0) {
          counts.set(state, String(total))
          break
        }
      } catch { /* ERP가 화면을 교체하는 중 */ }
    }
  }
  return counts
}

/** 업무 탭 숫자는 처리할 일이 있는 화면만 둔다: 주문·문의는 조회 건수, 작업 관리는 진행 중인 작업 수. */
export function tabCountOf(state: string | null, badge: string, counts: Map<string, string>): string | null {
  if (state === "main.work") return Number(badge) > 0 ? badge : null
  if (!state || !(orderListStates.has(state) || state === "main.order_customer_inquiry_list")) return null
  return badge || counts.get(state) || null
}

function itemOf(a: HTMLElement, counts: Map<string, string>): MenuItem | null {
  const t = text(a)
  if (!t) return null
  const badge = text(a.querySelector(".badge"))
  const suffix = badge && /^[0-9,]+$/.test(badge) && t.endsWith(badge) ? badge : ""
  const m = t.match(/^(.*?)(?:\s+|\s*[(])([\d,]+)\)?$/)
  const state = stateOf(a)
  const label = m?.[1] ?? (suffix ? t.slice(0, -suffix.length).trim() : t)
  const count = (m?.[2] ?? suffix).replaceAll(",", "")
  return { label, badge: count || null, tabCount: tabCountOf(state, count, counts), state, anchor: a }
}

/** ERP 왼쪽 메뉴를 읽는다. 메뉴가 아직 없으면 null. */
export function readMenu(): MenuSection[] | null {
  const ul = document.querySelector(".a-sidebar .a-sidebar-ul")
  if (!ul) return null
  const out: MenuSection[] = []
  const counts = viewCounts()
  for (const li of Array.from(ul.children)) {
    if (!visible(li)) continue
    const a = li.querySelector<HTMLElement>(":scope > a")
    if (!a) continue
    const label = text(a)
    if (!label) continue
    const sub = li.querySelector(":scope > ul.dropdown-menu")
    const items: MenuItem[] = []
    if (sub) {
      for (const s of Array.from(sub.children)) {
        if (!visible(s) || s.classList.contains("lnb-panel-header")) continue
        const sa = s.querySelector<HTMLElement>(":scope > a")
        const it = sa && itemOf(sa, counts)
        if (it) items.push(it)
      }
    }
    const header = sub?.querySelector(":scope > .lnb-panel-header")
    out.push({
      key: a.getAttribute("test-id") ?? label,
      label: label.replace(/\s+/g, ""),
      title: text(header) || label,
      items,
      direct: items.length ? null : itemOf(a, counts),
    })
  }
  return out.length ? out : null
}

export function injector(): Any {
  const ng = (window as Any).angular
  return ng?.element(document.body).injector?.()
}

function titleText(raw: string) {
  if (!/[<&]/.test(raw)) return raw.trim()
  return new DOMParser().parseFromString(raw, "text/html").body.textContent?.trim() ?? ""
}

/** 지금 화면 이름(main.order_shipment_order_list …)과 제목. */
export function currentState(): { name: string; title: string } {
  try {
    const $state = injector()?.get("$state")
    const cur = $state?.current
    const raw = String(cur?.data?.pageTitle ?? "")
    return { name: String(cur?.name ?? ""), title: titleText(raw) }
  } catch {
    return { name: "", title: "" }
  }
}

/** 저장된 탭 제목만 있고 화면이 아직 없는 경우는 첫 조회가 필요하다. */
export function openErpTab(state: string) {
  if (!/^main\.\w+$/.test(state)) return null
  const view = document.querySelector(`.content-wrapper-main [ui-view="${state}"]`)
  if (!view) return null
  const id = "tab_" + state.slice(5)
  return document.querySelector<HTMLElement>(`.chrome-tabs .chrome-tab[tab-id="${id}"] .chrome-tab-title`)
}

/** 원래 메뉴는 이미 열린 목록도 다시 조회한다. 활성화만 할 때는 ERP 탭을 누른다. */
export function go(item: MenuItem, reopen = false) {
  const tab = item.state && !reopen ? openErpTab(item.state) : null
  if (tab) tab.click()
  else item.anchor.click()
}

/** 지금 화면이 속한 메뉴 묶음. */
export function activeSection(menu: MenuSection[], state: string): MenuSection | null {
  return menu.find((s) => s.direct?.state === state || s.items.some((i) => i.state === state)) ?? null
}

/** 이 화면을 여는 ERP 왼쪽 메뉴 링크(mainlink). 메뉴에 없는 화면이면 null. */
export function menuLinkFor(state: string): HTMLElement | null {
  return Array.from(document.querySelectorAll<HTMLElement>(".a-sidebar [ng-click*='mainlink']")).find((a) => stateOf(a) === state) ?? null
}

/** ERP가 이 화면의 탭 화면(ui-view)을 만들었는지. 그리는 중인 빈 자리({{row.sref}})와 홈 iframe도 만든 것으로 본다. */
export function hasErpView(state: string): boolean {
  const wrap = document.querySelector(".content-wrapper.content-wrapper-main")
  if (!wrap) return true
  if (wrap.querySelector(`[ui-view="${CSS.escape(state)}"], [ui-view*="{{"]`)) return true
  const home = document.getElementById("lite-home-iframe-host")
  return !!home && home.getClientRects().length > 0
}

/** 지금 보이는 ERP 탭 화면(ui-view). */
export function activeView(): HTMLElement | null {
  return (
    Array.from(document.querySelectorAll<HTMLElement>('[ui-view^="main."]')).find((v) => !v.classList.contains("ng-hide") && v.getClientRects().length > 0) ??
    null
  )
}

/** ERP 화면 이름의 제목(신규 주문 …). */
export function stateTitle(name: string): string {
  try {
    const raw = String(injector()?.get("$state")?.get(name)?.data?.pageTitle ?? "")
    return titleText(raw)
  } catch {
    return ""
  }
}

/**
 * 화면 전환 알림(ui-router $stateChange*). 누르는 순간(start) 갈 화면 이름을 알 수 있어,
 * ERP가 옛 화면을 지우기 전에 머리말 제목을 바꾸고 자리표시를 보일 수 있다. 붙였으면 true.
 */
export type NavigationPhase = "start" | "end" | "error" | "missing" | "cancel"

export function onStateChange(cb: (phase: NavigationPhase, to: string, status?: number) => void): boolean {
  try {
    const root = injector()?.get("$rootScope")
    if (!root?.$on) return false
    root.$on("$stateChangeStart", (_e: unknown, to: Any) => cb("start", String(to?.name ?? "")))
    root.$on("$stateChangeSuccess", (_e: unknown, to: Any) => cb("end", String(to?.name ?? "")))
    root.$on("$stateChangeError", (_e: unknown, to: Any, _params: unknown, _from: unknown, _fromParams: unknown, error: Any) => {
      // 오류 본문에는 요청 내용이 들어 있을 수 있어 상태 코드만 전달한다.
      const response = error?.response ?? error
      // Angular는 사용자가 직접 취소한 요청에도 네트워크 오류와 같은 -1을 쓴다.
      if (response?.xhrStatus === "abort") return cb("cancel", String(to?.name ?? ""))
      const status = response?.status
      cb("error", String(to?.name ?? ""), Number.isInteger(status) ? status : undefined)
    })
    root.$on("$stateNotFound", (_e: unknown, redirect: Any) => cb("missing", String(redirect?.to?.name ?? redirect?.to ?? "")))
    return true
  } catch {
    return false
  }
}

/** ERP가 지금 화면을 바꾸는 중인지(막힌 전환은 곧 false가 된다). */
export function transitioning(): boolean {
  try {
    return !!injector()?.get("$state")?.transition
  } catch {
    return false
  }
}

/** 공동 메모를 사용하는 회사의 로그인 정보만 전달한다. */
export function memoIdentity() {
  try {
    return memoMember(injector()?.get("userInfo")?.user)
  } catch { return }
}

export function workTabKey(scope: "tabs" | "columns" | "sellers" = "tabs"): string | null {
  try {
    const user = injector()?.get("userInfo")?.user
    const ids = [user?.sol_no, user?.user_m_no]
    return ids.every(id => Number.isSafeInteger(id) && id > 0) ? "whui:" + scope + ":1:" + ids.join(":") : null
  } catch {
    return null
  }
}
