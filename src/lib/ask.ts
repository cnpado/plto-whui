/*
 * 브라우저 기본 창(confirm·alert) 대신 쓰는 확인 창과 알림. 화면은 ui/AskHost가 한곳에서 그린다.
 * 표와 플토 연결 코드처럼 React 밖에서도 부를 수 있다.
 * 기본 창과 달리 묻는 동안 다른 일이 계속 진행된다. 답을 받은 뒤 선택과 계정을 다시 확인하고 실행한다.
 */
export interface Question {
  title: string
  body?: string
  /** 실행하는 버튼. 제목과 같은 동사를 쓴다. */
  action: string
  cancel?: string
  /** 삭제하거나 입력한 내용을 버릴 때만 */
  destructive?: boolean
}
export interface Message { id: number; title: string; body?: string }
export type ActionChoice = "primary" | "secondary" | "cancel"
export type ActionQuestion = Question & { secondary: string }
type Pending = Question & { id: number; answer: (yes: boolean) => void; alternative?: { label: string; run: () => void } }

let questions: readonly Pending[] = []
let messages: readonly Message[] = []
let seq = 0
const listeners = new Set<() => void>()
const changed = () => listeners.forEach(fn => fn())

/** 실행할지 묻는다. 창을 그릴 곳이 없거나 signal이 끊기면 실행하지 않는다. */
export async function ask(question: Question & { signal?: AbortSignal }): Promise<boolean> {
  return await enqueue(question) === "primary"
}

/** 두 방식 모두 실행일 때만 쓴다. Esc, 닫기와 중단은 어느 방식도 선택하지 않는다. */
export function chooseAction(question: ActionQuestion & { signal?: AbortSignal }): Promise<ActionChoice> {
  return enqueue(question)
}

function enqueue({ signal, secondary, ...question }: Question & { secondary?: string; signal?: AbortSignal }): Promise<ActionChoice> {
  if (!listeners.size || signal?.aborted) return Promise.resolve("cancel")
  return new Promise(resolve => {
    const id = ++seq
    const finish = (choice: ActionChoice) => {
      if (!questions.some(q => q.id === id)) return
      signal?.removeEventListener("abort", stop)
      questions = questions.filter(q => q.id !== id)
      changed()
      resolve(choice)
    }
    const answer = (yes: boolean) => finish(yes ? "primary" : "cancel")
    const alternative = secondary ? { label: secondary, run: () => finish("secondary") } : undefined
    const stop = () => finish("cancel")
    signal?.addEventListener("abort", stop)
    questions = [...questions, { ...question, id, answer, alternative }]
    changed()
  })
}

/** 오른쪽 아래 알림으로 알린다. 같은 내용은 겹쳐 쌓지 않는다. */
export function notify(title: string, body?: string) {
  messages = [...messages.filter(m => m.title !== title || m.body !== body), { id: ++seq, title, body }]
  changed()
}
export function dismiss(id: number) {
  messages = messages.filter(m => m.id !== id)
  changed()
}

/** 물을 창을 그릴 수 없으면 플토의 원래 확인 창을 쓴다. */
export const canAsk = () => listeners.size > 0

export const askStore = {
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } },
  questions: () => questions,
  messages: () => messages,
}
