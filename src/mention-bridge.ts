/// <reference types="chrome" />
// MAIN에서 확장 API를 직접 쓸 수 없으므로 메모 본문 없이 식별자만 전달한다.
window.addEventListener("whui:deployment-probe",()=>{
  if (!chrome.runtime.id) return
  void chrome.runtime.sendMessage({type:"whui-deployment"}).then(info=>{
    if(info) window.dispatchEvent(new CustomEvent("whui:deployment-info",{detail:JSON.stringify(info)}))
  }).catch(()=>{})
})

window.addEventListener("whui:mentions", event => {
  if (!chrome.runtime.id) return
  const data = (event as CustomEvent).detail
  if (typeof data !== "string" || data.length > 32000) return
  try {
    const {account, ids} = JSON.parse(data)
    void chrome.runtime.sendMessage({type:"whui-mentions", account, ids}).catch(()=>{})
  } catch { /* 잘못된 이벤트 무시 */ }
})

chrome.runtime.onMessage.addListener(msg=>{
  if (msg?.type === "whui-open-mentions") {
    window.dispatchEvent(new CustomEvent("whui:open-mentions",{detail:msg.account}))
  }
})
