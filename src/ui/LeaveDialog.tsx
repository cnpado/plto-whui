import { ConfirmDialog } from "./ConfirmDialog"

/** 저장하지 않은 내용이 있을 때 창을 닫거나 다른 것을 열려고 하면 묻는다. */
export function LeaveDialog({ closing = true, onStay, onLeave }: { /** 창은 두고 다른 것을 열 때는 false */ closing?: boolean; onStay: () => void; onLeave: () => void }) {
  const leave = closing ? "닫" : "넘어가"
  return <ConfirmDialog title={closing ? "저장하지 않고 닫을까요?" : "저장하지 않고 넘어갈까요?"}
    body={closing ? "수정한 내용이 있습니다. 지금 닫으면 저장되지 않습니다." : "수정한 내용이 있습니다. 지금 넘어가면 저장되지 않습니다."}
    action={`저장하지 않고 ${leave}기`} cancel="계속 수정" destructive onAnswer={yes => yes ? onLeave() : onStay()}/>
}
