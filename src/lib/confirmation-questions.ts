import type { Question } from "./ask"
import type { DispatchAction } from "./dispatch-job"
import { formatCount } from "./utils"

/** 실행하는 쪽과 상태별 미리보기에서 같은 대상·동작을 보여 준다. */
export function dispatchQuestion(action: "주문보류 해제" | "출고보류 해제" | "출고완료" | "운송장 전송", count: number): Question {
  const n = formatCount(count) + "건"
  switch (action) {
    case "주문보류 해제":
    case "출고보류 해제": {
      const order = action === "주문보류 해제"
      return {
        title: `선택한 ${n}의 ${order ? "주문보류" : "출고보류"}를 해제할까요?`,
        body: order ? "신규주문으로 변경됩니다." : "송장이 있으면 운송장출력, 없으면 출고대기로 변경됩니다.",
        action,
      }
    }
    case "출고완료":
      return {
        title: `선택한 ${n}을 출고완료로 변경할까요?`,
        body: "쇼핑몰 운송장 전송은 별도로 진행하세요.",
        action: "출고완료로 변경",
      }
    case "운송장 전송":
      return {
        title: `선택한 ${n}의 운송장을 쇼핑몰에 전송할까요?`,
        body: "전송 후에는 수정 전송할 수 없습니다.",
        action,
      }
  }
}

export function overlapQuestion(action: DispatchAction, total: number, overlap: number): Question {
  return {
    title: `다른 탭과 겹치는 주문 ${formatCount(overlap)}건을 포함할까요?`,
    body: `선택한 ${formatCount(total)}건이 모두 대상입니다. 다른 출고 탭에서 이미 처리한 주문이 있는지 확인하세요.`,
    action: action + " 계속",
  }
}

export const discardConsultation: Question = {
  title: "작성 중인 상담 내용을 지울까요?",
  body: "아직 저장하지 않았습니다. 지금 닫으면 내용이 사라집니다.",
  action: "지우고 닫기", cancel: "계속 작성", destructive: true,
}

/** 접수한 메모의 사내 기록 삭제. 플토 주문 메모는 건드리지 않는다. */
export function discardReceiptQuestion(messages: number, orphan = false): Question {
  return {
    title: "이 메모를 메모 목록에서 삭제할까요?",
    body: `${messages > 1 ? `대화 ${formatCount(messages)}건을 모두 지우며 되돌릴 수 없습니다.` : "되돌릴 수 없습니다."}${orphan ? "" : " 주문에 등록된 메모는 그대로 남습니다."}`,
    action: "삭제", destructive: true,
  }
}

export function serverUpdateQuestion(version: string): Question {
  return {
    title: `메모 서버에 ${version} 버전을 적용할까요?`,
    body: "백업한 뒤 서버를 재시작합니다. 재시작하는 동안 모든 직원이 메모를 쓸 수 없습니다.",
    action: "백업하고 적용",
  }
}

export function revertQuestion(kind: "주문" | "상품", cells: number, items: number, pending = 0): Question {
  const unit = kind === "주문" ? "건" : "개"
  return {
    title: `수정한 ${formatCount(cells)}칸을 모두 되돌릴까요?`,
    body: `${kind === "상품" ? "지금 탭의 " : ""}${kind} ${formatCount(items)}${unit}의 초안을 지웁니다.`
      + (pending ? ` 저장 미확인 ${formatCount(pending)}${unit}${kind === "주문" ? "은" : "는"} 그대로 둡니다.` : ""),
    action: "모두 되돌리기", destructive: true,
  }
}
