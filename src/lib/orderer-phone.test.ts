import assert from "node:assert/strict"
import { test } from "node:test"
import { fallbackPhone } from "./orderer-phone"

const mobile = "010-1234-5678"

test("전화번호가 없거나 0으로 채운 값이면 휴대폰 번호를 대신 쓴다", () => {
  for (const tel of [undefined, null, "", " ", "-", "--", "0", "000-000-0000", "000-0000-0000", "00000000000",
    "010-0000-0000", "010-000-0000", "02-000-0000", "031-000-0000", "070-0000-0000", "0508-0000-0000"])
    assert.equal(fallbackPhone(tel, mobile), mobile, String(tel))
})

test("실제 번호는 그대로 둔다", () => {
  for (const tel of ["02-123-4567", "010-0000-0001", "0508-0000-0001", "1588-0000", "010-****-1234"])
    assert.equal(fallbackPhone(tel, mobile), null, tel)
})

test("휴대폰 번호도 쓸 수 없으면 바꾸지 않는다", () => {
  for (const htel of [undefined, "", "000-000-0000", "010-0000-0000"])
    assert.equal(fallbackPhone("", htel), null, String(htel))
})
