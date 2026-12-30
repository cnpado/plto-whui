import { test } from "node:test"
import assert from "node:assert/strict"
import type { ErpGrid } from "./erp-grid"
import { RequestError } from "@/lib/submission"
import { request, automaticOrder, register, samePhone, saveMessage, type Note } from "./team-memos"

const order = { uniq: 123, shop_ord_no: "A-1", shop_id:"mall", ord_status:"신규주문",
  to_htel:"010-0000-1234", wdate:"2025-01-01 10:00:00" }
const note: Note = { id:"abc",name:"",phone:"01000001234",created:1,updated:1,version:1,
  compare:true,auto:true,messages:[{text:"내용",by:"직원",seq:1,at:1,to:[],seen:[]}] }
const session = { account:"1:1",key:"demo",url:"https://example.invalid" }

test("등록·답글 직전 프로필을 동기화하고 계정 변경이나 응답 유실 시 중복 전송하지 않는다", async () => {
  const user = {account:"1:1",url:session.url,profile:{login:"123",name:"담당자"}}
  const ops:string[] = []
  const send = async <T>(_:unknown, op:string) => {
    ops.push(op)
    if (op === "list") return {me:"alice",logins:{alice:"123"}} as T
    if (op === "reply") throw Error("timeout")
    return note as T
  }
  assert.equal(await saveMessage(user,"alice","create",{},()=>true,send),note)
  await assert.rejects(saveMessage(user,"alice","reply",{},()=>true,send),/timeout/)
  await assert.rejects(saveMessage(user,"bob","create",{},()=>true,send),/작성자/)
  await assert.rejects(saveMessage(user,"alice","createPrivate",{},()=>true,send),/서버를 업데이트/)
  assert.deepEqual(ops,["list","create","list","reply","list","list"])
})

test("자동 접수는 대조를 켠 메모보다 늦게 수집한 단일 신규주문에만 허용", () => {
  assert.equal(automaticOrder(note,[order]), order)
  assert.equal(samePhone({order_tel:note.phone},note.phone),true)
  assert.equal(samePhone({order_tel:"010****1234"},note.phone),false)
  for (const field of [{auto:false},{compare:false},{created:Date.now()}])
    assert.equal(automaticOrder({...note,...field},[order]),undefined)
  for (const row of [{ord_status:"취소"},{multi_bundle_yn:1},{wdate:""},{to_htel:"01000001235"}])
    assert.equal(automaticOrder(note,[{...order,...row}]),undefined)
  assert.equal(automaticOrder(note,[order,{...order,uniq:222}]),undefined)
})

test("등록 후 연결이 끊어지면 원본 표식을 확인해 완료하고 중복 저장하지 않는다", async () => {
  const saved:string[] = []
  const grid = { screenStatus:"신규주문", memoOrders:()=>[order],
    async addMemo(_:number,text:string){saved.push(text)},
    async loadMemos(){return saved.map(content=>({content}))} } as unknown as ErpGrid
  const ops:string[] = []
  const send = async <T>(_:unknown, op:string) => {
    ops.push(op)
    if(op==="finish" && ops.length===2) throw Error("offline")
    return {version:2} as T
  }
  await assert.rejects(register(session,grid,note,order,true,()=>true,send),/offline/)
  const pending = {...note,version:2,pending:{uniq:"123",number:"A-1",by:"직원",at:2}}
  await register(session,grid,pending,order,false,()=>true,send)
  assert.deepEqual(ops,["claim","finish","finish"])
  assert.equal(saved.length,1)
  await assert.rejects(register(session,grid,note,order,false,()=>false,send))
  assert.equal(saved.length,1)
})

test("설정 저장은 검증 거절과 응답 유실·서버 장애를 구별한다", async () => {
  const previous = globalThis.fetch
  try {
    for (const reply of [() => { throw new TypeError() }, () => new Response("", { status: 200 }),
      () => Response.json({}), () => Response.json({ error: "실패" }, { status: 503 })]) {
      globalThis.fetch = async () => reply()
      const error = await request(session, "admin.phoneSave").catch((e: unknown) => e)
      assert.equal(error instanceof RequestError && error.result === "unknown", true)
      await assert.rejects(request(session, "admin.imageSave"), /결과를 확인하지 못했습니다/)
    }
    globalThis.fetch = async () => Response.json({ error: "이름을 확인하세요." }, { status: 400 })
    await assert.rejects(request(session, "admin.phoneSave"), /이름을 확인하세요/)
    globalThis.fetch = async () => Response.json({ lines: [] })
    assert.deepEqual(await request(session, "admin.phoneSave"), { lines: [] })
  } finally { globalThis.fetch = previous }
})
