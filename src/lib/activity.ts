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
