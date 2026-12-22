import {test} from "node:test"
import assert from "node:assert/strict"
import {eligible,validate} from "./branch-policy.mjs"

test("배포 PR은 dev에서 main으로만 허용한다",()=>{
  validate("dev","main")
  for (const [head,base] of [["codex/ship","main"],["dev","codex/ship"],["main","dev"],["dev","dev"],["main","main"]])
    assert.throws(()=>validate(head,base))
})
test("병합 완료, 동기화, 미사용 조건을 모두 만족해야 정리한다",()=>{
  const ok=(name,remote="a",merged=true,used=false)=>eligible(name,"a",new Map([["origin/"+name,remote]]),
    new Set(merged?[name]:[]),new Set(used?[name]:[]))
  assert.ok(ok("codex/old"))
  for(const n of ["main","dev","backup/a","release/a"]) assert.ok(!ok(n))
  assert.ok(!ok("codex/old","b"))
  assert.ok(!ok("codex/old","a",false))
  assert.ok(!ok("codex/old","a",true,true))
})
