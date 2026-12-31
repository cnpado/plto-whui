import { test } from "node:test"
import assert from "node:assert/strict"
import { ErpGrid, memoActions, type ErpMemo } from "./erp-grid"
import { RequestError } from "@/lib/submission"

const memo: ErpMemo = {no:12,writer:"7",status:"등록",content:"내용",author:"직원",created:"",modified:""}

test("마스터도 본인 메모만 수정·삭제하며 완료한 메모는 수정할 수 없다",()=>{
  assert.deepEqual(memoActions(memo,{m_no:7},7),{edit:true,delete:true,toggle:true})
  assert.deepEqual(memoActions(memo,{m_no:7},8),{edit:true,delete:false,toggle:true})
  assert.deepEqual(memoActions(memo,{m_no:8},8),{edit:false,delete:false,toggle:true})
  assert.deepEqual(memoActions(memo,{user_grade:"마스터",m_no:8},8),{edit:false,delete:false,toggle:true})
  assert.deepEqual(memoActions({...memo,status:"완료"},{user_grade:"마스터",m_no:7},7),{edit:false,delete:true,toggle:true})
  assert.deepEqual(memoActions({...memo,writer:""},{user_grade:"마스터"}),{edit:false,delete:false,toggle:true})
})

test("메모 변경 직전 원문과 권한을 검사하고 해당 메모 번호만 전달한다",async()=>{
  const calls:unknown[] = []
  const model = {
    edit(data:unknown){calls.push(data);return {status:200}},
    end(data:unknown){calls.push(data);return {status:200}},
    delete(data:unknown,done:(state:string,result:unknown)=>void){calls.push(data);done("success",{results:"success"})},
  }
  const scope = {$root:{$$phase:true},setMemoBtnActive:(...args:unknown[])=>calls.push(args)}
  const services:Record<string,unknown> = {memoModel:model,userInfo:{user:{m_no:7}},$rootScope:{user_profile:{user_id:7}}}
  const grid:ErpGrid = Reflect.construct(ErpGrid,[{}, {}, {appScope:scope}, {get:(name:string)=>services[name]}])
  grid.stillAttached = ()=>true
  grid.loadMemos = async()=>[memo]
  const active = ()=>true
  await assert.rejects(grid.changeMemo("uniq",1,{...memo,content:"이전"},{type:"delete"},active),/변경/)
  await assert.rejects(grid.changeMemo("uniq",1,memo,{type:"toggle"},()=>false))
  await grid.changeMemo("uniq",1,memo,{type:"edit",text:"A\n<B>"},active)
  await grid.changeMemo("prod_no",2,memo,{type:"toggle"},active)
  await grid.changeMemo("ol_shop_no",3,memo,{type:"delete"},active)
  assert.deepEqual(calls,[{memo_no:12,content:"A<br>&lt;B&gt;"},{memo_no:[12],memo_status:"완료"},{memo_no:[12]},["ol_shop_no",3,true]])
})

test("등록 거절과 응답 유실을 구별하고 접수된 메모만 표시한다",async()=>{
  let response:unknown
  const model = {add:()=>typeof response==="function"?response():response}
  let success=0
  const scope = {$root:{$$phase:true},setMemoBtnActive:()=>success++}
  const grid:ErpGrid = Reflect.construct(ErpGrid,[{}, {}, {appScope:scope}, {get:()=>model}])
  const register=()=>grid.addMemo(1,"내용")
  const result=()=>register().catch(e=>e instanceof RequestError ? e.result : "unexpected")
  for(response of [undefined,()=>Promise.reject(),{status:503},()=>Promise.reject({status:408})])
    assert.equal(await result(),"unknown")
  for(response of [{status:200,data:{error:"권한 없음"}},()=>Promise.reject({status:403})])
    assert.equal(await result(),"rejected")
  assert.equal(success,0)
  response={status:200}
  await register()
  assert.equal(success,1)
})
