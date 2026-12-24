import assert from "node:assert/strict"
import { test } from "node:test"
import { pauseHiddenOrderRows, pauseRenderedRows } from "./hidden-grid-rows"

type Scope = Parameters<typeof pauseRenderedRows>[0]
function cell(row: object, suspended = false) {
  const calls: string[] = []
  const scope: Scope = {
    row, rowRenderIndex: 0,
    $isSuspended: () => suspended,
    $suspend() { suspended = true; calls.push("pause") },
    $resume() { suspended = false; calls.push("resume") },
  }
  return { scope, calls }
}

test("원본 표에서 그린 행만 쉬고, 이미 멈춘 행과 다른 표의 행은 건드리지 않는다", () => {
  const row = {}
  const body = cell(row), pinned = cell(row), other = cell({}), stopped = cell(row, true)
  body.scope.$$nextSibling = stopped.scope
  stopped.scope.$$nextSibling = pinned.scope
  pinned.scope.$$nextSibling = other.scope
  const resume = pauseRenderedRows({ $$childHead: { $$childHead: body.scope } }, [row])
  assert.deepEqual(body.calls, ["pause"])
  assert.deepEqual(pinned.calls, ["pause"])
  resume()
  resume()
  assert.deepEqual(body.calls, ["pause", "resume"])
  assert.deepEqual(pinned.calls, ["pause", "resume"])
  assert.deepEqual(other.calls, [])
  assert.deepEqual(stopped.calls, [])
})

test("해제된 행은 다시 깨우지 않고 호환되지 않는 ERP에서는 일시 중지를 생략한다", () => {
  const row = {}
  const removed = cell(row), unsupported = cell(row)
  removed.scope.$$nextSibling = unsupported.scope
  delete unsupported.scope.$resume
  const resume = pauseRenderedRows({ $$childHead: removed.scope }, [row])
  removed.scope.$$destroyed = true
  resume()
  assert.deepEqual(removed.calls, ["pause"])
  assert.deepEqual(unsupported.calls, [])
})

test("첫 조회 종료·탭 복귀·시간 초과 때 각각 한 번만 재개하고 조회 중인 다른 표는 유지한다", () => {
  const saved = Object.getOwnPropertyDescriptors(globalThis)
  try {
    for (const trigger of ["response", "visible", "timeout"]) {
      const row = {}
      const hidden = cell(row), loading = cell(row)
      const views = [hidden, loading].map(({ scope }, i) => ({
        querySelector: () => ({
          controller: () => ({ grid: {
            appScope: { $$childHead: scope, gridDataLoading: !!i },
            renderContainers: { body: { renderedRows: [row] } },
          } }),
        }),
      }))
      let timeout = () => {}, show = () => {}
      Object.assign(globalThis, {
        document: { querySelectorAll: () => views },
        window: { angular: { element: (el: object) => el }, clearTimeout() {}, setTimeout(fn: () => void) { timeout = fn } },
        MutationObserver: class {
          constructor(fn: (changes: object[]) => void) {
            show = () => fn([{ target: { classList: { contains: () => false } } }])
          }
          observe() {}
          disconnect() {}
        },
      })
      const resume = pauseHiddenOrderRows()
      assert.deepEqual(hidden.calls, ["pause"])
      if (trigger === "response") resume?.()
      if (trigger === "visible") show()
      if (trigger === "timeout") timeout()
      assert.deepEqual(hidden.calls, ["pause", "resume"])
      resume?.()
      assert.deepEqual(hidden.calls, ["pause", "resume"])
      assert.deepEqual(loading.calls, [])
    }
  } finally {
    for (const name of ["document", "window", "MutationObserver"] as const) {
      if (saved[name]) Object.defineProperty(globalThis, name, saved[name])
      else Reflect.deleteProperty(globalThis, name)
    }
  }
})
