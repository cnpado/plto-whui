import { test } from "node:test"
import assert from "node:assert/strict"
import { isRefreshKey, refreshAge, ResultClock, manualRefresh, beforeRefresh } from "./table-refresh"
import { go, type MenuItem } from "./erp-shell"

test("같은 결과의 재표시, 로딩 및 응답 실패는 갱신 시각을 바꾸지 않는다", () => {
  const clock = new ResultClock()
  const first = [1]
  assert.equal(clock.observe([], true, 1), 0)
  assert.equal(clock.observe(first, false, 2), 2)
  assert.equal(clock.observe(first, false, 3), 2)
  assert.equal(clock.observe([], true, 4), 2)
  assert.equal(clock.observe(first, false, 5), 2)
  assert.equal(clock.observe(null, false, 6), 2)
  assert.equal(clock.observe([], false, 7), 7)
  assert.equal(new ResultClock().at, 0)
})

test("5분과 30분 경계 및 재조회 후 표시", () => {
  const age = (m: number) => refreshAge(100, 100 + m * 60000)
  assert.equal(age(4.999), null)
  assert.deepEqual(age(5), { text: "5분 전 갱신", urgent: false })
  assert.equal(age(29.999)?.urgent, false)
  assert.equal(age(30)?.urgent, true)
  assert.equal(age(60)?.text, "1시간 전 갱신")
  assert.equal(age(0), null)
  assert.equal(refreshAge(0, Date.now()), null)
})

test("단독 F5만 처리하고 수정 중인 화면은 갱신하지 않는다", () => {
  const key = (props = {}) => isRefreshKey({key: "F5", ...props} as KeyboardEvent)
  assert.equal(key(), true)
  for (const prop of ["ctrlKey", "shiftKey", "metaKey", "altKey", "defaultPrevented"]) {
    assert.equal(key({[prop]: true}), false)
  }
  assert.equal(key({key:"r"}), false)
  const view = Object.assign(new EventTarget(), {isConnected: true}) as HTMLElement
  let count = 0
  view.addEventListener(beforeRefresh, e => e.preventDefault(), {once:true})
  manualRefresh(view, () => count++)
  assert.equal(count, 0)
  manualRefresh(view, () => count++)
  assert.equal(count, 1)
})

test("열린 화면은 원본 상단 탭으로, 닫힌 화면과 첫 진입은 메뉴로 이동", () => {
  const calls: string[] = []
  let mounted = true
  const item: MenuItem = {label: "신규주문", badge: null, state: "main.order_shipment_order_list", anchor: {click() { calls.push("menu") }} as HTMLElement}
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document")
  Object.defineProperty(globalThis, "document", {configurable:true, value:{
    querySelector(selector: string) {
      if (selector.includes('[ui-view="main.order_shipment_order_list"]')) return mounted ? {} : null
      if (selector.includes('[tab-id="tab_order_shipment_order_list"]')) return {click: () => calls.push("tab")}
      return null
    }
  }})
  try {
    go(item)
    go(item, true)
    mounted = false
    go(item)
    assert.deepEqual(calls, ["tab","menu","menu"])
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous)
    else Reflect.deleteProperty(globalThis, "document")
  }
})
