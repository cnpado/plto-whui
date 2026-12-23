import { test } from "node:test"
import assert from "node:assert/strict"
import { quickState } from "./quick-actions"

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
