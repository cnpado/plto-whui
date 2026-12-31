import { ConfirmDialog } from "./ConfirmDialog"

/** 저장하지 않은 내용이 있을 때 창을 닫거나 다른 것을 열려고 하면 묻는다. */
export function LeaveDialog({ closing = true, applying = false, onStay, onLeave }: {
  /** 창은 두고 다른 것을 열 때는 false */
  closing?: boolean
  /** 표에 초안만 반영하는 칸 편집은 ‘적용’으로 안내한다. */
  applying?: boolean
  onStay: () => void
  onLeave: () => void
}) {
  const verb = applying ? "적용" : "저장"
  const leave = closing ? "닫" : "넘어가"
  return <ConfirmDialog title={closing ? `${verb}하지 않고 닫을까요?` : `${verb}하지 않고 넘어갈까요?`}
    body={`수정한 내용이 있습니다. 지금 ${closing ? "닫으면" : "넘어가면"} ${verb}되지 않습니다.`}
    action={`${verb}하지 않고 ${leave}기`} cancel="계속 수정" destructive onAnswer={yes => yes ? onLeave() : onStay()}/>
}
