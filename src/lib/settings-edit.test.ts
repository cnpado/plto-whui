import assert from "node:assert/strict"
import { test } from "node:test"
import { phoneChanged, settingsLeave } from "./settings-edit"

test("담당 직원을 뺐다가 다시 골라도 같은 구성이면 바뀐 설정이 아니다", () => {
  const line = { name: "대표", enabled: true, accounts: ["a", "b"] }
  assert.equal(phoneChanged(line, { ...line, accounts: ["b", "a"] }), false)
  assert.equal(phoneChanged(line, { ...line, accounts: ["c", "a"] }), true)
  assert.equal(phoneChanged(line, { ...line, enabled: false }), true)
  assert.equal(phoneChanged(line, { ...line, name: "상담" }), true)
})

test("일반 입력은 탭을 바꿔도 두고 닫을 때만 묻는다. 비밀 입력을 지울 때는 탭 이동도 묻는다", () => {
  const draft = { changed: () => true, sensitive: () => false, clearSensitive() {} }
  assert.equal(settingsLeave(false, false, false, [draft]), "allow")
  assert.equal(settingsLeave(true, false, false, [draft]), "discard")
  assert.equal(settingsLeave(true, false, false, [null]), "allow")
  assert.equal(settingsLeave(true, true, false, []), "discard")
  assert.equal(settingsLeave(false, false, false, [{ ...draft, sensitive: () => true }]), "secret")
  assert.equal(settingsLeave(false, false, true, []), "secret")
})
