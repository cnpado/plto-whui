import assert from "node:assert/strict"
import { test } from "node:test"
import { syncAlertFocus } from "./overlays"

test("같은 ERP 확인창에서는 Tab 이동을 유지하고 다시 열 때만 확인 버튼에 포커스한다", () => {
  let open = true, disabled = true, input = false
  const action = {
    checkVisibility: () => true,
    matches: () => disabled,
    focus: () => { doc.activeElement = action },
  }
  const alert = {
    checkVisibility: () => open,
    querySelectorAll: (selector: string) => selector.includes("button.confirm") || input ? [action] : [],
  }
  const doc = { activeElement: null as unknown, querySelectorAll: () => [alert] }
  const sync = () => syncAlertFocus(doc as unknown as Document)
  sync()
  assert.equal(doc.activeElement, null)
  disabled = false
  sync()
  assert.equal(doc.activeElement, action)
  doc.activeElement = null
  sync()
  assert.equal(doc.activeElement, null)
  open = false
  sync()
  open = true
  input = true
  sync()
  assert.equal(doc.activeElement, null)
  input = false
  sync()
  assert.equal(doc.activeElement, action)
})
