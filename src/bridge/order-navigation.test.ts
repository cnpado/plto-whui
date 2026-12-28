import { test } from "node:test"
import assert from "node:assert/strict"
import { onStateChange } from "./erp-shell"
import { OrderNavigation } from "./order-navigation"

const delivery = "main.order_shipment_delivery_list"
const fulfillment = "main.order_shipment_fulfillment_order_list"

function setup(target: string) {
  const router = { current: { name: "main.order_shipment_integrated_list" }, transition: false }
  const user = { sol_no: 1, user_m_no: 2 }
  const handlers = new Map<string, (...args: unknown[]) => void>()
  const root = { $on: (event: string, fn: (...args: unknown[]) => void) => handlers.set(event, fn) }
  const injector = { get: (name: string) => ({ $state: router, $rootScope: root, userInfo: { user } })[name] }
  const effects: string[] = []
  const link = {
    getAttribute: () => `mainlink('${target}')`, closest: () => null, isConnected: true,
    click: () => effects.push("click"),
  }
  const doc = Object.assign(new EventTarget(), {
    hidden: false, querySelector: () => null,
    querySelectorAll: (selector: string) => selector.includes("mainlink") ? [link] : [],
  })
  const timers = new Map<number, () => void>()
  let seq = 0
  const win = {
    angular: { element: () => ({ injector: () => injector }) },
    setTimeout(fn: () => void) { timers.set(++seq, fn); return seq },
    clearTimeout(id: number) { timers.delete(id) },
  }
  const resources: object[] = []
  class Observer {
    observe() {}
    takeRecords() { return resources.splice(0) }
    disconnect() {}
  }
  const navigation = new OrderNavigation()
  Object.assign(globalThis, { window: win, document: doc, PerformanceObserver: Observer })
  assert(onStateChange((phase, to, status) => navigation.change(phase, to, status, () => {})))
  navigation.select(target, () => effects.push("notice"))
  const emit = (event: string, name = target, error?: unknown) =>
    handlers.get("$stateChange" + event)!({}, { name }, {}, router.current, {}, error)
  emit("Start")
  emit("Start")
  return {
    effects, doc, user, router, resources, emit,
    fail: (status?: number) => emit("Error", target, { status }),
    tick() {
      for (const [id, fn] of [...timers]) {
        timers.delete(id)
        fn()
      }
    },
  }
}

function testVisit(name: string, run: (fixture: ReturnType<typeof setup>) => void, target = delivery) {
  test(name, () => {
    const original = Object.getOwnPropertyDescriptors(globalThis)
    try {
      run(setup(target))
    } finally {
      for (const key of ["window", "document", "PerformanceObserver"] as const) {
        if (original[key]) Object.defineProperty(globalThis, key, original[key])
        else Reflect.deleteProperty(globalThis, key)
      }
    }
  })
}

testVisit("배송관리 전환 실패와 공통 설정 미응답을 함께 확인하면 한 번 재시도한다", f => {
  f.fail()
  f.resources.push({ name: "https://api.playauto.io/app/common/data-table", responseStatus: 0, initiatorType: "xmlhttprequest" })
  f.tick()
  assert.deepEqual(f.effects, ["click"])
  f.emit("Start")
  f.fail(503)
  f.tick()
  assert.deepEqual(f.effects, ["click", "notice"])
})

testVisit("물류배송 주문 조회의 일시적 HTTP 오류 뒤 성공하면 추가 작업을 하지 않는다", f => {
  f.fail(-1)
  f.tick()
  f.emit("Start")
  f.emit("Success")
  f.tick()
  assert.deepEqual(f.effects, ["click"])
}, fulfillment)

for (const code of [401, 403, 404, 429, undefined]) {
  testVisit(`오류 상태 ${code}는 임의로 재시도하지 않는다`, f => {
    f.fail(code)
    f.tick()
    assert.deepEqual(f.effects, ["notice"])
  })
}

for (const reason of ["다른 메뉴", "입력", "계정 변경", "진행 중", "숨은 탭", "전환 성공"]) {
  testVisit(`${reason}이면 예약된 재시도를 취소한다`, f => {
    f.fail(502)
    if (reason === "다른 메뉴") f.emit("Start", fulfillment)
    if (reason === "입력") f.doc.dispatchEvent(new Event("pointerdown"))
    if (reason === "계정 변경") f.user.user_m_no++
    if (reason === "진행 중") f.router.transition = true
    if (reason === "숨은 탭") f.doc.hidden = true
    if (reason === "전환 성공") f.emit("Success")
    f.tick()
    assert.deepEqual(f.effects, [])
  })
}

testVisit("명시적으로 취소한 요청은 네트워크 오류와 상태가 같아도 다시 열지 않는다", f => {
  f.emit("Error", delivery, { status: -1, xhrStatus: "abort" })
  f.tick()
  assert.deepEqual(f.effects, [])
})

testVisit("데이터 요청이 실패했어도 화면 전환이 성공하면 재시도하지 않는다", f => {
  f.resources.push({ name: "https://api.playauto.io/app/common/data-table", responseStatus: 0, initiatorType: "xmlhttprequest" })
  f.emit("Success")
  f.tick()
  assert.deepEqual(f.effects, [])
})

testVisit("목록 외의 작업은 전환 실패가 있어도 다시 실행하지 않는다", f => {
  f.fail(503)
  f.tick()
  assert.deepEqual(f.effects, [])
}, "main.work")
