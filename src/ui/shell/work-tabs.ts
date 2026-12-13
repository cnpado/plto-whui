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
