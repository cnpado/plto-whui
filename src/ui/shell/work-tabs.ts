export type Preferences = { pins: string[] }

export function parseTabs(raw: string | null): Preferences {
  try {
    const data = JSON.parse(raw ?? "null")
    if (Array.isArray(data?.pins)) {
      return { pins: [...new Set<string>(data.pins.filter((id: unknown) => typeof id === "string"))] }
    }
  } catch { /* 손상된 설정은 다음 편집 때 교체한다. */ }
  return { pins: [] }
}

export function moveTab(pins: string[], from: string, to: string) {
  const i = pins.indexOf(from)
  const j = pins.indexOf(to)
  if (i < 0 || j < 0 || i === j) return pins
  const next = [...pins]
  next.splice(i, 1)
  next.splice(j, 0, from)
  return next
}

/** 화면 전환은 방문 이력만 갱신하고 기존 탭의 위치는 유지한다. */
export function openTabs(ids: string[], previousPins: string[], pins: string[], current: string) {
  return [...new Set([...ids, ...previousPins, current])].filter(id => id && !pins.includes(id))
}

/** 고정하지 않은 업무 탭의 최대 개수. */
export const MAX_TABS = 10

/** 개수를 넘으면 닫을 탭: 방문 이력(최근 순)에서 가장 오래 안 본 것부터. */
export function staleTabs(ids: string[], history: string[], max = MAX_TABS) {
  const recent = history.filter(id => ids.includes(id))
  const ordered = [...recent, ...ids.filter(id => !recent.includes(id))]
  return ordered.slice(max)
}

export function returnTab(history: string[], available: string[]) {
  return history.find(id => available.includes(id)) ?? available[0]
}

/** 다섯 자리까지 표시하고 축약된 건수는 탭 제목에서 확인한다. */
export function tabCountLabel(raw: string) {
  const n = Number(raw)
  if (n < 100000) return n.toLocaleString("ko-KR")
  if (n < 1000000) return Math.floor(n / 10000) + "만"
  return "99만+"
}
