import {test} from "node:test"
import assert from "node:assert/strict"
import {beeper,mobile} from "./beeper"

test("Beeper 문자 전송은 구글 메시지 계정과 실제 대화의 상대 번호를 대조한다",async()=>{
  const phone="010-0000-0000",accountID="fixture"
  assert.equal(mobile(phone),"+821000000000")
  assert.equal(mobile("050500000000"),"")
  let sends=0
  let network="Google Messages"
  const chat={id:"!fixture:test",accountID,type:"single",participants:{items:[{phoneNumber:mobile(phone)}]}}
  const api=beeper("mock",async(url,init)=>{
    if(String(url).endsWith("/accounts")) return Response.json([{network,accountID}])
    if(String(url).endsWith("/start")) {
      assert.deepEqual(JSON.parse(String(init?.body)),{accountID,user:{phoneNumber:mobile(phone)},allowInvite:false})
      return Response.json(chat)
    }
    sends++
    assert.equal(String(url),"http://127.0.0.1:23373/v1/chats/!fixture%3Atest/messages")
    return Response.json({pendingMessageID:"1",chatID:chat.id})
  })
  await api.send(accountID,phone,"테스트")
  const reject=async()=>assert.equal(await api.send(accountID,phone,"테스트").then(()=>false,()=>true),true)
  chat.type="group"
  await reject()
  chat.type="single"
  chat.accountID="other"
  await reject()
  chat.accountID=accountID
  chat.participants.items[0].phoneNumber="01011111111"
  await reject()
  chat.participants.items[0].phoneNumber=mobile(phone)
  network="WhatsApp"
  await reject()
  assert.equal(sends,1)
})
