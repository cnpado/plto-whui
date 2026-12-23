import { test } from "node:test"
import assert from "node:assert/strict"
import { isCollectKey, quickState } from "./quick-actions"

const button = ({ hidden = false, disabled = false, classes = [] as string[] } = {}) => ({
  disabled,
  closest: () => (hidden ? {} : null),
  classList: { contains: (name: string) => classes.includes(name) },
}) as unknown as HTMLButtonElement

test("ERP에 없거나 숨긴 퀵 버튼은 보이지 않는다", () => {
  assert.equal(quickState(null), null)
  assert.equal(quickState(button({ hidden: true })), null)
})

test("퀵 버튼의 사용 가능 여부는 ERP 버튼을 따른다", () => {
  assert.equal(quickState(button({ classes: ["btn-info"] })), "ready")
  assert.equal(quickState(button({ classes: ["btn-disabled"] })), "off")
  assert.equal(quickState(button({ disabled: true })), "disabled")
})

test("퀵수집은 단독 F10에만 반응한다", () => {
  const key = (props = {}) => isCollectKey({ key: "F10", ...props } as KeyboardEvent)
  assert.equal(key(), true)
  assert.equal(key({ key: "F1" }), false)
  for (const name of ["ctrlKey", "metaKey", "shiftKey", "altKey", "defaultPrevented"]) assert.equal(key({ [name]: true }), false)
})
