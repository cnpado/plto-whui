import {test} from "node:test"
import assert from "node:assert/strict"
import {contactNumber} from "./contact-number"

test("고객 연락처는 국내 발신 가능 번호만 열고 마스킹 또는 복수 번호는 그대로 둔다",()=>{
  for(const value of ["010-0000-0000","02-000-0000","031-0000-0000","070-0000-0000","0503-0000-0000"])
    assert.equal(contactNumber(value),value.replaceAll("-",""))
  assert.equal(contactNumber("+82 10 0000 0000"),"01000000000")
  for(const value of ["010-****-0000","01000000000 / 01000000001","06012345678","112","--",""])
    assert.equal(contactNumber(value),"")
})
