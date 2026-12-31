import { test } from "node:test"
import assert from "node:assert/strict"
import { restoreScrollFocus } from "./overlay-scrollbars"

function fixture(control = "[data-confirm-focus]:enabled") {
  const body = {}
  const host = {}
  const doc = { body, activeElement: body }
  const shadow = { host, ownerDocument: doc, activeElement: null as Element | null }
  const viewport = { contains: (el: Element) => el === save } as HTMLElement
  const save = {
    matches: (selector: string) => selector === control && !save.disabled,
    focus(options: FocusOptions) {
      assert.equal(options.preventScroll, true)
      shadow.activeElement = save
      doc.activeElement = host
    },
  } as unknown as HTMLButtonElement
  const restore = () => restoreScrollFocus(shadow as unknown as ShadowRoot, viewport, save)
  return { shadow, doc, save, restore }
}

test("스크롤바가 저장 버튼을 다시 붙이며 포커스가 풀리면 같은 버튼으로 복구한다", () => {
  const { shadow, save, restore } = fixture()
  restore()
  assert.equal(shadow.activeElement, save)
})

test("취소 버튼이나 다른 화면으로 옮긴 포커스를 가져오지 않는다", () => {
  const { shadow, doc, restore } = fixture()
  const cancel = {} as HTMLButtonElement
  shadow.activeElement = cancel
  restore()
  assert.equal(shadow.activeElement, cancel)
  shadow.activeElement = null
  doc.activeElement = {}
  restore()
  assert.equal(shadow.activeElement, null)
})

test("확인 버튼이 비활성화된 경우에는 포커스를 복구하지 않는다", () => {
  const { shadow, save, restore } = fixture()
  save.disabled = true
  restore()
  assert.equal(shadow.activeElement, null)
})

test("스크롤바가 입력칸을 다시 붙일 때 이미 옮긴 초점과 비활성 상태를 존중한다", () => {
  const {shadow, save, restore} = fixture("input:enabled, textarea:enabled, select:enabled")
  save.disabled = true
  restore()
  assert.equal(shadow.activeElement, null)
  save.disabled = false
  const next = {} as HTMLInputElement
  shadow.activeElement = next
  restore()
  assert.equal(shadow.activeElement, next)
  shadow.activeElement = null
  restore()
  assert.equal(shadow.activeElement, save)
})
