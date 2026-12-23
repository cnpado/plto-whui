/// <reference types="chrome" />
import { afterInstall, createClaim } from "./lib/changelog"
import { newMentions } from "./bridge/mentions"
async function openComposer(phone="") {
  const key=crypto.randomUUID()
  if(phone) await chrome.storage.session.set({[key]:phone})
  try {
    await chrome.windows.create({type:"popup",width:440,height:580,url:chrome.runtime.getURL("sms.html#"+key)})
  } finally {
    if(phone) setTimeout(()=>void chrome.storage.session.remove(key),15000)
  }
}
chrome.action.onClicked.addListener(()=>void openComposer())
chrome.runtime.onMessage.addListener((msg,sender)=>{
  if(msg?.type==="whui-sms" && sender.frameId===0 && sender.url?.startsWith("https://app.playauto.io/") &&
    typeof msg.phone==="string" && /^010\d{8}$/.test(msg.phone)) void openComposer(msg.phone)
})

/**
 * 사내 배포용 업데이트(서비스 워커). GitHub 릴리스에서 받아 둔 새 버전을, 알림을 눌렀을 때 적용한다.
 *
 * 1. 각 PC의 업데이트 작업(scripts/deploy/update.ps1, 5분마다)이 최신 릴리스를 받아 확장 폴더에 풀어 둔다(manifest.json 맨 마지막).
 *    압축해제 확장은 다시 읽기 전까지 이전 버전으로 돈다(표 스크립트는 읽어 들일 때 메모리에 올라가 있다).
 * 2. 여기서 1분마다 폴더의 manifest.json 버전을 본다. 지금 돌고 있는 버전과 다르면 「업데이트 있음」을 알린다.
 *    - Windows 알림(버전마다 한 번): 누르면 업데이트
 *    - 열려 있는 플토 탭: <html data-whui-update="버전">을 달아 두면 새 화면 사이드바에 「업데이트」 버튼과 강조 점이 보인다.
 *      (표 아래 저장 안내 줄과 겹치지 않게 떠 있는 안내는 두지 않는다.)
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

// 여러 ERP 탭이 동시에 조회해도 확인 요청 한 건은 한 번만 알린다.
// 브라우저 프로필마다 임의 키 하나를 만든다. 설치 경로나 PC 이름은 보내지 않는다.
let devicePromise:Promise<string>|undefined
async function deploymentDevice() {
  const {deploymentId}=await chrome.storage.local.get("deploymentId")
  if (typeof deploymentId==="string" && /^[a-f0-9]{32}$/.test(deploymentId)) return deploymentId
  const id=crypto.randomUUID().replaceAll("-","")
  await chrome.storage.local.set({deploymentId:id})
  return id
}
let lastProbe=0
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
  if(msg?.type!=="whui-deployment" || sender.frameId!==0 || !sender.url?.startsWith("https://app.playauto.io/")) return
  if(Date.now()-lastProbe<800) return
  lastProbe=Date.now()
  devicePromise??=deploymentDevice()
  void Promise.all([devicePromise,diskVersion()]).then(([device,disk])=>{
    const running=chrome.runtime.getManifest().version
    respond({device,running,disk})
    if(disk && disk!==running) void check()
  }).catch(()=>{devicePromise=undefined;respond(null)})
  return true
})

let notificationQueue = Promise.resolve()
async function notifyMentions(account:string, ids:string[], tabId:number) {
  const key = "whui-mentions:" + account
  const stored = (await chrome.storage.local.get(key))[key]
  const previous:string[] = Array.isArray(stored) ? stored : []
  const fresh = newMentions(ids,previous)
  if (!fresh.length) return
  await chrome.notifications.create(key, {
    type:"basic", iconUrl:"icon-128.png", title:"PLTO · 메모 확인 요청",
    message:fresh.length === 1 ? "공동 메모에서 나를 멘션했습니다." : `새 멘션이 ${fresh.length}건 있습니다.`,
    priority:1,
  })
  await chrome.storage.session.set({[key]:tabId})
  await chrome.storage.local.set({[key]:[...new Set([...ids,...previous])].slice(0,1024)})
}
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
  if (msg?.type !== "whui-mentions" || sender.frameId !== 0 || !sender.url?.startsWith("https://app.playauto.io/")) return
  const tabId = sender.tab?.id
  const {account,ids} = msg
  if (tabId == null || typeof account !== "string" || !/^1042:\d{1,20}$/.test(account) ||
      !Array.isArray(ids) || !ids.length || ids.length > 512 ||
      !ids.every(id=>typeof id === "string" && /^[a-f0-9-]{36}:\d{1,6}$/i.test(id))) return
  notificationQueue = notificationQueue.then(()=>notifyMentions(account,ids,tabId)).catch(()=>{})
  void notificationQueue.then(()=>respond(true))
  return true
})

async function openMentions(key:string) {
  const tabId = (await chrome.storage.session.get(key))[key]
  const tabs = await chrome.tabs.query({url:ERP_TABS})
  const tab = tabs.find(t=>t.id === tabId) ?? tabs.find(t=>t.active) ?? tabs[0]
  if (tab?.id == null) return
  await chrome.windows.update(tab.windowId,{focused:true})
  await chrome.tabs.update(tab.id,{active:true})
  await chrome.tabs.sendMessage(tab.id,{type:"whui-open-mentions",account:key.slice("whui-mentions:".length)})
  await chrome.notifications.clear(key)
}

chrome.notifications.onClicked.addListener((id) => {
  if (id === NOTIFY_ID) void apply()
  if (id.startsWith("whui-mentions:")) void openMentions(id).catch(()=>{})
})
chrome.notifications.onButtonClicked.addListener((id) => {
  if (id === NOTIFY_ID) void apply()
})
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === APPLY) void apply()
})

const claimChanges = createClaim(
  async () => (await chrome.storage.local.get("changelog")).changelog ?? {},
  state => chrome.storage.local.set({ changelog: state }),
)
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (msg?.type !== "whui-changelog" || sender.frameId !== 0 || !sender.url?.startsWith("https://app.playauto.io/")) return
  void claimChanges(chrome.runtime.getManifest().version).then(respond, () => respond(null))
  return true
})

chrome.runtime.onInstalled.addListener(async ({ reason, previousVersion }) => {
  chrome.alarms.create(ALARM, { periodInMinutes: 1 })
  const { reloadTabs, changelog } = await chrome.storage.local.get(["reloadTabs", "changelog"])
  const version = chrome.runtime.getManifest().version
  if (reloadTabs || reason === "install" || (reason === "update" && previousVersion !== version)) {
    await chrome.storage.local.set({ changelog: afterInstall(changelog ?? {}, version, reason === "install" && !reloadTabs) })
  }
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
