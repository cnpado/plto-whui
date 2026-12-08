/// <reference types="chrome" />
/**
 * 사내 배포용 자동 업데이트(서비스 워커).
 *
 * 각 PC의 업데이트 작업(scripts/deploy/update.ps1)이 확장 폴더의 파일을 새 버전으로 바꿔 둔다(manifest.json을 맨 마지막에).
 * 압축해제 확장은 폴더의 파일을 그때그때 읽으므로, 디스크의 manifest.json 버전이 지금 돌고 있는 버전과 다르면
 * 확장을 다시 읽어 들인다(chrome.runtime.reload). 1분마다, 그리고 브라우저를 켤 때 확인한다.
 *
 * 다시 읽은 뒤에는 열려 있는 플토 탭에 「새로고침하면 적용」 안내를 띄운다.
 * 표 스크립트는 페이지(MAIN world)에서 돌아 확장을 다시 읽어도 그 탭에서는 계속 동작하고, 새로고침하면 새 버전이 들어간다.
 * 탭을 대신 새로고침하지는 않는다(ERP에서 하던 작업을 잃을 수 있어서).
 */

const ALARM = "pa-ux-update-check"
const ERP_TABS = "https://app.playauto.io/*"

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

async function check() {
  const disk = await diskVersion()
  if (disk && disk !== chrome.runtime.getManifest().version) chrome.runtime.reload()
}

chrome.runtime.onInstalled.addListener((d) => {
  chrome.alarms.create(ALARM, { periodInMinutes: 1 })
  if (d.reason === "update" && d.previousVersion !== chrome.runtime.getManifest().version) void notifyTabs()
})
chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create(ALARM, { periodInMinutes: 1 })
  void check()
})
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM) void check()
})

async function notifyTabs() {
  const version = chrome.runtime.getManifest().version
  const tabs = await chrome.tabs.query({ url: ERP_TABS })
  for (const t of tabs) {
    if (t.id == null) continue
    chrome.scripting.executeScript({ target: { tabId: t.id }, func: showUpdateToast, args: [version] }).catch(() => {})
  }
}

/** 탭 안에 그리는 안내(격리된 world에서 실행). 확장 코드와 따로 돌므로 이 함수 안에서 모두 끝낸다. */
function showUpdateToast(version: string) {
  const ID = "pa-ux-update-toast"
  document.getElementById(ID)?.remove()
  const host = document.createElement("div")
  host.id = ID
  host.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647"
  const root = host.attachShadow({ mode: "open" })
  root.innerHTML = `
    <style>
      .t{display:flex;align-items:center;gap:12px;padding:8px 8px 8px 16px;border-radius:10px;background:#18181b;color:#fff;
        font:500 13px/20px "Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif;box-shadow:0 12px 32px -8px rgb(0 0 0/.35)}
      button{all:unset;cursor:pointer;padding:4px 10px;border-radius:6px;font-weight:600}
      .go{background:#fff;color:#18181b}.x{color:#a1a1aa}.x:hover{color:#fff}
    </style>
    <div class="t" role="status">
      <span>플토 UX가 새 버전(${version})으로 업데이트됐습니다. 새로고침하면 적용됩니다.</span>
      <button class="go" type="button">새로고침</button>
      <button class="x" type="button" aria-label="닫기">닫기</button>
    </div>`
  root.querySelector(".go")!.addEventListener("click", () => location.reload())
  root.querySelector(".x")!.addEventListener("click", () => host.remove())
  document.documentElement.append(host)
}
