import assert from "node:assert/strict"
import { test } from "node:test"
import { confirmFocus } from "./confirm-focus"

test("일반 확인 버튼은 즉시 포커스하고 비활성 버튼은 건너뛴다", () => {
  let count = 0
  const button = { closest: () => null, focus: () => count++, disabled: false } as unknown as HTMLButtonElement
  confirmFocus.ref(button)
  button.disabled = true
  confirmFocus.ref(button)
  confirmFocus.ref(null)
  assert.equal(count, 1)
})

test("네이티브 창은 showModal 전에 대상을 정하고 확인 단계가 끝나면 해제한다", () => {
  const dialog = { open: false }
  let count = 0
  const button = { closest: () => dialog, focus: () => count++ } as unknown as HTMLButtonElement
  const release = confirmFocus.ref(button)
  assert.equal(button.autofocus, true)
  assert.equal(count, 0)
  release?.()
  assert.equal(button.autofocus, false)
  dialog.open = true
  confirmFocus.ref(button)
  assert.equal(count, 1)
})

test("확인 버튼에서는 Enter 반복만 막고 새 Enter와 Tab은 허용한다", () => {
  const blocked = (key: string, repeat: boolean) => {
    const event = Object.assign(new Event("keydown", {cancelable: true}), {key, repeat})
    confirmFocus.onKeyDown(event)
    return event.defaultPrevented
  }
  assert.equal(blocked("Enter", true), true)
  assert.equal(blocked("Enter", false), false)
  assert.equal(blocked("Tab", true), false)
})
