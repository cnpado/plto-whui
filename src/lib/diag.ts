/*
 * 진단 기록: 화면 전환·탭 숨김/돌아옴·틀 다시 붙이기·오류를 짧은 글로 남긴다.
 * 재현이 어려운 문제(자리를 비웠다 오면 빈 화면 등)가 생겼을 때, 새로고침하기 전에
 * 개발자 도구 콘솔에서 __whuiLog()로 꺼내 본다. 주문·고객 정보는 남기지 않는다(화면 이름·상태만).
 * 같은 탭 sessionStorage에 최근 300줄만 둔다(새로고침해도 남고, 탭을 닫으면 사라진다).
 */
import { ScreenTiming } from "./screen-timing"
export const screenTiming = new ScreenTiming(diag)
const KEY = "whui:diag"
const MAX = 300

let lines: string[] = (() => {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "[]")
    return Array.isArray(v) ? v.map(String) : []
  } catch {
    return []
  }
})()
let saveTimer = 0

export function diag(msg: string) {
  const d = new Date()
  const t = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`
  lines.push(`${t} ${msg}`)
  if (lines.length > MAX) lines = lines.slice(-MAX)
  if (saveTimer) return
  saveTimer = window.setTimeout(() => {
    saveTimer = 0
    try {
      sessionStorage.setItem(KEY, JSON.stringify(lines))
    } catch {
      /* 저장 못 해도 메모리에는 남는다 */
    }
  }, 1000)
}

;(window as unknown as { __whuiLog?: () => string }).__whuiLog = () => lines.join("\n")
