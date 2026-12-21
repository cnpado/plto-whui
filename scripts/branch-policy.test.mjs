import {test} from "node:test"
import assert from "node:assert/strict"
import {eligible,validate} from "./branch-policy.mjs"

test("작업 브랜치와 선행 PR 이름 검사",()=>{
  validate("codex/ship-2","main")
  validate("codex/ship-2","codex/ship")
  for(const head of ["main","backup/test","codex/","codex/a/b","codex/a-"]) assert.throws(()=>validate(head,"main"))
  assert.throws(()=>validate("codex/ship","backup/test"))
})
test("병합 완료, 동기화, 미사용 조건을 모두 만족해야 정리한다",()=>{
  const ok=(name,remote="a",merged=true,used=false)=>eligible(name,"a",new Map([["origin/"+name,remote]]),
    new Set(merged?[name]:[]),new Set(used?[name]:[]))
  assert.ok(ok("codex/old"))
  for(const n of ["main","backup/a","release/a"]) assert.ok(!ok(n))
  assert.ok(!ok("codex/old","b"))
  assert.ok(!ok("codex/old","a",false))
  assert.ok(!ok("codex/old","a",true,true))
})
