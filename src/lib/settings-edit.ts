/** 비밀 값은 DOM에만 둔다. 화면 사이에서는 입력 여부만 확인한다. */
export type SettingsEdit = {
  changed: () => boolean
  sensitive: () => boolean
  clearSensitive: () => void
}

type Line = { name: string; enabled: boolean; accounts: string[] }

export function phoneChanged(original: Line, current: Line) {
  return original.name !== current.name || original.enabled !== current.enabled
    || original.accounts.length !== current.accounts.length
    || original.accounts.some(id => !current.accounts.includes(id))
}

/** 다른 탭에 보관 가능한 값은 창을 닫을 때에만 묻는다. */
export function settingsLeave(closing: boolean, editingName: boolean, beeper: boolean, edits: (SettingsEdit | null)[]) {
  const sensitive = beeper || edits.some(edit => edit?.sensitive())
  if (!closing) return sensitive ? "secret" : "allow"
  return sensitive || editingName || edits.some(edit => edit?.changed()) ? "discard" : "allow"
}
