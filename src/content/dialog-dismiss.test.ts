import { test } from "node:test"
import assert from "node:assert/strict"
import { topDialog, watchOutside } from "./dialog-dismiss"

function fixture() {
  const win = Object.assign(new EventTarget(), { getComputedStyle: (el: HTMLElement) => el.style })
  const stack: HTMLElement[] = []
  const ownerDocument = { defaultView: win, querySelectorAll: () => stack }
  function open(zIndex = "1050") {
    const modal = Object.assign(new EventTarget(), {
      ownerDocument, style: { zIndex }, clientWidth: 800, getClientRects: () => [{}],
    }) as unknown as HTMLElement
    stack.push(modal)
    return modal
  }
  const down = (target: HTMLElement, offsetX = 10) => {
    const event = Object.assign(new Event("pointerdown"), { button: 0, offsetX })
    Object.defineProperty(event, "target", { value: target })
    win.dispatchEvent(event)
  }
  return { win, stack, open, down }
}

test("배경을 한 번 누르면 맨 앞 창만 닫고 ERP의 배경 클릭은 중복 실행하지 않는다", () => {
  const { open, stack, down } = fixture()
  const back = open()
  const front = open()
  const stop = watchOutside(front, () => false, () => { stack.pop() })
  front.addEventListener("click", () => { stack.pop() })
  down(front)
  front.dispatchEvent(new Event("click"))
  assert.equal(stack.length, 1)
  assert.equal(stack[0], back)
  stop()
})

test("다른 창이 위에 있거나 메뉴를 닫는 중이면 상세 창은 유지한다", () => {
  const { open, stack, down } = fixture()
  const higher = open("1060")
  const modal = open()
  assert.equal(topDialog(higher), true)
  let popup = false
  let leaves = 0
  const stop = watchOutside(modal, () => popup, () => { leaves++ })
  const click = () => modal.dispatchEvent(new Event("click"))
  down(modal)
  click()
  stack.shift()
  popup = true
  down(modal)
  popup = false
  click()
  down(modal, 801)
  click()
  down(higher)
  click()
  down(modal)
  open()
  click()
  assert.equal(leaves, 0)
  stack.pop()
  down(modal)
  click()
  assert.equal(leaves, 1)
  stop()
})

test("Esc 첫 입력만 원본에 전달하고 감시 해제 뒤에는 가로채지 않는다", () => {
  const { win, open } = fixture()
  const stop = watchOutside(open(), () => false, () => assert.fail())
  const press = (repeat: boolean) => win.dispatchEvent(Object.assign(
    new Event("keydown", { cancelable: true }), { key: "Escape", repeat },
  ))
  assert.equal(press(false), true)
  assert.equal(press(true), false)
  stop()
  assert.equal(press(true), true)
})
