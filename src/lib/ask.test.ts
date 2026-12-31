import assert from "node:assert/strict"
import { test } from "node:test"
import { ask, chooseAction, askStore, dismiss, notify } from "./ask"

const question = { title: "출고완료로 변경할까요?", action: "출고완료로 변경" }

test("창을 그릴 곳이 없으면 실행하지 않는다", async () => {
  assert.equal(await ask(question), false)
})

test("여러 번 물으면 차례로 답을 받는다", async () => {
  const off = askStore.subscribe(() => {})
  const first = ask(question), second = ask({ ...question, title: "두 번째" })
  assert.equal(askStore.questions().length, 2)
  askStore.questions()[0].answer(true)
  assert.equal(askStore.questions()[0].title, "두 번째")
  askStore.questions()[0].answer(false)
  assert.deepEqual(await Promise.all([first, second]), [true, false])
  off()
})

test("묻는 동안 화면이 바뀌면 실행하지 않고 창을 닫는다", async () => {
  const off = askStore.subscribe(() => {})
  const ctrl = new AbortController()
  const result = ask({ ...question, signal: ctrl.signal })
  const { answer } = askStore.questions()[0]
  ctrl.abort()
  answer(true)
  assert.equal(await result, false)
  assert.equal(askStore.questions().length, 0)
  assert.equal(await ask({ ...question, signal: ctrl.signal }), false)
  off()
})

test("같은 알림은 한 번만 쌓고 닫을 수 있다", () => {
  notify("주문 선택이 달라졌습니다", "다시 선택하세요.")
  notify("주문 선택이 달라졌습니다", "다시 선택하세요.")
  assert.equal(askStore.messages().length, 1)
  dismiss(askStore.messages()[0].id)
  assert.equal(askStore.messages().length, 0)
})

test("두 실행과 취소를 구분하고 늦게 도착한 응답은 무시한다", async () => {
  const choice = { ...question, secondary: "이 항목만 저장" }
  assert.equal(await chooseAction(choice), "cancel")
  const off = askStore.subscribe(() => {})
  try {
    for (const expected of ["primary", "secondary", "cancel", "abort"]) {
      const ctrl = new AbortController()
      const result = chooseAction({ ...choice, signal: ctrl.signal })
      const { answer, alternative } = askStore.questions()[0]
      if (expected === "abort") ctrl.abort()
      else if (expected === "secondary") alternative!.run()
      else answer(expected === "primary")
      alternative!.run()
      answer(true)
      assert.equal(await result, expected === "abort" ? "cancel" : expected)
      assert.equal(askStore.questions().length, 0)
    }
  } finally { off() }
})
