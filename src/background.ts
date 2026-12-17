/// <reference types="chrome" />
/**
 * 사내 배포용 업데이트(서비스 워커). GitHub 릴리스에서 받아 둔 새 버전을, 알림을 눌렀을 때 적용한다.
 *
 * 1. 각 PC의 업데이트 작업(scripts/deploy/update.ps1, 5분마다)이 최신 릴리스를 받아 확장 폴더에 풀어 둔다(manifest.json 맨 마지막).
 *    압축해제 확장은 다시 읽기 전까지 이전 버전으로 돈다(표 스크립트는 읽어 들일 때 메모리에 올라가 있다).
 * 2. 여기서 1분마다 폴더의 manifest.json 버전을 본다. 지금 돌고 있는 버전과 다르면 「업데이트 있음」을 알린다.
 *    - Windows 알림(버전마다 한 번): 누르면 업데이트
 *    - 열려 있는 플토 탭: <html data-whui-update="버전">을 달아 두면 새 화면 사이드바에 「업데이트」 버튼과 강조 점이 보인다.
 *      (표 아래 선택 바·저장 안내 줄과 겹치지 않게 떠 있는 안내는 두지 않는다.)
 * 3. 누르면 확장을 다시 읽고(chrome.runtime.reload), 다시 켜지면 플토 탭을 새로고침한다.
 *    저장하지 않은 표 수정이 있으면 새로고침 전에 브라우저가 묻는다(content 스크립트의 beforeunload).
 */

const ALARM = "whui-update-check"
const ERP_TABS = "https://app.playauto.io/*"
const NOTIFY_ID = "whui-update"
const APPLY = "whui-apply-update"

async function diskVersion(): Promise<string | null> {
  try {
    const res = await fetch(chrome.runtime.getURL("manifest.json"), { cache: "no-store" })
    if (!res.ok) return null
    const m = (await res.json()) as { version?: unknown }
    return typeof m.version === "string" ? m.version : null
  } catch {
    // 파일을 바꾸는 도중이면 읽기가 실패할 수 있다. 다음 확인 때 다시 본다.
    return null
  }
}

async function pending(): Promise<string | null> {
  const disk = await diskVersion()
  return disk && disk !== chrome.runtime.getManifest().version ? disk : null
}

async function check() {
  const next = await pending()
  if (!next) return
  const { notified } = await chrome.storage.local.get("notified")
  if (notified !== next) {
    await chrome.storage.local.set({ notified: next })
    chrome.notifications.create(NOTIFY_ID, {
      type: "basic",
      iconUrl: "icon-128.png",
      title: "PLTO whUI 업데이트가 있습니다",
      message: `새 버전 ${next} · 눌러서 업데이트하면 열린 플토 탭이 새로고침됩니다.`,
      buttons: [{ title: "지금 업데이트" }],
      requireInteraction: true,
      priority: 2,
    })
  }
  await bannerToTabs(next)
}

async function apply() {
  if (!(await pending())) return
  await chrome.storage.local.set({ reloadTabs: true })
  chrome.notifications.clear(NOTIFY_ID)
  chrome.runtime.reload()
}

chrome.notifications.onClicked.addListener((id) => {
  if (id === NOTIFY_ID) void apply()
})
chrome.notifications.onButtonClicked.addListener((id) => {
  if (id === NOTIFY_ID) void apply()
})
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === APPLY) void apply()
})

chrome.runtime.onInstalled.addListener(async () => {
  chrome.alarms.create(ALARM, { periodInMinutes: 1 })
  const { reloadTabs } = await chrome.storage.local.get("reloadTabs")
  if (reloadTabs) {
    await chrome.storage.local.remove("reloadTabs")
    for (const t of await chrome.tabs.query({ url: ERP_TABS })) if (t.id != null) chrome.tabs.reload(t.id)
  }
  void check()
})
chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create(ALARM, { periodInMinutes: 1 })
  void check()
})
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM) void check()
})

async function bannerToTabs(version: string) {
  for (const t of await chrome.tabs.query({ url: ERP_TABS })) {
    if (t.id == null) continue
    chrome.scripting.executeScript({ target: { tabId: t.id }, func: announceUpdate, args: [version, APPLY] }).catch(() => {})
  }
}

/**
 * 플토 탭에 새 버전을 알린다(격리된 world에서 실행). 확장 코드와 따로 돌므로 이 함수 안에서 모두 끝낸다.
 * 사이드바(MAIN world)는 html의 data-whui-update를 보고 버튼을 띄우고, 누르면 window에 whui:apply-update를 보낸다.
 * DOM 속성과 이벤트는 두 world가 함께 보므로, 여기서 그 이벤트를 받아 서비스 워커로 넘긴다.
 */
function announceUpdate(version: string, applyType: string) {
  document.documentElement.dataset.whuiUpdate = version
  const w = window as unknown as { __whuiUpdateListener?: boolean }
  if (w.__whuiUpdateListener) return
  w.__whuiUpdateListener = true
  window.addEventListener("whui:apply-update", () => {
    document.documentElement.dataset.whuiUpdateApplying = "1"
    chrome.runtime.sendMessage({ type: applyType })
  })
}
