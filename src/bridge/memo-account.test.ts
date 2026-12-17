import { test } from "node:test"
import assert from "node:assert/strict"
import { memoMember } from "./memo-account"

test("동일한 user_m_no 아래 네 명을 구분하고 기존 관리자 키는 유지한다",()=>{
  const ids = [334061,2511,300002,300003].map(m_no =>
    memoMember({sol_no:1042,user_m_no:2511,m_no,user_id:m_no})?.account)
  assert.equal(ids[0],"1042:2511")
  assert.equal(new Set(ids).size,4)
  assert(ids.every(id=>id && /^1042:[1-9]\d*$/.test(id)))
  assert.equal(memoMember({sol_no:1042,user_m_no:2511,user_id:123}),undefined)
  assert.equal(memoMember({sol_no:2,user_m_no:2511,m_no:334061,user_id:334061}),undefined)
})
