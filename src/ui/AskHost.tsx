import { useSyncExternalStore } from "react"
import { TriangleAlert } from "@/components/icons"
import { Notice } from "@/components/ui/notice"
import { askStore, dismiss } from "@/lib/ask"
import { ConfirmDialog } from "./ConfirmDialog"

/** lib/ask로 부른 확인 창과 알림을 그린다. 화면에 하나만, NoticeProvider 안에 둔다. */
export function AskHost() {
  const [question] = useSyncExternalStore(askStore.subscribe, askStore.questions)
  const messages = useSyncExternalStore(askStore.subscribe, askStore.messages)
  return <>
    {question && <ConfirmDialog key={question.id} title={question.title} body={question.body} action={question.action}
      cancel={question.cancel} alternative={question.alternative} destructive={question.destructive} onAnswer={question.answer}/>}
    {messages.map(m => <Notice key={m.id} icon={TriangleAlert} tone="warning" title={m.title} duration={12000} onClose={() => dismiss(m.id)}>{m.body}</Notice>)}
  </>
}
