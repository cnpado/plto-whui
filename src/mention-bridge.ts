/// <reference types="chrome" />
// 화면 찾기 Ctrl+K(맥은 ⌘K). 플토의 채널톡 검색이 같은 키를 쓰므로, 페이지보다 먼저 도는 이 스크립트에서 가져온다.
// 새 화면이 꺼져 있거나 편집기에서 글을 쓰는 중(링크 넣기)이면 그대로 둔다.
window.addEventListener("keydown", e => {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.code !== "KeyK") return
  if (document.documentElement.dataset.whuiShell !== "on" || (e.composedPath()[0] as HTMLElement | undefined)?.isContentEditable) return
  e.preventDefault()
  e.stopImmediatePropagation()
  if (!e.repeat) window.dispatchEvent(new Event("whui:screen-search"))
}, true)

// 로그인 뒤 화면이 준비된 탭에서만 새 소식을 요청한다.
window.addEventListener("whui:request-changelog", () => {
  if (!chrome.runtime.id || document.visibilityState !== "visible") return
  void chrome.runtime.sendMessage({ type: "whui-changelog" }).then(detail => {
    if (detail) window.dispatchEvent(new CustomEvent("whui:changelog", { detail }))
  }).catch(() => {})
})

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

// 새 클레임은 종류별 건수만 넘긴다. 상품과 주문번호는 확장 밖으로 나가지 않는다.
window.addEventListener("whui:claims", event => {
  if (!chrome.runtime.id) return
  const data = (event as CustomEvent).detail
  if (typeof data !== "string" || data.length > 1000) return
  try {
    const {account, counts, stop} = JSON.parse(data)
    void chrome.runtime.sendMessage({type:"whui-claims", account, counts, stop}).catch(()=>{})
  } catch { /* 잘못된 이벤트 무시 */ }
})

chrome.runtime.onMessage.addListener(msg=>{
  if (msg?.type === "whui-open-claims") {
    window.dispatchEvent(new CustomEvent("whui:open-claims",{detail:msg.account}))
  }
  if (msg?.type === "whui-open-mentions") {
    window.dispatchEvent(new CustomEvent("whui:open-mentions",{detail:msg.account}))
  }
})
