import assert from "node:assert/strict"
import { test } from "node:test"
import { installModalClose } from "./modal-close"

function fixture(classes: string[] = []) {
  const styles: string[][] = []
  const modal = { classList: { contains: (name: string) => classes.includes(name) }, style: { setProperty: (...args: string[]) => styles.push(args) } }
  const calls: unknown[][] = []
  const state = { allow: true }
  const stack: Record<string, any> = {
    getTop: () => ({ key: "top", value: { modalDomEl: [modal] } }),
    close: (...args: unknown[]) => { calls.push(["close", ...args]); return state.allow },
    dismiss: (...args: unknown[]) => { calls.push(["dismiss", ...args]); return state.allow },
  }
  return { styles, calls, state, stack, services: { get: () => stack } }
}

test("닫기가 확정된 창을 바로 숨기고 결과는 그대로 넘긴다", () => {
  const { styles, calls, stack, services } = fixture()
  installModalClose(services, () => true)
  installModalClose(services, () => true)
  assert.equal(stack.close("top", "success"), true)
  assert.equal(stack.dismiss("top", "cancel"), true)
  assert.deepEqual(calls, [["close", "top", "success"], ["dismiss", "top", "cancel"]])
  assert.deepEqual(styles, [["display", "none", "important"], ["display", "none", "important"]])
})

test("닫기를 막은 창, 다른 창, 서서히 사라지는 창, 꺼진 화면은 건드리지 않는다", () => {
  const { styles, state, stack, services } = fixture()
  let on = true
  installModalClose(services, () => on)
  stack.close("other")
  state.allow = false
  assert.equal(stack.dismiss("top"), false)
  state.allow = true
  on = false
  stack.close("top")
  const fading = fixture(["fade"])
  installModalClose(fading.services, () => true)
  fading.stack.close("top")
  assert.deepEqual([...styles, ...fading.styles], [])
})
