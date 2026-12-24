// 실제 ERP 및 서버 모듈은 이 번들에 포함하지 않는다.
export const scenario=location.hash.slice(1)
export function checkAccount(){}
const account={id:"example",label:"온라인팀"}
let submitted=false
const waiting=()=>new Promise(()=>{})
const at=new Date(2026,0,1,14,32,8).getTime()
export async function request(_session,op) {
  if(op==="sms.accounts") {
    if(scenario==="loading") return waiting()
    if(scenario==="offline") throw Error("서버 PC의 Beeper에서 Google Messages를 연결하세요.")
    return scenario==="accounts"?[account,{id:"second",label:"고객지원팀"}]:[account]
  }
  if(op==="sms.send") {
    if(scenario==="sending") return waiting()
    if(scenario==="rejected") throw Error("전송 거부 (HTTP 429) · 요청이 많습니다. 잠시 후 다시 시도하세요.")
    submitted=true
    return {requested:true,receipt:"preview"}
  }
  if(op==="sms.status") {
    if(!submitted) throw Error("최근 30분 내 이 번호로 보낸 문자의 조회 기록이 없습니다.")
    const state=["compose","accounts","draft","empty"].includes(scenario)?"delivered":scenario
    return {at,state,reason:state==="retryable"?"네트워크 연결이 일시적으로 끊겼습니다.":undefined}
  }
  throw Error("미리보기에서 지원하지 않는 요청입니다.")
}
