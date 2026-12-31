export type Mark = { by: string; at: number; author?: string }
/**
 * 메모 표시 단계. 모든 화면이 같은 순서로 하나만 보인다.
 * 확인하지 않은 공지(빨간 확성기) > 고정한 진행 중(빨간 핀) > 태그(나에게 확인 요청, 빨간 @) > 미완료(주황) > 완료·확인함(회색).
 * 열어 본 것만으로는 단계가 내려가지 않는다.
 */
export type MemoLevel = "notice" | "pinned" | "mention" | "open" | "done"

export const MEMO_LEVEL_LABEL: Record<MemoLevel, string> = {
  notice: "확인할 공지", pinned: "진행 중 · 완료 전까지 고정", mention: "나에게 확인 요청", open: "미완료", done: "완료 또는 확인함",
}

export function tabSignal(hasPin:boolean, hasRequest:boolean, hasOpen:boolean) {
  if (hasPin) return hasRequest ? "pinnedMention" : "pinned"
  if (hasRequest) return "mention"
  return hasOpen ? "open" : undefined
}


export type MemoCellSource = {
  label: string
  disabled: boolean
  subscribe: (listener: () => void) => () => void
  level: () => MemoLevel | undefined
  open: (event: Pick<Event, "stopPropagation">) => void
}

export type LogLine = { author?: string; created?: string; failed: boolean; text: string }
export type MemoChange = { type: "edit"; text: string } | { type: "delete" | "toggle" }

export type MemoItem = {
  id: number
  text: string
  done: boolean
  status: string
  author: string
  created: string
  modified: string
  pinned: boolean
  marked: boolean
  markable: boolean
  level: MemoLevel
  allow: { toggle: boolean; edit: boolean; delete: boolean }
  deletePrompt: string
  change: (change: MemoChange, active: () => boolean) => Promise<{ title: string; message: string } | undefined>
  flag: (important: boolean) => Promise<void>
}

/** 메모, 로그, 새로고침과 등록의 대상은 모두 한 연결에서 정한다. */
export type ActivitySource = {
  id: string
  owner: object
  revision: string
  logRevision: string
  enabled: boolean
  label: string
  logLabel: string
  logSummary: string
  heading?: { title: string; subtitle: string }
  caption?: { text: string; title: string }
  subscribe: (listener: () => void) => () => void
  snapshot: () => { ready: boolean }
  loadLogs: () => Promise<LogLine[]>
  load: () => Promise<MemoItem[]>
  prepare: () => string | undefined
  add: (text: string) => Promise<void>
  markAdded: (text: string, previous?: MemoItem[]) => Promise<void>
  openTab: () => ((event: Event) => void) | null
}
