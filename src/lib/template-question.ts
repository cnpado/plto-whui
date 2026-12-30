import type { Question } from "./ask"

/** 고친 쇼핑몰 템플릿을 저장할 때 묻는 말. count: 템플릿을 쓰는 상품 수, 모르면 null */
export function templateQuestion(count: number | null): Question {
  return {
    title: count === null ? "이 템플릿을 쓰는 상품도 수정대기로 바꿀까요?" : `이 템플릿을 쓰는 상품 ${count.toLocaleString("ko-KR")}개도 수정대기로 바꿀까요?`,
    body: "수정대기로 바꾼 상품은 상품전송을 해야 쇼핑몰에 반영됩니다. 템플릿만 저장하면 이미 등록한 상품은 이전 설정으로 계속 판매됩니다.",
    action: "수정대기로 변경",
    cancel: "템플릿만 저장",
  }
}
