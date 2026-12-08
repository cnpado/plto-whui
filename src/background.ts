/// <reference types="chrome" />
/**
 * 사내 배포용 업데이트(서비스 워커). GitHub 릴리스에서 받아 둔 새 버전을, 알림을 눌렀을 때 적용한다.
 *
 * 1. 각 PC의 업데이트 작업(scripts/deploy/update.ps1, 5분마다)이 최신 릴리스를 받아 확장 폴더에 풀어 둔다(manifest.json 맨 마지막).
 *    압축해제 확장은 다시 읽기 전까지 이전 버전으로 돈다(표 스크립트는 읽어 들일 때 메모리에 올라가 있다).
 * 2. 여기서 1분마다 폴더의 manifest.json 버전을 본다. 지금 돌고 있는 버전과 다르면 「업데이트 있음」을 알린다.
 *    - Windows 알림(버전마다 한 번): 누르면 업데이트
 *    - 열려 있는 플토 탭 아래쪽 안내: [지금 업데이트] 버튼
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
    chrome.scripting.executeScript({ target: { tabId: t.id }, func: showUpdateBanner, args: [version, APPLY] }).catch(() => {})
  }
}

/** 플토 탭 아래쪽 안내(격리된 world에서 실행). 확장 코드와 따로 돌므로 이 함수 안에서 모두 끝낸다. 닫으면 그 버전은 다시 띄우지 않는다. */
function showUpdateBanner(version: string, applyType: string) {
  const ID = "whui-update-banner"
  const shown = document.getElementById(ID)
  if (shown?.dataset.version === version) return
  if (sessionStorage.getItem(ID) === version) return
  shown?.remove()
  const host = document.createElement("div")
  host.id = ID
  host.dataset.version = version
  host.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647"
  const root = host.attachShadow({ mode: "open" })
  root.innerHTML = `
    <style>
      .t{display:flex;align-items:center;gap:12px;padding:8px 8px 8px 16px;border-radius:10px;background:#18181b;color:#fff;
        font:500 13px/20px "Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif;box-shadow:0 12px 32px -8px rgb(0 0 0/.35)}
      button{all:unset;cursor:pointer;padding:4px 10px;border-radius:6px;font-weight:600}
      .go{background:#fff;color:#18181b}.go:hover{background:#e4e4e7}.x{color:#a1a1aa}.x:hover{color:#fff}
    </style>
    <div class="t" role="status">
      <span>PLTO whUI 새 버전(${version})이 있습니다. 업데이트하면 이 탭이 새로고침됩니다.</span>
      <button class="go" type="button">지금 업데이트</button>
      <button class="x" type="button">나중에</button>
    </div>`
  root.querySelector(".go")!.addEventListener("click", () => {
    ;(root.querySelector(".go") as HTMLElement).textContent = "업데이트 중…"
    chrome.runtime.sendMessage({ type: applyType })
  })
  root.querySelector(".x")!.addEventListener("click", () => {
    sessionStorage.setItem(ID, version)
    host.remove()
  })
  document.documentElement.append(host)
}
