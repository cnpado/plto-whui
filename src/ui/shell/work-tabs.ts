export type Preferences = { pins: string[]; hidden: boolean }

export function parseTabs(raw: string | null): Preferences {
  try {
    const data = JSON.parse(raw ?? "null")
    if (Array.isArray(data?.pins)) {
      return { pins: [...new Set<string>(data.pins.filter((id: unknown) => typeof id === "string"))], hidden: data.hidden === true }
    }
  } catch { /* 손상된 설정은 다음 편집 때 교체한다. */ }
  return { pins: [], hidden: false }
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

export function returnTab(history: string[], available: string[]) {
  return history.find(id => available.includes(id)) ?? available[0]
}

/** 28px 안에서 네 자리 이하로 표시하고 원래 건수는 탭 제목에 둔다. */
export function tabCountLabel(raw: string) {
  const n = Number(raw)
  if (n < 10000) return String(n)
  if (n < 1000000) return Math.floor(n / 10000) + "만"
  return "99만+"
}
