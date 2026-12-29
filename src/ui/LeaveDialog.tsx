import { ConfirmDialog } from "./ConfirmDialog"

/** 저장하지 않은 내용이 있을 때 창 바깥을 누르면 묻는다. */
export function LeaveDialog({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  return <ConfirmDialog title="저장하지 않고 닫을까요?" body="수정한 내용이 있습니다. 지금 닫으면 저장되지 않습니다."
    action="저장하지 않고 닫기" cancel="계속 수정" destructive onAnswer={yes => yes ? onLeave() : onStay()}/>
}
